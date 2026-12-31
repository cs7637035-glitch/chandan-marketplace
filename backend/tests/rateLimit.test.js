const test = require("node:test");
const assert = require("node:assert/strict");
const { createRateLimit } = require("../middleware/rateLimit");
test("rate limiter blocks excess attempts per address", () => {
  const limit = createRateLimit({ limit: 2, windowMs: 60000 });
  let passed = 0, status = 200;
  const response = { set() {}, status(code) { status = code; return this; }, json() {} };
  for (let i = 0; i < 3; i++) limit({ ip: "test" }, response, () => passed++);
  assert.equal(passed, 2);
  assert.equal(status, 429);
  limit({ ip: "other" }, response, () => passed++);
  assert.equal(passed, 3);
});
