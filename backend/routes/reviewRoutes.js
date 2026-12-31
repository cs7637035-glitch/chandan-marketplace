const express = require("express");

const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");
const {
    getProductReviews,
    createReview,
    updateReview,
    deleteReview
} = require("../controllers/reviewController");

router.get("/product/:productId", getProductReviews);
router.post("/:productId", authMiddleware, roleMiddleware("customer"), createReview);
router.put("/:productId", authMiddleware, roleMiddleware("customer"), updateReview);
router.delete("/:productId", authMiddleware, roleMiddleware("customer"), deleteReview);

module.exports = router;
