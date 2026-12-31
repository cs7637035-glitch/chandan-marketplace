const mongoose = require("mongoose");

const Order = require("../models/Order");
const Product = require("../models/Product");
const Review = require("../models/Review");

const getUserId = (req) => req.user.id || req.user._id || req.user.userId;

const isValidId = (value) => mongoose.Types.ObjectId.isValid(value);

const hasDeliveredProduct = async (userId, productId) => {
    const order = await Order.findOne({
        user: userId,
        items: {
            $elemMatch: {
                product: productId,
                status: "delivered"
            }
        }
    }).select("_id");

    return Boolean(order);
};

// Public: list reviews and rating summary for a product.
exports.getProductReviews = async (req, res) => {
    try {
        const { productId } = req.params;

        if (!isValidId(productId)) {
            return res.status(400).json({ message: "Invalid product ID" });
        }

        const product = await Product.findOne({ _id: productId, isActive: true, adminBlocked: { $ne: true } }).select("_id");
        if (!product) {
            return res.status(404).json({ message: "Product not found" });
        }

        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
        const [reviews, totalReviews, summary] = await Promise.all([
            Review.find({ product: productId })
                .populate("user", "name")
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit),
            Review.countDocuments({ product: productId }),
            Review.aggregate([
                { $match: { product: new mongoose.Types.ObjectId(productId) } },
                {
                    $group: {
                        _id: "$product",
                        averageRating: { $avg: "$rating" },
                        totalReviews: { $sum: 1 },
                        oneStar: { $sum: { $cond: [{ $eq: ["$rating", 1] }, 1, 0] } },
                        twoStars: { $sum: { $cond: [{ $eq: ["$rating", 2] }, 1, 0] } },
                        threeStars: { $sum: { $cond: [{ $eq: ["$rating", 3] }, 1, 0] } },
                        fourStars: { $sum: { $cond: [{ $eq: ["$rating", 4] }, 1, 0] } },
                        fiveStars: { $sum: { $cond: [{ $eq: ["$rating", 5] }, 1, 0] } }
                    }
                }
            ])
        ]);

        const ratingCounts = {
            1: summary[0]?.oneStar || 0,
            2: summary[0]?.twoStars || 0,
            3: summary[0]?.threeStars || 0,
            4: summary[0]?.fourStars || 0,
            5: summary[0]?.fiveStars || 0
        };

        return res.status(200).json({
            message: "Product reviews fetched successfully",
            averageRating: summary[0] ? Number(summary[0].averageRating.toFixed(2)) : 0,
            totalReviews,
            ratingCounts,
            page,
            totalPages: Math.ceil(totalReviews / limit),
            reviews
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

// Customer: create a review only after a delivered purchase.
exports.createReview = async (req, res) => {
    try {
        const { productId } = req.params;
        const { rating, comment } = req.body;

        if (!isValidId(productId)) {
            return res.status(400).json({ message: "Invalid product ID" });
        }
        if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
            return res.status(400).json({ message: "Rating must be a whole number from 1 to 5" });
        }
        if (typeof comment !== "string" || comment.trim().length < 3 || comment.trim().length > 1000) {
            return res.status(400).json({ message: "Comment must be between 3 and 1000 characters" });
        }

        const product = await Product.findOne({ _id: productId, isActive: true, adminBlocked: { $ne: true } }).select("_id");
        if (!product) {
            return res.status(404).json({ message: "Product not found" });
        }

        const userId = getUserId(req);
        if (!await hasDeliveredProduct(userId, productId)) {
            return res.status(403).json({ message: "Only customers with a delivered order for this product can review it" });
        }

        const review = await Review.create({
            user: userId,
            product: productId,
            rating,
            comment: comment.trim()
        });

        await review.populate("user", "name");
        return res.status(201).json({ message: "Review created successfully", review });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({ message: "You have already reviewed this product" });
        }
        if (error.name === "ValidationError") {
            return res.status(400).json({ message: error.message });
        }
        return res.status(500).json({ message: error.message });
    }
};

// Customer: edit their own review.
exports.updateReview = async (req, res) => {
    try {
        const { productId } = req.params;
        const { rating, comment } = req.body;

        if (!isValidId(productId)) {
            return res.status(400).json({ message: "Invalid product ID" });
        }
        if (rating !== undefined && (!Number.isInteger(rating) || rating < 1 || rating > 5)) {
            return res.status(400).json({ message: "Rating must be a whole number from 1 to 5" });
        }
        if (comment !== undefined && (typeof comment !== "string" || comment.trim().length < 3 || comment.trim().length > 1000)) {
            return res.status(400).json({ message: "Comment must be between 3 and 1000 characters" });
        }
        if (rating === undefined && comment === undefined) {
            return res.status(400).json({ message: "Provide a rating or comment to update" });
        }

        const updates = {};
        if (rating !== undefined) updates.rating = rating;
        if (comment !== undefined) updates.comment = comment.trim();

        const review = await Review.findOneAndUpdate(
            { product: productId, user: getUserId(req) },
            { $set: updates },
            { new: true, runValidators: true }
        ).populate("user", "name");

        if (!review) {
            return res.status(404).json({ message: "Your review for this product was not found" });
        }
        return res.status(200).json({ message: "Review updated successfully", review });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

// Customer: delete their own review.
exports.deleteReview = async (req, res) => {
    try {
        const { productId } = req.params;
        if (!isValidId(productId)) {
            return res.status(400).json({ message: "Invalid product ID" });
        }

        const review = await Review.findOneAndDelete({
            product: productId,
            user: getUserId(req)
        });

        if (!review) {
            return res.status(404).json({ message: "Your review for this product was not found" });
        }
        return res.status(200).json({ message: "Review deleted successfully" });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};
