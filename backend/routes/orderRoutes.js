const express = require("express");

const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const {

    placeOrder,
    getMyOrders,
    getSingleOrder,
    cancelOrder,
    getAllOrders,
    updateOrderStatus,
    getSellerOrders,
    updateSellerOrderStatus,
    getOrderHistory

} = require("../controllers/orderController");


// Customer: Place Order
router.post(
    "/",
    authMiddleware,
    roleMiddleware("customer"),
    placeOrder
);


// Customer: My Orders
router.get(
    "/my-orders",
    authMiddleware,
    roleMiddleware("customer"),
    getMyOrders
);


// Customer: Order History
router.get(
    "/history",
    authMiddleware,
    roleMiddleware("customer"),
    getOrderHistory
);


// Customer: Cancel Order
router.put(
    "/cancel/:orderId",
    authMiddleware,
    roleMiddleware("customer"),
    cancelOrder
);


// Seller: View Orders
router.get(
    "/seller-orders",
    authMiddleware,
    roleMiddleware("seller"),
    getSellerOrders
);


// Seller: Update Own Product Order
router.put(
    "/seller-update/:orderId",
    authMiddleware,
    roleMiddleware("seller"),
    updateSellerOrderStatus
);


// Admin: View All Orders
router.get(
    "/admin/all",
    authMiddleware,
    roleMiddleware("admin"),
    getAllOrders
);


// Admin: Update Order Status
router.put(
    "/admin/status/:orderId",
    authMiddleware,
    roleMiddleware("admin"),
    updateOrderStatus
);


// Customer, Seller, Admin: Single Order Details
router.get("/seller-earnings", authMiddleware, roleMiddleware("seller"), require("../controllers/orderController").getSellerEarnings);
router.get(
    "/:orderId",
    authMiddleware,
    getSingleOrder
);

const { requestReturn, reviewReturn } = require("../controllers/orderController");
router.post("/:orderId/items/:itemId/return", authMiddleware, roleMiddleware("customer"), requestReturn);
router.put("/:orderId/items/:itemId/return", authMiddleware, roleMiddleware("admin"), reviewReturn);
router.post("/quote", authMiddleware, roleMiddleware("customer"), async (req, res) => {
    try {
        const Cart = require("../models/Cart");
        const { calculateDiscount } = require("../utils/shoppingOffers");
        const cart = await Cart.findOne({ user: req.user.id }).populate("items.product");
        if (!cart?.items.length) return res.status(400).json({ message: "Cart is empty." });
        let subtotal = 0;
        for (const item of cart.items) {
            if (!item.product || !item.product.isActive || item.product.adminBlocked || item.product.stock < item.quantity)
                return res.status(400).json({ message: "A product is unavailable." });
            subtotal += item.product.price * item.quantity;
        }
        const offer = calculateDiscount(subtotal, req.body.couponCode);
        res.json({ subtotal, discount: offer.discount, couponCode: offer.code, total: Math.round((subtotal - offer.discount) * 100) / 100 });
    } catch (error) { res.status(400).json({ message: error.message }); }
});
module.exports = router;