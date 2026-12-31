const express = require("express");
const router = express.Router();

const {
    addProduct,
    getAllProducts,
    getMyProducts,
    getSellerDashboard,
    updateProduct,
    deleteProduct,
    searchProducts,
    getCategories,
    getProductsByCategory,
    uploadProductImages
} = require("../controllers/productController");

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");
const upload = require("../middleware/uploadMiddleware");

// =====================================
// Product Route Test
// =====================================

router.get("/test", (req, res) => {
    res.send("Product Routes Working Successfully!");
});

// =====================================
// Get All Products
// =====================================

router.get("/", getAllProducts);

// =====================================
// Product Search
// =====================================

router.get("/search", searchProducts);

// =====================================
// Get All Categories
// =====================================

router.get("/categories", getCategories);

// =====================================
// Get Products By Category
// =====================================

router.get("/category/:category", getProductsByCategory);

// =====================================
// Get Seller's Own Products
// =====================================

router.get(
    "/my-products",
    authMiddleware,
    roleMiddleware("seller", "admin"),
    getMyProducts
);

// =====================================
// Seller Dashboard
// =====================================

router.get(
    "/seller-dashboard",
    authMiddleware,
    roleMiddleware("seller", "admin"),
    getSellerDashboard
);

// =====================================
// Add New Product
// =====================================

router.post(
    "/",
    authMiddleware,
    roleMiddleware("seller", "admin"),
    addProduct
);

// =====================================
// Upload Product Images
// =====================================

router.post(
    "/upload-images",
    authMiddleware,
    roleMiddleware("seller", "admin"),
    upload.array("images", 5),
    uploadProductImages
);

// =====================================
// Update Product
// =====================================

router.put(
    "/:id",
    authMiddleware,
    roleMiddleware("seller", "admin"),
    updateProduct
);

// =====================================
// Delete Product
// =====================================

router.delete(
    "/:id",
    authMiddleware,
    roleMiddleware("seller", "admin"),
    deleteProduct
);

const { getAdminProducts, setAdminProductBlock } = require("../controllers/productController");
router.get("/admin/all", authMiddleware, roleMiddleware("admin"), getAdminProducts);
router.put("/admin/:id/block", authMiddleware, roleMiddleware("admin"), setAdminProductBlock);
module.exports = router;