const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  eventKey: { type: String, unique: true, required: true },
  to: { type: String, required: true },
  subject: { type: String, required: true },
  text: { type: String, required: true },
  status: { type: String, enum: ["pending", "sending", "sent", "failed"], default: "pending" },
  attempts: { type: Number, default: 0 },
  nextAttempt: { type: Date, default: Date.now },
  sentAt: Date
}, { timestamps: true });
module.exports = mongoose.model("EmailNotification", schema);
