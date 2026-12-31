const User = require("../models/User");
const Product = require("../models/Product");
const Order = require("../models/Order");

exports.getOverview = async (req, res) => {
    try {
        const [users, products, visibleProducts, blockedProducts, orderGroups] = await Promise.all([
            User.countDocuments(),
            Product.countDocuments(),
            Product.countDocuments({ isActive: true, adminBlocked: { $ne: true } }),
            Product.countDocuments({ adminBlocked: true }),
            Order.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }])
        ]);
        const orderStatuses = Object.fromEntries(orderGroups.map((group) => [group._id, group.count]));
        const orders = orderGroups.reduce((total, group) => total + group.count, 0);
        return res.json({ overview: { users, products, visibleProducts, blockedProducts, orders, orderStatuses } });
    } catch (error) {
        return res.status(500).json({ message: "Overview could not be loaded" });
    }
};
exports.getAnalytics = async (req, res) => {
    try {
        const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        const lowFilter = { isActive: true, stock: { $lte: 5 } };
        const [daily, delivered, topProducts, lowStockCount, lowStock] = await Promise.all([
            Order.aggregate([
                { $match: { createdAt: { $gte: since }, status: { $nin: ["cancelled"] } } },
                { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "Asia/Kolkata" } }, count: { $sum: 1 } } },
                { $sort: { _id: 1 } }
            ]),
            Order.aggregate([
                { $match: { status: "delivered", createdAt: { $gte: since } } },
                { $group: { _id: null, value: { $sum: "$totalAmount" }, count: { $sum: 1 } } }
            ]),
            Order.aggregate([
                { $match: { createdAt: { $gte: since } } }, { $unwind: "$items" },
                { $match: { "items.status": "delivered" } },
                { $group: { _id: "$items.product", name: { $first: "$items.name" }, units: { $sum: "$items.quantity" } } },
                { $sort: { units: -1 } }, { $limit: 5 }
            ]),
            Product.countDocuments(lowFilter),
            Product.find(lowFilter).select("name stock category seller").sort({ stock: 1 }).limit(100).lean()
        ]);
        res.json({ analytics: { daily: daily.map(d => ({ date: d._id, count: d.count })),
            deliveredOrderValue: delivered[0]?.value || 0, deliveredOrders: delivered[0]?.count || 0,
            topProducts, lowStockCount, lowStock, threshold: 5 } });
    } catch (error) { res.status(500).json({ message: "Analytics could not be loaded." }); }
};
