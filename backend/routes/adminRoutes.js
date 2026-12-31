const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");
const { getOverview } = require("../controllers/adminController");

const router = express.Router();
router.get("/overview", authMiddleware, roleMiddleware("admin"), getOverview);

router.get("/delivery-coverage", authMiddleware, roleMiddleware("admin"), async (req, res) => {
    const { getCoverage } = require("../utils/deliveryCoverage");
    res.json(await getCoverage());
});
router.put("/delivery-coverage", authMiddleware, roleMiddleware("admin"), async (req, res) => {
    try {
        const { parsePins } = require("../utils/deliveryCoverage");
        const pincodes = parsePins(req.body.pincodes);
        const Coverage = require("../models/DeliveryCoverage");
        const coverage = await Coverage.findByIdAndUpdate("default", { pincodes }, { upsert: true, new: true, runValidators: true });
        res.json({ message: "Delivery coverage saved.", pincodes: coverage.pincodes });
    } catch (error) { res.status(400).json({ message: error.message }); }
});
router.get("/analytics", authMiddleware, roleMiddleware("admin"), require("../controllers/adminController").getAnalytics);
module.exports = router;