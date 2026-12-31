const mongoose = require("mongoose");
const Cart = require("../models/Cart");
const Product = require("../models/Product");

// =====================================
// 1. ADD PRODUCT TO CART
// =====================================

exports.addToCart = async (req, res) => {
    try {
        const { productId, quantity = 1 } = req.body;

        if (!mongoose.Types.ObjectId.isValid(productId)) {
            return res.status(400).json({
                message: "Invalid product ID"
            });
        }

        if (!Number.isInteger(quantity) || quantity < 1) {
            return res.status(400).json({
                message: "Quantity must be a positive integer"
            });
        }

        // Check product availability
        const product = await Product.findOne({
            _id: productId,
            isActive: true, adminBlocked: { $ne: true }
        });

        if (!product) {
            return res.status(404).json({
                message: "Product not found or inactive"
            });
        }

        // Check stock
        let cart = await Cart.findOne({
            user: req.user.id
        });

        const existingItem = cart?.items.find(
            item => item.product.toString() === productId
        );

        const newQuantity = existingItem
            ? existingItem.quantity + quantity
            : quantity;

        if (newQuantity > product.stock) {
            return res.status(400).json({
                message: `Only ${product.stock} items available in stock`
            });
        }

        // Create cart if it does not exist
        if (!cart) {
            cart = new Cart({
                user: req.user.id,
                items: []
            });
        }

        // Add or update product
        if (existingItem) {
            existingItem.quantity = newQuantity;
        } else {
            cart.items.push({
                product: productId,
                quantity
            });
        }

        await cart.save();

        const updatedCart = await Cart.findById(cart._id)
            .populate("items.product", "name price images stock");

        res.status(200).json({
            message: "Product added to cart successfully",
            cart: updatedCart
        });

    } catch (error) {
        res.status(500).json({
            message: "Error adding product to cart",
            error: error.message
        });
    }
};


// =====================================
// 2. VIEW MY CART
// =====================================

exports.getMyCart = async (req, res) => {
    try {
        const cart = await Cart.findOne({ user: req.user.id }).populate({
            path: "items.product",
            select: "name price images stock isActive adminBlocked",
            transform: (product, id) => product || {
                _id: id, name: "Unavailable product", price: 0, stock: 0, isActive: false
            }
        });
        const items = (cart?.items || []).map((item) => ({
            ...item.toObject(),
            available: Boolean(item.product?.isActive && !item.product?.adminBlocked &&
                item.product.stock >= item.quantity)
        }));
        const totalItems = items.reduce((total, item) => total + item.quantity, 0);
        const totalAmount = items.reduce((total, item) => total + (item.product?.price || 0) * item.quantity, 0);
        return res.json({ message: "Cart fetched successfully", items, totalItems, totalAmount });
    } catch (error) {
        return res.status(500).json({ message: "Cart could not be loaded" });
    }
};
exports.updateCartQuantity = async (req, res) => {
    try {
        const { productId } = req.params;
        const { quantity } = req.body;

        if (!mongoose.Types.ObjectId.isValid(productId)) {
            return res.status(400).json({
                message: "Invalid product ID"
            });
        }

        if (!Number.isInteger(quantity) || quantity < 1) {
            return res.status(400).json({
                message: "Quantity must be a positive integer"
            });
        }

        const product = await Product.findOne({
            _id: productId,
            isActive: true, adminBlocked: { $ne: true }
        });

        if (!product) {
            return res.status(404).json({
                message: "Product not found or inactive"
            });
        }

        if (quantity > product.stock) {
            return res.status(400).json({
                message: `Only ${product.stock} items available`
            });
        }

        const cart = await Cart.findOne({
            user: req.user.id
        });

        if (!cart) {
            return res.status(404).json({
                message: "Cart not found"
            });
        }

        const item = cart.items.find(
            item => item.product.toString() === productId
        );

        if (!item) {
            return res.status(404).json({
                message: "Product not found in cart"
            });
        }

        item.quantity = quantity;

        await cart.save();

        const updatedCart = await Cart.findById(cart._id)
            .populate("items.product", "name price images stock");

        res.status(200).json({
            message: "Cart quantity updated successfully",
            cart: updatedCart
        });

    } catch (error) {
        res.status(500).json({
            message: "Error updating cart",
            error: error.message
        });
    }
};


// =====================================
// 4. REMOVE PRODUCT FROM CART
// =====================================

exports.removeFromCart = async (req, res) => {
    try {
        const { productId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(productId)) {
            return res.status(400).json({
                message: "Invalid product ID"
            });
        }

        const cart = await Cart.findOne({
            user: req.user.id
        });

        if (!cart) {
            return res.status(404).json({
                message: "Cart not found"
            });
        }

        const initialLength = cart.items.length;

        cart.items = cart.items.filter(
            item => item.product.toString() !== productId
        );

        if (cart.items.length === initialLength) {
            return res.status(404).json({
                message: "Product not found in cart"
            });
        }

        await cart.save();

        res.status(200).json({
            message: "Product removed from cart successfully",
            cart
        });

    } catch (error) {
        res.status(500).json({
            message: "Error removing product",
            error: error.message
        });
    }
};


// =====================================
// 5. CLEAR SHOPPING CART
// =====================================

exports.clearCart = async (req, res) => {
    try {
        const cart = await Cart.findOne({
            user: req.user.id
        });

        if (!cart) {
            return res.status(200).json({
                message: "Cart is already empty"
            });
        }

        cart.items = [];

        await cart.save();

        res.status(200).json({
            message: "Shopping cart cleared successfully"
        });

    } catch (error) {
        res.status(500).json({
            message: "Error clearing cart",
            error: error.message
        });
    }
};