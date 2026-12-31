const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, required: true },
  gatewayOrderId: { type: String, unique: true, required: true },
  amount: { type: Number, required: true },
  fingerprint: { type: String, required: true },
  shippingAddress: { type: mongoose.Schema.Types.Mixed, required: true },
  couponCode: { type: String, default: "" },
  status: { type: String, enum: ["created", "paid", "review"], default: "created" },
  paymentId: String,
  order: mongoose.Schema.Types.ObjectId
}, { timestamps: true });
module.exports = mongoose.model("PaymentIntent", schema);
