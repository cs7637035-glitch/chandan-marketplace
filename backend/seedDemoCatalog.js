const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
require("dotenv").config({ path: path.join(__dirname, ".env"), quiet: true });
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("./models/User");
const Product = require("./models/Product");

async function seed() {
    const products = JSON.parse(fs.readFileSync(path.join(__dirname, "data", "demo-products.json"), "utf8").replace(/^\uFEFF/, ""));
    await mongoose.connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/chandan_marketplace", { serverSelectionTimeoutMS: 5000 });
    try {
        const email = "demo-catalog@chandan.local";
        let seller = await User.findOne({ email });
        if (seller && seller.role !== "seller") throw new Error("Demo seller email belongs to another role.");
        if (!seller) {
            seller = await User.create({
                name: "Chandan Demo Store", email, role: "seller",
                password: await bcrypt.hash(crypto.randomBytes(32).toString("hex"), 10)
            });
        }
        let inserted = 0;
        for (const item of products) {
            const id = crypto.createHash("sha256").update("chandan-dummyjson-" + item.sourceId).digest("hex").slice(0, 24);
            const result = await Product.updateOne({ _id: id }, {
                $setOnInsert: {
                    name: item.name, description: item.description, category: item.category,
                    price: item.price, stock: item.stock, images: [item.image], seller: seller._id,
                    isActive: true, adminBlocked: false
                }
            }, { upsert: true, runValidators: true, timestamps: false });
            inserted += result.upsertedCount;
        }
        console.log("Demo products added: " + inserted + "; already present: " + (products.length - inserted));
    } finally {
        await mongoose.disconnect();
    }
}
seed().catch(error => { console.error("Demo catalog import failed:", error.message); process.exitCode = 1; });
