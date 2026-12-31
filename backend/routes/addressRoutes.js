
const express = require("express");
const router = express.Router();

const {
    addAddress,
    getMyAddresses,
    updateAddress,
    deleteAddress,
    setDefaultAddress
} = require("../controllers/addressController");

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

// Only logged-in customers can manage their addresses
router.use(authMiddleware, roleMiddleware("customer"));

// Add new address
router.post("/", addAddress);

// View all saved addresses
router.get("/", getMyAddresses);

// Update address
router.put("/:id", updateAddress);

// Delete address
router.delete("/:id", deleteAddress);

// Set default address
router.put("/:id/default", setDefaultAddress);

module.exports = router;
