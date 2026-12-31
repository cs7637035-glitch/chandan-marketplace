const express = require("express");
const crypto = require("crypto");
const router = express.Router();
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");
const Cart = require("../models/Cart");
const Order = require("../models/Order");
const Intent = require("../models/PaymentIntent");
const { configured, gateway, fingerprint, validSignature } = require("../utils/razorpayTest");
const { calculateDiscount } = require("../utils/shoppingOffers");
const { checkDelivery } = require("../utils/deliveryCoverage");
const { placeOrder } = require("../controllers/orderController");

router.use(auth, role("customer"));
router.get("/config", (req, res) => res.json({ enabled: configured(), mode: "test" }));
router.post("/create", async (req, res) => {
  try {
    if (!configured()) return res.status(503).json({ message: "Razorpay test keys are not configured." });
    const address = req.body.shippingAddress;
    if (!address || !["fullName","phone","address","city","state","pincode"].every(k => typeof address[k] === "string" && address[k].trim()))
      return res.status(400).json({ message: "Complete shipping address required." });
    const delivery = await checkDelivery(address.pincode);
    if (!delivery.available) return res.status(400).json({ message: "Delivery unavailable for this PIN." });
    const cart = await Cart.findOne({ user: req.user.id }).populate("items.product");
    if (!cart?.items.length) return res.status(400).json({ message: "Cart is empty." });
    let subtotal = 0;
    const lines = [];
    for (const item of cart.items) {
      const p = item.product;
      if (!p || !p.isActive || p.adminBlocked || p.stock < item.quantity)
        return res.status(400).json({ message: "A product is unavailable." });
      subtotal += p.price * item.quantity;
      lines.push({ product: p._id, quantity: item.quantity, price: p.price });
    }
    const offer = calculateDiscount(subtotal, req.body.couponCode);
    const amount = Math.round((subtotal - offer.discount) * 100);
    if (amount < 100) return res.status(400).json({ message: "Order amount is too small for online payment." });
    const gatewayOrder = await gateway("/orders", "POST", {
      amount, currency: "INR", receipt: "cm_" + crypto.randomBytes(12).toString("hex")
    });
    await Intent.create({ user: req.user.id, gatewayOrderId: gatewayOrder.id, amount,
      fingerprint: fingerprint(lines), shippingAddress: address, couponCode: offer.code });
    res.json({ key: process.env.RAZORPAY_KEY_ID, orderId: gatewayOrder.id, amount, currency: "INR" });
  } catch (error) { res.status(400).json({ message: error.message }); }
});

router.post("/verify", async (req, res) => {
  try {
    if (!configured()) return res.status(503).json({ message: "Test payments unavailable." });
    const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body;
    if (!validSignature(orderId, paymentId, signature)) return res.status(400).json({ message: "Invalid payment signature." });
    const intent = await Intent.findOne({ gatewayOrderId: orderId, user: req.user.id });
    if (!intent) return res.status(404).json({ message: "Payment request not found." });
    if (intent.status === "paid" && intent.order) return res.json({ order: await Order.findById(intent.order) });
    const payment = await gateway("/payments/" + paymentId);
    if (payment.order_id !== orderId || payment.amount !== intent.amount || payment.currency !== "INR" || payment.status !== "captured")
      return res.status(409).json({ message: "Payment not captured yet. Retry verification or contact support." });
    // The order transaction checks the original cart and links this intent exactly once.
    req.verifiedPayment = { intentId: intent._id, gatewayOrderId: orderId, paymentId, amount: intent.amount, fingerprint: intent.fingerprint };
    req.body = { shippingAddress: intent.shippingAddress, couponCode: intent.couponCode, paymentMethod: "Razorpay" };
    return placeOrder(req, res);
  } catch (error) { res.status(400).json({ message: error.message }); }
});
module.exports = router;
