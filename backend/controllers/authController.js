const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

// User Registration
exports.register = async (req, res) => {
    try {
        const { name, email, password } = req.body || {};
        if (typeof name !== "string" || !name.trim() ||
            typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
            typeof password !== "string") {
            return res.status(400).json({ message: "Valid name, email and password are required" });
        }
        if (password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
            return res.status(400).json({ message: "Password must be at least 8 characters and at most 72 bytes" });
        }
        const existingUser = await User.findOne({ email: email.trim() });

        if (existingUser) {
            return res.status(400).json({
                message: "Email already registered"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await User.create({
            name: name.trim(),
            email: email.trim(),
            password: hashedPassword
        });

        res.status(201).json({
            message: "Registration successful",
            user: {
                id: user._id,
                name: user.name,
                email: user.email
            }
        });

    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ message: "Email already registered" });
        res.status(500).json({
            message: error.message
        });
    }
};


// User Login
exports.login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (typeof email !== "string" || typeof password !== "string" || email.length > 254 || password.length > 72 || Buffer.byteLength(password, "utf8") > 72 || !email.trim() || !password) {
            return res.status(400).json({
                message: "Email and password are required"
            });
        }

        const user = await User.findOne({ email: email.trim() });

        if (!user) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        const isMatch = await bcrypt.compare(
            password,
            user.password
        );

        if (!isMatch) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        const token = jwt.sign(
            {
                id: user._id,
                role: user.role,
                  tokenVersion: user.tokenVersion || 0
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "7d"
            }
        );

        res.status(200).json({
            message: "Login successful",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
};



// Get Customer Profile
exports.getProfile = async (req, res) => {
    try {

        const user = await User.findById(req.user.id).select("-password -tokenVersion");

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        res.status(200).json({
            message: "Profile fetched successfully",
            user
        });

    } catch (error) {

        res.status(500).json({
            message: error.message
        });

    }
};



// Seller Registration
exports.registerSeller = async (req, res) => {
    try {
        const { name, email, password } = req.body || {};
        if (typeof name !== "string" || !name.trim() || name.trim().length > 80 ||
            typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
            typeof password !== "string" || password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
            return res.status(400).json({ message: "Valid name, email and password (8 characters minimum, 72 bytes maximum) are required" });
        }
        const cleanEmail = email.trim();
        if (await User.exists({ email: cleanEmail })) {
            return res.status(409).json({ message: "Email already registered" });
        }
        const seller = await User.create({
            name: name.trim(), email: cleanEmail, password: await bcrypt.hash(password, 10), role: "seller"
        });
        return res.status(201).json({
            message: "Seller registration successful",
            seller: { id: seller._id, name: seller.name, email: seller.email, role: seller.role }
        });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ message: "Email already registered" });
        return res.status(500).json({ message: "Seller registration failed" });
    }
};
exports.updateProfile = async (req, res) => {
    try {
        const { name } = req.body || {};
        if (typeof name !== "string" || !name.trim() || name.trim().length > 80) {
            return res.status(400).json({ message: "Name must be between 1 and 80 characters" });
        }
        const user = await User.findOneAndUpdate(
            { _id: req.user.id, role: "customer" },
            { $set: { name: name.trim() } },
            { new: true, runValidators: true }
        ).select("name email role");
        if (!user) return res.status(404).json({ message: "Customer not found" });
        return res.status(200).json({
            message: "Profile updated successfully",
            user: { id: user._id, name: user.name, email: user.email, role: user.role }
        });
    } catch (error) {
        return res.status(500).json({ message: "Profile update failed" });
    }
};

exports.getAdminUsers = async (req, res) => {
    try {
        const page = Math.max(1, Math.min(1000000, Number.parseInt(req.query.page, 10) || 1));
        const limit = 25;
        const filter = {};
        const roles = ["customer", "seller", "admin", "delivery"];
        if (req.query.role && req.query.role !== "all") {
            if (!roles.includes(req.query.role)) return res.status(400).json({ message: "Invalid role" });
            filter.role = req.query.role;
        }
        const query = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 100) : "";
        if (query) {
            const escaped = query.replace(/[.*+?^$ {}()|[\]\\]/g, "\\$&");
            const pattern = new RegExp(escaped, "i");
            filter.$or = [{ name: pattern }, { email: pattern }];
        }
        const [users, total] = await Promise.all([
            User.find(filter).select("name email role createdAt").sort({ createdAt: -1, _id: -1 })
                .skip((page - 1) * limit).limit(limit).lean(),
            User.countDocuments(filter)
        ]);
        return res.json({ users, total, page, totalPages: Math.ceil(total / limit) });
    } catch (error) {
        return res.status(500).json({ message: "Users could not be loaded" });
    }
};

exports.changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body || {};
        if (typeof currentPassword !== "string" || typeof newPassword !== "string" ||
            newPassword.length < 8 || Buffer.byteLength(newPassword, "utf8") > 72) {
            return res.status(400).json({ message: "New password must be at least 8 characters and at most 72 bytes" });
        }
        const user = await User.findById(req.user.id);
        if (!user || !await bcrypt.compare(currentPassword, user.password)) {
            return res.status(400).json({ message: "Current password is incorrect" });
        }
        if (await bcrypt.compare(newPassword, user.password)) {
            return res.status(400).json({ message: "Choose a different password" });
        }
        const hash = await bcrypt.hash(newPassword, 10);
        const updated = await User.findOneAndUpdate(
            { _id: user._id, password: user.password },
            { $set: { password: hash }, $inc: { tokenVersion: 1 } }
        );
        if (!updated) return res.status(409).json({ message: "Account changed. Please sign in again." });
        return res.json({ message: "Password changed. Please sign in again." });
    } catch (error) {
        return res.status(500).json({ message: "Password change failed" });
    }
};