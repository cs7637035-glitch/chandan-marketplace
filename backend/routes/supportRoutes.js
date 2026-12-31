const express = require("express");
const router = express.Router();
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");
const Ticket = require("../models/SupportTicket");
const Order = require("../models/Order");
const text = value => typeof value === "string" ? value.trim() : "";

router.use(auth);
router.get("/mine", role("customer"), async (req, res) => {
  const filter = { user: req.user.id };
  if (req.query.orderId) filter.orderId = text(req.query.orderId);
  res.json({ tickets: await Ticket.find(filter).sort({ createdAt: -1 }).limit(100).lean() });
});
router.post("/", role("customer"), async (req, res) => {
  const orderId = text(req.body.orderId), subject = text(req.body.subject), message = text(req.body.message);
  if (subject.length < 3 || subject.length > 120 || message.length < 5 || message.length > 2000)
    return res.status(400).json({ message: "Enter a subject and a message (5–2000 characters)." });
  if (!await Order.exists({ orderId, user: req.user.id })) return res.status(404).json({ message: "Order not found." });
  const ticket = await Ticket.create({ user: req.user.id, orderId, subject,
    messages: [{ author: "customer", text: message }] });
  res.status(201).json({ ticket });
});
router.get("/admin", role("admin"), async (req, res) => {
  res.json({ tickets: await Ticket.find().populate("user", "name email").sort({ updatedAt: -1 }).limit(200).lean() });
});
router.post("/:id/reply", role("customer", "admin"), async (req, res) => {
  const message = text(req.body.message);
  if (!/^[a-f0-9]{24}$/i.test(req.params.id) || message.length < 1 || message.length > 2000)
    return res.status(400).json({ message: "Invalid reply." });
  const filter = { _id: req.params.id, status: { $ne: "closed" } };
  if (req.user.role === "customer") filter.user = req.user.id;
  const ticket = await Ticket.findOneAndUpdate(filter, {
    $push: { messages: { author: req.user.role, text: message, createdAt: new Date() } },
    $set: { status: req.user.role === "admin" ? "answered" : "open" }
  }, { returnDocument: "after", runValidators: true });
  if (!ticket) return res.status(404).json({ message: "Open ticket not found." });
  res.json({ ticket });
});
router.put("/:id/close", role("admin"), async (req, res) => {
  if (!/^[a-f0-9]{24}$/i.test(req.params.id)) return res.status(400).json({ message: "Invalid ticket." });
  const ticket = await Ticket.findByIdAndUpdate(req.params.id, { status: "closed" }, { returnDocument: "after" });
  if (!ticket) return res.status(404).json({ message: "Ticket not found." });
  res.json({ ticket });
});
module.exports = router;
