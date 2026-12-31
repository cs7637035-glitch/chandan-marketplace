const mongoose = require("mongoose");
const schema = new mongoose.Schema({
    _id: { type: String, default: "default" },
    pincodes: { type: [String], default: [] }
}, { timestamps: true });
module.exports = mongoose.model("DeliveryCoverage", schema);
