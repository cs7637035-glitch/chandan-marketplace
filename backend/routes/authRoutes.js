const express = require("express");
const router = express.Router();
const { createRateLimit } = require("../middleware/rateLimit");
const authLimit = createRateLimit({ limit: 15, windowMs: 15 * 60 * 1000 });

const {
    register,
    login,
    getProfile,
    registerSeller
} = require("../controllers/authController");

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");
const { updateProfile } = require("../controllers/authController");

// Customer Registration
router.post("/register", authLimit, register);

// Customer Login
router.post("/login", authLimit, login);

// Customer Profile
router.get("/profile", authMiddleware, getProfile);
router.put("/profile", authMiddleware, roleMiddleware("customer"), updateProfile);

// Seller Registration
router.post("/register-seller", authLimit, registerSeller);

const { getAdminUsers } = require("../controllers/authController");
router.get("/admin/users", authMiddleware, roleMiddleware("admin"), getAdminUsers);
const { changePassword } = require("../controllers/authController");
router.put("/password", authMiddleware, roleMiddleware("customer"), changePassword);
module.exports = router;