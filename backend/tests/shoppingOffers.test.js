const test = require("node:test");
const assert = require("node:assert/strict");
const { calculateDiscount, checkPincode } = require("../utils/shoppingOffers");

test("coupons enforce minimums and caps", () => {
    assert.deepEqual(calculateDiscount(1000, " chandan10 "), { code: "CHANDAN10", discount: 100 });
    assert.equal(calculateDiscount(10000, "CHANDAN5").discount, 250);
    assert.throws(() => calculateDiscount(100, "CHANDAN5"));
    assert.throws(() => calculateDiscount(1000, "UNKNOWN"));
});
test("PIN validation rejects invalid values", () => {
    assert.equal(checkPincode("123").valid, false);
    assert.equal(checkPincode("751001").valid, true);
});
