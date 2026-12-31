const jwt = require("jsonwebtoken");
const User = require("../models/User");

const authMiddleware = async (req, res, next) => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
        return res.status(401).json({ message: "Access denied. No token provided." });
    }
    let decoded;
    try {
        decoded = jwt.verify(header.slice(7), process.env.JWT_SECRET);
    } catch (error) {
        return res.status(401).json({ message: "Invalid or expired token" });
    }
    try {
        const user = await User.findById(decoded.id).select("role tokenVersion").lean();
        if (!user || (decoded.tokenVersion || 0) !== (user.tokenVersion || 0)) {
            return res.status(401).json({ message: "Session expired. Please sign in again." });
        }
        req.user = { ...decoded, id: user._id.toString(), role: user.role };
        return next();
    } catch (error) {
        return res.status(503).json({ message: "Authentication service unavailable" });
    }
};
module.exports = authMiddleware;