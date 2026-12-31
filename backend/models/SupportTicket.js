const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  orderId: { type: String, required: true },
  subject: { type: String, required: true, maxlength: 120 },
  status: { type: String, enum: ["open", "answered", "closed"], default: "open" },
  messages: [{
    author: { type: String, enum: ["customer", "admin"], required: true },
    text: { type: String, required: true, maxlength: 2000 },
    createdAt: { type: Date, default: Date.now }
  }]
}, { timestamps: true });
schema.index({ user: 1, createdAt: -1 });
module.exports = mongoose.model("SupportTicket", schema);
