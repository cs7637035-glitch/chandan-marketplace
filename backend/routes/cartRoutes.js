const express = require("express");
const router = express.Router();

// Import Cart Controller Functions
const {
    addToCart,
    getMyCart,
    updateCartQuantity,
    removeFromCart,
    clearCart
} = require("../controllers/cartController");

// Import Middleware
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

// Protect All Cart Routes
router.use(
    authMiddleware,
    roleMiddleware("customer")
);

// 1. Add Product To Cart
router.post("/add", addToCart);

// 2. View My Cart
router.get("/", getMyCart);

// 3. Update Product Quantity
router.put("/update/:productId", updateCartQuantity);

// 4. Remove Product From Cart
router.delete("/remove/:productId", removeFromCart);

// 5. Clear Shopping Cart
router.delete("/clear", clearCart);

module.exports = router;