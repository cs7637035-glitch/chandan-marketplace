const test = require("node:test");
const assert = require("node:assert/strict");
const { calculateOrderStatus, canAdvanceStatus } = require("../utils/orderStatus");

test("overall status reflects all items", () => {
    const status = (...values) => calculateOrderStatus(values.map(value => ({ status: value })));
    assert.equal(status(), "pending");
    assert.equal(status("pending", "pending"), "pending");
    assert.equal(status("pending", "delivered"), "processing");
    assert.equal(status("processing", "shipped"), "shipped");
    assert.equal(status("delivered", "delivered"), "delivered");
    assert.equal(status("cancelled", "delivered"), "partially_cancelled");
    assert.equal(status("cancelled", "cancelled"), "cancelled");
});

test("status can only move forward for active items", () => {
    assert.equal(canAdvanceStatus("pending", "processing"), true);
    assert.equal(canAdvanceStatus("pending", "delivered"), true);
    assert.equal(canAdvanceStatus("shipped", "processing"), false);
    assert.equal(canAdvanceStatus("delivered", "delivered"), false);
    assert.equal(canAdvanceStatus("cancelled", "delivered"), false);
    assert.equal(canAdvanceStatus("unknown", "processing"), false);
});