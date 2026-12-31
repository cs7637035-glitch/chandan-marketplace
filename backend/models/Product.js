const mongoose = require("mongoose");

const productSchema = new mongoose.Schema({

    name: {
        type: String,
        required: true,
        trim: true
    },

    description: {
        type: String,
        required: true
    },

    price: {
        type: Number,
        required: true,
        min: 0
    },

    category: {
        type: String,
        required: true
    },

    stock: {
        type: Number,
        default: 0,
        min: 0
    },

    images: [{
        type: String
    }],

    seller: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    variantGroup: { type: String, trim: true, maxlength: 80, default: "" },
    variantLabel: { type: String, trim: true, maxlength: 60, default: "" },

    adminBlocked: { type: Boolean, default: false },

    isActive: {
        type: Boolean,
        default: true
    }

}, {
    timestamps: true
});

module.exports = mongoose.model("Product", productSchema);