const express = require("express");
const router = express.Router();
const Notification = require("../models/Notification");
router.use(require("../middleware/authMiddleware"), require("../middleware/roleMiddleware")("customer"));
router.get("/", async (req, res) => {
  const [notifications, unread] = await Promise.all([
    Notification.find({ user: req.user.id }).sort({ createdAt: -1 }).limit(100).lean(),
    Notification.countDocuments({ user: req.user.id, readAt: null })
  ]);
  res.json({ notifications, unread });
});
router.put("/read-all", async (req, res) => {
  await Notification.updateMany({ user: req.user.id, readAt: null }, { $set: { readAt: new Date() } });
  res.json({ message: "Notifications marked as read." });
});
router.put("/:id/read", async (req, res) => {
  if (!/^[a-f0-9]{24}$/i.test(req.params.id)) return res.status(400).json({ message: "Invalid notification." });
  const item = await Notification.findOneAndUpdate({ _id: req.params.id, user: req.user.id, readAt: null },
    { $set: { readAt: new Date() } }, { returnDocument: "after" });
  res.json({ notification: item });
});
module.exports = router;
