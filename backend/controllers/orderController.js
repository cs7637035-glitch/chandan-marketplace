const { notifySafely } = require("../utils/emailNotifications");
const { calculateDiscount } = require("../utils/shoppingOffers");
const { checkDelivery } = require("../utils/deliveryCoverage");
const mongoose = require("mongoose");

const Order = require("../models/Order");
const Cart = require("../models/Cart");
const Product = require("../models/Product");


// Get User ID
const getUserId = (req) => {
    return req.user.id || req.user._id || req.user.userId;
};


const { calculateOrderStatus, canAdvanceStatus } = require("../utils/orderStatus");

// 1. Place Order From Cart
exports.placeOrder = async (req, res) => {

    const session = await mongoose.startSession();

    try {

        const userId = getUserId(req);

        const {
            shippingAddress,
            paymentMethod
        } = req.body;

        if (
            !shippingAddress ||
            !shippingAddress.fullName ||
            !shippingAddress.phone ||
            !shippingAddress.address ||
            !shippingAddress.city ||
            !shippingAddress.state ||
            !shippingAddress.pincode
        ) {
            return res.status(400).json({
                message: "Complete shipping address is required"
            });
        }

        const delivery = await checkDelivery(shippingAddress.pincode);
        if (!delivery.valid || !delivery.available) return res.status(400).json({ message: "Delivery is unavailable for this PIN code." });

        if (paymentMethod && paymentMethod !== "COD" && !(paymentMethod === "Razorpay" && req.verifiedPayment)) {
            return res.status(400).json({
                message: "Currently only COD payment is supported"
            });
        }

        let createdOrder;

        await session.withTransaction(async () => {

            if (req.verifiedPayment) {
                const Intent = require("../models/PaymentIntent");
                const intent = await Intent.findOne({ _id: req.verifiedPayment.intentId, user: userId }).session(session);
                if (!intent) throw new Error("Payment intent not found.");
                if (intent.status === "paid" && intent.order) {
                    createdOrder = await Order.findById(intent.order).session(session);
                    return;
                }
                if (intent.status !== "created") throw new Error("Payment requires support review.");
            }
            const cart = await Cart.findOne({
                user: userId
            }).session(session);

            if (!cart || cart.items.length === 0) {
                throw new Error("Shopping cart is empty");
            }

            const orderItems = [];

            let totalAmount = 0;

            for (const cartItem of cart.items) {

                const product = await Product.findOneAndUpdate(
                    {
                        _id: cartItem.product,
                        isActive: true, adminBlocked: { $ne: true },
                        stock: {
                            $gte: cartItem.quantity
                        }
                    },
                    {
                        $inc: {
                            stock: -cartItem.quantity
                        }
                    },
                    {
                        new: true,
                        session
                    }
                );

                if (!product) {
                    throw new Error(
                        "Product unavailable or insufficient stock"
                    );
                }

                const subtotal = product.price * cartItem.quantity;

                totalAmount += subtotal;

                orderItems.push({

                    product: product._id,

                    seller: product.seller,

                    name: product.name,

                    price: product.price,

                    quantity: cartItem.quantity,

                    subtotal: subtotal,

                    status: "pending"

                });

            }

            const subtotalAmount = totalAmount;
            const offer = calculateDiscount(subtotalAmount, req.body.couponCode);
            totalAmount = Math.round((subtotalAmount - offer.discount) * 100) / 100;

            if (req.verifiedPayment) {
                const { fingerprint } = require("../utils/razorpayTest");
                if (Math.round(totalAmount * 100) !== req.verifiedPayment.amount ||
                    fingerprint(orderItems) !== req.verifiedPayment.fingerprint)
                    throw new Error("Payment received but cart changed. Contact support before retrying.");
            }
            const orders = await Order.create(
                [{
                    user: userId,

                    items: orderItems,

                    shippingAddress,

                    totalAmount,
                    subtotalAmount, discountAmount: offer.discount, couponCode: offer.code,

                    paymentMethod: req.verifiedPayment ? "Razorpay" : "COD",
                    ...(req.verifiedPayment ? { gatewayPaymentId: req.verifiedPayment.paymentId, gatewayOrderId: req.verifiedPayment.gatewayOrderId } : {}),

                    paymentStatus: req.verifiedPayment ? "paid" : "pending",

                    status: "pending"
                }],
                {
                    session
                }
            );

            createdOrder = orders[0];
            if (req.verifiedPayment) {
                const Intent = require("../models/PaymentIntent");
                await Intent.updateOne({ _id: req.verifiedPayment.intentId, status: "created" },
                    { $set: { status: "paid", paymentId: req.verifiedPayment.paymentId, order: createdOrder._id } }, { session });
            }

            cart.items = [];

            await cart.save({
                session
            });

        });

        await notifySafely(getUserId(req), "order:" + createdOrder.orderId + ":created", "Order confirmed", "Your order " + createdOrder.orderId + " has been placed.");
        return res.status(201).json({

            message: "Order placed successfully",

            order: createdOrder

        });

    } catch (error) {

        return res.status(400).json({
            message: error.message
        });

    } finally {

        await session.endSession();

    }

};


// 2. View My Orders
exports.getMyOrders = async (req, res) => {

    try {

        const orders = await Order.find({
            user: getUserId(req)
        })
        .populate("items.product", "name images")
        .sort({
            createdAt: -1
        });

        res.status(200).json({

            message: "My orders fetched successfully",

            totalOrders: orders.length,

            orders

        });

    } catch (error) {

        res.status(500).json({
            message: error.message
        });

    }

};


// 3. View Single Order Details
exports.getSingleOrder = async (req, res) => {
    try {
        const order = await Order.findOne({ orderId: req.params.orderId })
            .populate("user", "name email")
            .populate("items.product", "name images")
            .populate("items.seller", "name");
        if (!order) return res.status(404).json({ message: "Order not found" });

        const userId = String(getUserId(req));
        const isCustomer = req.user.role === "customer" && String(order.user?._id) === userId;
        const ownItems = order.items.filter(item => String(item.seller?._id || item.seller) === userId);
        const isSeller = req.user.role === "seller" && ownItems.length > 0;
        if (req.user.role !== "admin" && !isCustomer && !isSeller) {
            return res.status(403).json({ message: "Access denied" });
        }
        const result = order.toObject();
        if (isSeller && !isCustomer && req.user.role !== "admin") {
            result.items = ownItems.map(item => item.toObject());
            result.totalAmount = ownItems.reduce((total, item) => total + item.subtotal, 0);
            result.status = calculateOrderStatus(ownItems);
        }
        return res.json({ message: "Order details fetched successfully", order: result });
    } catch (error) {
        return res.status(500).json({ message: "Order details could not be loaded" });
    }
};
// 4. Cancel Order
exports.cancelOrder = async (req, res) => {

    const session = await mongoose.startSession();

    try {

        let updatedOrder;

        await session.withTransaction(async () => {

            const order = await Order.findOne({
                orderId: req.params.orderId
            }).session(session);

            if (!order) {
                throw new Error("Order not found");
            }

            if (
                order.user.toString() !== getUserId(req).toString()
            ) {
                throw new Error("You cannot cancel this order");
            }

            if (order.paymentMethod === "Razorpay" && order.paymentStatus === "paid") throw new Error("Contact support for a refund before cancelling this paid order.");
            if (
                !["pending", "processing"].includes(order.status)
            ) {
                throw new Error("This order cannot be cancelled");
            }

            for (const item of order.items) {

                if (item.status === "cancelled") {
                    continue;
                }

                if (item.status !== "pending" &&
                    item.status !== "processing") {
                    throw new Error(
                        "Order contains items that cannot be cancelled"
                    );
                }

                await Product.updateOne(
                    {
                        _id: item.product
                    },
                    {
                        $inc: {
                            stock: item.quantity
                        }
                    },
                    {
                        session
                    }
                );

                item.status = "cancelled";

            }

            order.status = "cancelled";

            await order.save({
                session
            });

            updatedOrder = order;

        });

        res.status(200).json({

            message: "Order cancelled successfully",

            order: updatedOrder

        });

    } catch (error) {

        res.status(400).json({
            message: error.message
        });

    } finally {

        await session.endSession();

    }

};


// 5. Admin View All Orders
exports.getAllOrders = async (req, res) => {

    try {

        const orders = await Order.find()
            .populate("user", "name email")
            .sort({
                createdAt: -1
            });

        res.status(200).json({

            message: "All orders fetched successfully",

            totalOrders: orders.length,

            orders

        });

    } catch (error) {

        res.status(500).json({
            message: error.message
        });

    }

};


// 6. Admin Update Order Status
exports.updateOrderStatus = async (req, res) => {

    try {

        const { status } = req.body;

        const allowedStatuses = [
            "processing",
            "shipped",
            "delivered"
        ];

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                message: "Invalid order status"
            });
        }

        const order = await Order.findOne({
            orderId: req.params.orderId
        });

        if (!order) {
            return res.status(404).json({
                message: "Order not found"
            });
        }

        if (
            ["cancelled", "partially_cancelled", "delivered"].includes(order.status)
        ) {
            return res.status(400).json({
                message: "Order cannot be updated"
            });
        }

        if (order.items.some(item => item.status !== "cancelled" &&
            item.status !== status && !canAdvanceStatus(item.status, status))) {
            return res.status(400).json({ message: "Order status cannot move backwards" });
        }
        order.items.forEach(item => {

            if (item.status !== "cancelled") {
                item.status = status;
            }

        });

        order.status = calculateOrderStatus(order.items);

        await order.save();
        await notifySafely(order.user, "order:" + order.orderId + ":" + order.status, "Order status updated", "Order " + order.orderId + " is now " + order.status + ".");

        res.status(200).json({

            message: "Order status updated successfully",

            order

        });

    } catch (error) {

        res.status(500).json({
            message: error.message
        });

    }

};


// 7. Seller View Orders
exports.getSellerOrders = async (req, res) => {

    try {

        const orders = await Order.find({
            "items.seller": getUserId(req)
        })
        .populate("user", "name email")
        .populate("items.product", "name images")
        .sort({
            createdAt: -1
        });

        const sellerOrders = orders.map(order => {

            const sellerItems = order.items.filter(
                item =>
                    item.seller.toString() === getUserId(req).toString()
            );

            return {

                orderId: order.orderId,

                customer: order.user,

                shippingAddress: order.shippingAddress,

                items: sellerItems,

                totalAmount: sellerItems.reduce(
                    (total, item) => total + item.subtotal,
                    0
                ),

                status: order.status,

                createdAt: order.createdAt

            };

        });

        res.status(200).json({

            message: "Seller orders fetched successfully",

            totalOrders: sellerOrders.length,

            orders: sellerOrders

        });

    } catch (error) {

        res.status(500).json({
            message: error.message
        });

    }

};


// 8. Seller Update Own Product Order Status
exports.updateSellerOrderStatus = async (req, res) => {

    try {

        const { status, productId } = req.body;

        const allowedStatuses = [
            "processing",
            "shipped",
            "delivered"
        ];

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                message: "Invalid seller order status"
            });
        }

        const order = await Order.findOne({
            orderId: req.params.orderId
        });

        if (!order) {
            return res.status(404).json({
                message: "Order not found"
            });
        }

        const sellerId = getUserId(req).toString();

        const item = order.items.find(item =>

            item.product.toString() === productId &&
            item.seller.toString() === sellerId

        );

        if (!item) {
            return res.status(403).json({
                message: "This product does not belong to you"
            });
        }

        if (
            item.status === "cancelled" ||
            item.status === "delivered"
        ) {
            return res.status(400).json({
                message: "This product order cannot be updated"
            });
        }

        if (!canAdvanceStatus(item.status, status)) {
            return res.status(400).json({ message: "Order status cannot move backwards or stay the same" });
        }
        item.status = status;

        order.status = calculateOrderStatus(order.items);

        await order.save();
        await notifySafely(order.user, "order:" + order.orderId + ":" + order.status, "Order status updated", "Order " + order.orderId + " is now " + order.status + ".");

        res.status(200).json({

            message: "Seller order status updated successfully",

            order

        });

    } catch (error) {

        res.status(500).json({
            message: error.message
        });

    }

};


// 9. Order History
exports.getOrderHistory = async (req, res) => {

    try {

        const orders = await Order.find({
            user: getUserId(req)
        })
        .sort({
            createdAt: -1
        });

        const history = orders.map(order => ({

            orderId: order.orderId,

            totalAmount: order.totalAmount,

            status: order.status,

            paymentStatus: order.paymentStatus,

            createdAt: order.createdAt,

            items: order.items

        }));

        res.status(200).json({

            message: "Order history fetched successfully",

            totalOrders: history.length,

            history

        });

    } catch (error) {

        res.status(500).json({
            message: error.message
        });

    }

};
exports.requestReturn = async (req, res) => {
    try {
        const { itemId } = req.params;
        const reason = typeof req.body.reason === "string" ? req.body.reason.trim() : "";
        if (!mongoose.isValidObjectId(itemId) || reason.length < 5 || reason.length > 500)
            return res.status(400).json({ message: "Valid item and reason (5–500 characters) required." });
        const order = await Order.findOneAndUpdate(
            { orderId: req.params.orderId, user: getUserId(req),
              items: { $elemMatch: { _id: itemId, status: "delivered", "returnRequest.status": { $exists: false } } } },
            { $set: { "items.$.returnRequest": { reason, status: "requested", requestedAt: new Date() } } },
            { new: true, runValidators: true }
        );
        if (!order) return res.status(400).json({ message: "Delivered item not found or return already requested." });
        await notifySafely(order.user, "return:" + order.orderId + ":" + itemId + ":requested", "Return request received", "Your return request for " + order.orderId + " was received.");
        res.json({ message: "Return request submitted.", order });
    } catch (error) { res.status(500).json({ message: "Return request could not be saved." }); }
};

exports.reviewReturn = async (req, res) => {
    try {
        const { itemId } = req.params;
        const { status } = req.body;
        if (!mongoose.isValidObjectId(itemId) || !["approved", "rejected"].includes(status))
            return res.status(400).json({ message: "Invalid return decision." });
        const order = await Order.findOneAndUpdate(
            { orderId: req.params.orderId, items: { $elemMatch: { _id: itemId, "returnRequest.status": "requested" } } },
            { $set: { "items.$.returnRequest.status": status } }, { new: true, runValidators: true }
        );
        if (!order) return res.status(404).json({ message: "Pending return not found." });
        await notifySafely(order.user, "return:" + order.orderId + ":" + itemId + ":" + status, "Return status updated", "Your return request for " + order.orderId + " was " + status + ".");
        res.json({ message: "Return decision saved.", order });
    } catch (error) { res.status(500).json({ message: "Return decision could not be saved." }); }
};

exports.getSellerEarnings = async (req, res) => {
    try {
        const seller = new mongoose.Types.ObjectId(getUserId(req));
        const rows = await Order.aggregate([
            { $match: { "items.seller": seller } },
            { $unwind: "$items" },
            { $match: { "items.seller": seller, "items.status": "delivered" } },
            { $group: { _id: "$orderId", date: { $first: "$createdAt" },
                units: { $sum: "$items.quantity" }, gross: { $sum: "$items.subtotal" },
                paymentStatus: { $first: "$paymentStatus" }, paymentMethod: { $first: "$paymentMethod" } } },
            { $sort: { date: -1 } }
        ]);
        const rawRate = process.env.SELLER_COMMISSION_PERCENT;
        const rate = rawRate !== undefined && rawRate.trim() !== "" ? Number(rawRate) : null;
        const commissionRate = rate !== null && Number.isFinite(rate) && rate >= 0 && rate <= 100 ? rate : null;
        const report = rows.map(row => {
            const commission = commissionRate === null ? null : Math.round(row.gross * commissionRate) / 100;
            return { orderId: row._id, date: row.date, units: row.units, gross: row.gross,
                commission, estimatedNet: commission === null ? null : Math.round((row.gross - commission) * 100) / 100,
                paymentStatus: row.paymentStatus, paymentMethod: row.paymentMethod };
        });
        res.json({ commissionRate, gross: report.reduce((n, row) => n + row.gross, 0),
            units: report.reduce((n, row) => n + row.units, 0), orderCount: report.length, rows: report });
    } catch { res.status(500).json({ message: "Earnings report could not be loaded." }); }
};
