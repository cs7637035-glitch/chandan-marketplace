const coupons = {
    CHANDAN5: { percent: 5, minimum: 499, maximum: 250 },
    CHANDAN10: { percent: 10, minimum: 999, maximum: 500 }
};
function normalizeCode(value) { return typeof value === "string" ? value.trim().toUpperCase() : ""; }
function calculateDiscount(subtotal, value) {
    const code = normalizeCode(value);
    if (!code) return { code: "", discount: 0 };
    const offer = Object.prototype.hasOwnProperty.call(coupons, code) && coupons[code];
    if (!offer) throw new Error("Invalid coupon code.");
    if (subtotal < offer.minimum) throw new Error("Minimum order for this coupon is ₹" + offer.minimum + ".");
    return { code, discount: Math.min(offer.maximum, Math.round(subtotal * offer.percent) / 100) };
}
function checkPincode(value) {
    const pin = String(value || "").trim();
    if (!/^[1-9][0-9]{5}$/.test(pin)) return { valid: false, available: false };
    const list = (process.env.DELIVERY_PINCODES || "").split(",").map(p => p.trim()).filter(Boolean);
    return { valid: true, available: !list.length || list.includes(pin), demo: !list.length };
}
module.exports = { calculateDiscount, checkPincode };
