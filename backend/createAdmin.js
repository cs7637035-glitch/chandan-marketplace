require("dotenv").config({ path: require("path").join(__dirname, ".env") });
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("./models/User");

async function createAdmin() {
  const name = (process.env.MARKETPLACE_ADMIN_NAME || "").trim();
  const email = (process.env.MARKETPLACE_ADMIN_EMAIL || "").trim();
  const password = process.env.MARKETPLACE_ADMIN_PASSWORD || "";
  if (!name || name.length > 80 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Valid name and email are required.");
  }
  if (password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
    throw new Error("Password must be at least 8 characters and at most 72 bytes.");
  }
  await mongoose.connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/chandan_marketplace", { serverSelectionTimeoutMS: 5000 });
  try {
    if (await User.exists({ email })) {
      throw new Error("Email already registered. Existing accounts were not changed.");
    }
    const hash = await bcrypt.hash(password, 10);
    await User.create({ name, email, password: hash, role: "admin" });
    console.log("Admin account created successfully.");
  } finally {
    await mongoose.disconnect();
  }
}

createAdmin().catch((error) => {
  console.error(error.code === 11000 ? "Email already registered." : error.message);
  process.exitCode = 1;
});