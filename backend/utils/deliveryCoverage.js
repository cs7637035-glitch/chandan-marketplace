const Coverage = require("../models/DeliveryCoverage");
function validPin(pin) { return typeof pin === "string" && /^[1-9][0-9]{5}$/.test(pin); }
function parsePins(values) {
    if (!Array.isArray(values) || values.length > 100000) throw new Error("Invalid PIN list.");
    const pins = [...new Set(values.map(value => String(value).trim()).filter(Boolean))];
    if (!pins.every(validPin)) throw new Error("Each PIN must contain six digits and start with 1–9.");
    return pins;
}
async function getCoverage() {
    const saved = await Coverage.findById("default").lean();
    if (saved) return { pincodes: saved.pincodes, source: "admin", updatedAt: saved.updatedAt };
    const env = (process.env.DELIVERY_PINCODES || "").split(",").map(p => p.trim()).filter(Boolean);
    return { pincodes: parsePins(env), source: env.length ? "environment" : "unconfigured" };
}
async function checkDelivery(value) {
    const pin = String(value || "").trim();
    if (!validPin(pin)) return { valid: false, available: false };
    const coverage = await getCoverage();
    return { valid: true, available: coverage.pincodes.includes(pin), configured: coverage.pincodes.length > 0 };
}
module.exports = { validPin, parsePins, getCoverage, checkDelivery };
