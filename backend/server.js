const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const multer = require("multer");

const app = express();
const origins = process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(",").map(value => value.trim()).filter(Boolean)
    : /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
app.use((req, res, next) => {
    res.set("X-Content-Type-Options", "nosniff");
    res.set("X-Frame-Options", "DENY");
    res.set("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
});
app.use(cors({ origin: origins }));
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.status(ready ? 200 : 503).json({ status: ready ? "ok" : "unavailable" });
});
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/products", require("./routes/productRoutes"));
app.use("/api/cart", require("./routes/cartRoutes"));
app.use("/api/wishlist", require("./routes/wishlistRoutes"));
app.get("/api/shopping/pincode/:pin", async (req, res) => {
    const result = await require("./utils/deliveryCoverage").checkDelivery(req.params.pin);
    res.status(result.valid ? 200 : 400).json(result);
});
app.use("/api/payments", require("./routes/paymentRoutes"));
app.use("/api/notifications", require("./routes/notificationRoutes"));
app.use("/api/support", require("./routes/supportRoutes"));
app.use("/api/orders", require("./routes/orderRoutes"));
app.use("/api/addresses", require("./routes/addressRoutes"));
app.use("/api/reviews", require("./routes/reviewRoutes"));
app.use("/api/admin", require("./routes/adminRoutes"));
app.use("/uploads", express.static(require("./utils/uploadPaths")));
app.use("/demo-products", express.static(path.join(__dirname, "assets", "demo-products")));
const frontendDist = path.join(__dirname, "../frontend/dist");
if (require("fs").existsSync(path.join(frontendDist, "index.html"))) {
    app.use(express.static(frontendDist));
} else {
    app.get("/", (req, res) => res.send("Welcome to Chandan Marketplace API!"));
}
app.use("/api", (req, res) => res.status(404).json({ message: "API route not found" }));

app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error instanceof multer.MulterError) {
        return res.status(400).json({ message: error.code === "LIMIT_FILE_SIZE"
            ? "Image must be 5 MB or smaller" : "Image upload limit exceeded" });
    }
    if (error instanceof SyntaxError && error.status === 400) {
        return res.status(400).json({ message: "Invalid JSON request" });
    }
    return res.status(500).json({ message: "Request could not be completed" });
});

async function start() {
    if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is missing in backend/.env");
    await mongoose.connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/chandan_marketplace", {
        serverSelectionTimeoutMS: 5000
    });
    console.log("MongoDB Connected Successfully!");
    require("./utils/emailNotifications").start();
    const port = process.env.PORT || 5000;
    const server = app.listen(port, () => console.log("Server running on port " + port));
    server.on("error", async error => {
        console.error("Server could not start:", error.message);
        await mongoose.disconnect();
        process.exitCode = 1;
    });
    const stop = () => { require("./utils/emailNotifications").stop(); server.close(async () => { await mongoose.disconnect(); }); };
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
}

start().catch(async error => {
    console.error("Startup failed:", error.message);
    await mongoose.disconnect().catch(() => {});
    process.exitCode = 1;
});