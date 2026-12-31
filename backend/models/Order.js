const mongoose = require("mongoose");
const crypto = require("crypto");

const orderItemSchema = new mongoose.Schema({

    product: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Product",
        required: true
    },

    seller: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    name: {
        type: String,
        required: true
    },

    price: {
        type: Number,
        required: true
    },

    quantity: {
        type: Number,
        required: true,
        min: 1
    },

    subtotal: {
        type: Number,
        required: true
    },

    returnRequest: {
        reason: { type: String, maxlength: 500 },
        status: { type: String, enum: ["requested", "approved", "rejected"] },
        requestedAt: Date
    },

    status: {
        type: String,
        enum: [
            "pending",
            "processing",
            "shipped",
            "delivered",
            "cancelled"
        ],
        default: "pending"
    }

});

const orderSchema = new mongoose.Schema({

    orderId: {
        type: String,
        unique: true,
        default: () => "ORD-" + crypto.randomBytes(6).toString("hex").toUpperCase()
    },

    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    items: [orderItemSchema],

    shippingAddress: {

        fullName: {
            type: String,
            required: true
        },

        phone: {
            type: String,
            required: true
        },

        address: {
            type: String,
            required: true
        },

        city: {
            type: String,
            required: true
        },

        state: {
            type: String,
            required: true
        },

        pincode: {
            type: String,
            required: true
        }

    },

    totalAmount: {
        type: Number,
        required: true,
        min: 0
    },

    status: {
        type: String,
        enum: [
            "pending",
            "processing",
            "shipped",
            "delivered",
            "cancelled",
            "partially_cancelled"
        ],
        default: "pending"
    },

    subtotalAmount: { type: Number, min: 0 },
    discountAmount: { type: Number, min: 0, default: 0 },
    couponCode: { type: String, default: "" },
    gatewayOrderId: String,
    gatewayPaymentId: String,
    paymentMethod: {
        type: String,
        enum: ["COD", "Razorpay"],
        default: "COD"
    },

    paymentStatus: {
        type: String,
        enum: ["pending", "paid", "failed", "refunded"],
        default: "pending"
    }

}, {
    timestamps: true
});

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ "items.seller": 1, createdAt: -1 });

module.exports = mongoose.model("Order", orderSchema);