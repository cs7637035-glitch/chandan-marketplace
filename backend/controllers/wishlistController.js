const mongoose = require("mongoose");

const Wishlist = require("../models/Wishlist");
const Product = require("../models/Product");

// 1. Add Product To Wishlist
exports.addToWishlist = async (req, res) => {
    try {
        const { productId } = req.body;

        // Validate Product ID
        if (!mongoose.Types.ObjectId.isValid(productId)) {
            return res.status(400).json({
                message: "Invalid product ID"
            });
        }

        // Check Active Product
        const product = await Product.findOne({
            _id: productId,
            isActive: true, adminBlocked: { $ne: true }
        });

        if (!product) {
            return res.status(404).json({
                message: "Product not found or inactive"
            });
        }

        // Find Customer Wishlist
        let wishlist = await Wishlist.findOne({
            user: req.user.id
        });

        // Create Wishlist If Not Exists
        if (!wishlist) {
            wishlist = new Wishlist({
                user: req.user.id,
                products: []
            });
        }

        // Prevent Duplicate Products
        const alreadyExists = wishlist.products.some(
            id => id.toString() === productId
        );

        if (alreadyExists) {
            return res.status(409).json({
                message: "Product already exists in wishlist"
            });
        }

        // Add Product
        wishlist.products.push(product._id);

        await wishlist.save();

        // Populate Product Details
        await wishlist.populate(
            "products",
            "name price images category stock"
        );

        res.status(200).json({
            message: "Product added to wishlist successfully",
            wishlist
        });

    } catch (error) {
        res.status(500).json({
            message: "Failed to add product to wishlist",
            error: error.message
        });
    }
};


// 2. View My Wishlist
exports.getMyWishlist = async (req, res) => {
    try {
        const wishlist = await Wishlist.findOne({
            user: req.user.id
        }).populate({
            path: "products",
            select: "name price images category stock isActive",
            match: { isActive: true, adminBlocked: { $ne: true } }
        });

        if (!wishlist) {
            return res.status(200).json({
                message: "Wishlist fetched successfully",
                products: [],
                totalProducts: 0
            });
        }

        // Hide Inactive Products
        const activeProducts = wishlist.products.filter(Boolean);

        res.status(200).json({
            message: "Wishlist fetched successfully",
            products: activeProducts,
            totalProducts: activeProducts.length
        });

    } catch (error) {
        res.status(500).json({
            message: "Failed to fetch wishlist",
            error: error.message
        });
    }
};


// 3. Remove Product From Wishlist
exports.removeFromWishlist = async (req, res) => {
    try {
        const { productId } = req.params;

        // Validate Product ID
        if (!mongoose.Types.ObjectId.isValid(productId)) {
            return res.status(400).json({
                message: "Invalid product ID"
            });
        }

        const wishlist = await Wishlist.findOne({
            user: req.user.id
        });

        if (!wishlist) {
            return res.status(404).json({
                message: "Wishlist not found"
            });
        }

        // Check Product Exists
        const productExists = wishlist.products.some(
            id => id.toString() === productId
        );

        if (!productExists) {
            return res.status(404).json({
                message: "Product not found in wishlist"
            });
        }

        // Remove Product
        wishlist.products.pull(productId);

        await wishlist.save();

        res.status(200).json({
            message: "Product removed from wishlist successfully",
            wishlist
        });

    } catch (error) {
        res.status(500).json({
            message: "Failed to remove product from wishlist",
            error: error.message
        });
    }
};


// 4. Clear Entire Wishlist
exports.clearWishlist = async (req, res) => {
    try {
        const wishlist = await Wishlist.findOne({
            user: req.user.id
        });

        if (!wishlist) {
            return res.status(200).json({
                message: "Wishlist is already empty"
            });
        }

        // Clear All Products
        wishlist.products = [];

        await wishlist.save();

        res.status(200).json({
            message: "Wishlist cleared successfully"
        });

    } catch (error) {
        res.status(500).json({
            message: "Failed to clear wishlist",
            error: error.message
        });
    }
};