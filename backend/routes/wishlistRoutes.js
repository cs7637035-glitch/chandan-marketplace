const express = require("express");
const router = express.Router();

// Import Wishlist Controller Functions
const {
    addToWishlist,
    getMyWishlist,
    removeFromWishlist,
    clearWishlist
} = require("../controllers/wishlistController");

// Import Middleware
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

// Protect All Wishlist Routes
router.use(
    authMiddleware,
    roleMiddleware("customer")
);

// 1. Add Product To Wishlist
router.post("/add", addToWishlist);

// 2. View My Wishlist
router.get("/", getMyWishlist);

// 3. Remove Product From Wishlist
router.delete("/remove/:productId", removeFromWishlist);

// 4. Clear Entire Wishlist
router.delete("/clear", clearWishlist);

module.exports = router;