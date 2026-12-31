const mongoose = require("mongoose");
const Product = require("../models/Product");
const Review = require("../models/Review");


// =====================================
// 1. Add New Product
// =====================================

exports.addProduct = async (req, res) => {

    try {

        const {
            name,
            description,
            price,
            category,
            stock,
            images
        } = req.body;

        // Required Field Validation
        if (
            !name ||
            !description ||
            price === undefined ||
            !category
        ) {
            return res.status(400).json({
                message: "Please fill all required fields"
            });
        }

        // Price Validation
        if (
            isNaN(Number(price)) ||
            Number(price) < 0
        ) {
            return res.status(400).json({
                message: "Price must be a valid non-negative number"
            });
        }

        // Stock Validation
        if (
            stock !== undefined &&
            (
                !Number.isInteger(Number(stock)) ||
                Number(stock) < 0
            )
        ) {
            return res.status(400).json({
                message: "Stock must be a non-negative integer"
            });
        }

        // Create Product
        const product = await Product.create({

            name,
            description,
            price: Number(price),
            category,
            stock,
            images,
            variantGroup: typeof req.body.variantGroup === "string" ? req.body.variantGroup.trim() : "",
            variantLabel: typeof req.body.variantLabel === "string" ? req.body.variantLabel.trim() : "",
            seller: req.user.id

        });

        res.status(201).json({

            message: "Product added successfully",
            product

        });

    } catch (error) {

        res.status(500).json({
            message: error.message
        });

    }

};


// =====================================
// 2. Get All Active Products
// =====================================

exports.getAllProducts = async (req, res) => {

    try {

        const products = await Product.find({
            isActive: true, adminBlocked: { $ne: true }
        }).populate("seller", "name email");

        res.status(200).json({

            totalProducts: products.length,
            products

        });

    } catch (error) {

        res.status(500).json({
            message: error.message
        });

    }

};


// =====================================
// 3. Get Seller's Own Products
// =====================================

exports.getMyProducts = async (req, res) => {

    try {

        const products = await Product.find({

            seller: req.user.id

        });

        res.status(200).json({

            totalProducts: products.length,
            products

        });

    } catch (error) {

        res.status(500).json({
            message: error.message
        });

    }

};


// =====================================
// 4. Seller Dashboard Overview
// =====================================

exports.getSellerDashboard = async (req, res) => {

    try {

        const sellerId = new mongoose.Types.ObjectId(req.user.id);

        // Total Products
        const totalProducts = await Product.countDocuments({

            seller: sellerId

        });

        // Active Products
        const activeProducts = await Product.countDocuments({

            seller: sellerId,
            isActive: true, adminBlocked: { $ne: true }

        });

        // Out Of Stock Products
        const outOfStock = await Product.countDocuments({

            seller: sellerId,
            stock: 0

        });

        // Calculate Total Stock
        const stockData = await Product.aggregate([

            {
                $match: {
                    seller: sellerId
                }
            },

            {
                $group: {

                    _id: null,

                    totalStock: {
                        $sum: "$stock"
                    }

                }
            }

        ]);

        const totalStock = stockData.length > 0
            ? stockData[0].totalStock
            : 0;


        res.status(200).json({

            message: "Seller dashboard data fetched successfully",

            dashboard: {

                totalProducts,
                activeProducts,
                outOfStock,
                totalStock

            }

        });

    } catch (error) {

        res.status(500).json({
            message: error.message
        });

    }

};


// =====================================
// 5. Update Seller's Own Product
// =====================================

exports.updateProduct = async (req, res) => {

    try {

        const productId = req.params.id;
        const sellerId = req.user.id;

        const {
            name,
            description,
            price,
            category,
            stock,
            images
        } = req.body;


        // Find Product Belonging to Seller
        const product = await Product.findOne({

            _id: productId,
            seller: sellerId

        });

        if (!product) {

            return res.status(404).json({

                message: "Product not found or access denied"

            });

        }


        // Validate Price
        if (
            price !== undefined &&
            (
                isNaN(Number(price)) ||
                Number(price) < 0
            )
        ) {

            return res.status(400).json({

                message: "Price must be a valid non-negative number"

            });

        }


        // Validate Stock
        if (
            stock !== undefined &&
            (
                !Number.isInteger(Number(stock)) ||
                Number(stock) < 0
            )
        ) {

            return res.status(400).json({

                message: "Stock must be a non-negative integer"

            });

        }


        // Validate Images
        if (
            images !== undefined &&
            !Array.isArray(images)
        ) {

            return res.status(400).json({

                message: "Images must be an array"

            });

        }


        if (typeof req.body.variantGroup === "string") product.variantGroup = req.body.variantGroup.trim();
        if (typeof req.body.variantLabel === "string") product.variantLabel = req.body.variantLabel.trim();
        // Update Product Fields
        if (name !== undefined) {
            product.name = name;
        }

        if (description !== undefined) {
            product.description = description;
        }

        if (price !== undefined) {
            product.price = Number(price);
        }

        if (category !== undefined) {
            product.category = category;
        }

        if (stock !== undefined) {
            product.stock = Number(stock);
        }

        if (images !== undefined) {
            product.images = images;
        }


        // Save Updated Product
        if (req.body.isActive !== undefined) {
            if (typeof req.body.isActive !== "boolean") {
                return res.status(400).json({ message: "isActive must be a boolean" });
            }
            product.isActive = req.body.isActive;
        }

        await product.save();


        res.status(200).json({

            message: "Product updated successfully",
            product

        });

    } catch (error) {

        res.status(500).json({
            message: error.message
        });

    }

};


// =====================================
// Delete Product (Soft Delete)
// =====================================

exports.deleteProduct = async (req, res) => {

    try {
 
        const productId = req.params.id;
        const sellerId = req.user.id;

        const product = await Product.findOne({
            _id: productId,
            seller: sellerId
        });

        if (!product) {
            return res.status(404).json({
                message: "Product not found or access denied"
            });
        }

        product.isActive = false;

        await product.save();

        res.status(200).json({
            message: "Product deleted successfully"
        });

    } catch (error) {

        res.status(500).json({
            message: error.message
        });

    }

};

// =====================================
// Product Search API
// =====================================

exports.searchProducts = async (req, res) => {
    try {
        const keyword = req.query.keyword;

        if (!keyword || keyword.trim() === "") {
            return res.status(400).json({
                message: "Please enter a search keyword"
            });
        }

        const products = await Product.find({
            isActive: true, adminBlocked: { $ne: true },
            $or: [
                { name: { $regex: keyword, $options: "i" } },
                { description: { $regex: keyword, $options: "i" } },
                { category: { $regex: keyword, $options: "i" } }
            ]
        }).populate("seller", "name email");

        const summaries = await Review.aggregate([
            { $match: { product: { $in: products.map(product => product._id) } } },
            { $group: { _id: "$product", averageRating: { $avg: "$rating" }, totalReviews: { $sum: 1 } } }
        ]);
        const byProduct = new Map(summaries.map(summary => [String(summary._id), summary]));
        const catalog = products.map(product => {
            const summary = byProduct.get(String(product._id));
            return {
                ...product.toObject(),
                ratingSummary: {
                    averageRating: summary ? Math.round(summary.averageRating * 10) / 10 : 0,
                    totalReviews: summary?.totalReviews || 0
                }
            };
        });
        res.status(200).json({ totalProducts: catalog.length, products: catalog });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
};


// =====================================
// Get All Product Categories
// =====================================

exports.getCategories = async (req, res) => {
    try {
        const categories = await Product.distinct("category", {
            isActive: true, adminBlocked: { $ne: true }
        });

        res.status(200).json({
            totalCategories: categories.length,
            categories
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
};


// =====================================
// Get Products By Category
// =====================================

exports.getProductsByCategory = async (req, res) => {
    try {
        const category = req.params.category;

        const products = await Product.find({
            category: {
                $regex: `^${category}$`,
                $options: "i"
            },
            isActive: true, adminBlocked: { $ne: true }
        }).populate("seller", "name email");

        res.status(200).json({
            category,
            totalProducts: products.length,
            products
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
};


// =====================================
// Product Search API
// =====================================

exports.searchProducts = async (req, res) => {
    try {
        const keyword = req.query.keyword;

        if (!keyword || keyword.trim() === "") {
            return res.status(400).json({
                message: "Please enter a search keyword"
            });
        }

        const products = await Product.find({
            isActive: true, adminBlocked: { $ne: true },
            $or: [
                { name: { $regex: keyword, $options: "i" } },
                { description: { $regex: keyword, $options: "i" } },
                { category: { $regex: keyword, $options: "i" } }
            ]
        }).populate("seller", "name email");

        const summaries = await Review.aggregate([
            { $match: { product: { $in: products.map(product => product._id) } } },
            { $group: { _id: "$product", averageRating: { $avg: "$rating" }, totalReviews: { $sum: 1 } } }
        ]);
        const byProduct = new Map(summaries.map(summary => [String(summary._id), summary]));
        const catalog = products.map(product => {
            const summary = byProduct.get(String(product._id));
            return {
                ...product.toObject(),
                ratingSummary: {
                    averageRating: summary ? Math.round(summary.averageRating * 10) / 10 : 0,
                    totalReviews: summary?.totalReviews || 0
                }
            };
        });
        res.status(200).json({ totalProducts: catalog.length, products: catalog });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
};


// =====================================
// Get All Product Categories
// =====================================

exports.getCategories = async (req, res) => {
    try {
        const categories = await Product.distinct("category", {
            isActive: true, adminBlocked: { $ne: true }
        });

        res.status(200).json({
            totalCategories: categories.length,
            categories
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
};


// =====================================
// Get Products By Category
// =====================================

exports.getProductsByCategory = async (req, res) => {
    try {
        const category = req.params.category;

        const products = await Product.find({
            category: {
                $regex: `^${category}$`,
                $options: "i"
            },
            isActive: true, adminBlocked: { $ne: true }
        }).populate("seller", "name email");

        res.status(200).json({
            category,
            totalProducts: products.length,
            products
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
};


// =====================================
// Product Image Upload API
// =====================================

exports.uploadProductImages = async (req, res) => {

    try {

        if (!req.files || req.files.length === 0) {
            return res.status(400).json({
                message: "Please upload at least one image"
            });
        }

        const imageUrls = req.files.map(file => {
            return `/uploads/products/${file.filename}`;
        });

        res.status(200).json({
            message: "Product images uploaded successfully",
            totalImages: imageUrls.length,
            images: imageUrls
        });

    } catch (error) {

        res.status(500).json({
            message: error.message
        });

    }

};

exports.getAdminProducts = async (req, res) => {
    try {
        const products = await Product.find().populate("seller", "name email").sort({ createdAt: -1 });
        return res.json({ products, totalProducts: products.length });
    } catch (error) {
        return res.status(500).json({ message: "Products could not be loaded" });
    }
};

exports.setAdminProductBlock = async (req, res) => {
    try {
        const { id } = req.params;
        const { adminBlocked } = req.body || {};
        if (!mongoose.Types.ObjectId.isValid(id) || typeof adminBlocked !== "boolean") {
            return res.status(400).json({ message: "Valid product ID and adminBlocked are required" });
        }
        const product = await Product.findByIdAndUpdate(
            id, { $set: { adminBlocked } }, { new: true, runValidators: true }
        ).populate("seller", "name email");
        if (!product) return res.status(404).json({ message: "Product not found" });
        return res.json({ message: adminBlocked ? "Product blocked by admin" : "Admin block removed", product });
    } catch (error) {
        return res.status(500).json({ message: "Product visibility update failed" });
    }
};