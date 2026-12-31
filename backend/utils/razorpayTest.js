const crypto = require("crypto");
function configured() {
  return /^rzp_test_[A-Za-z0-9]+$/.test(process.env.RAZORPAY_KEY_ID || "") && Boolean(process.env.RAZORPAY_KEY_SECRET);
}
async function gateway(path, method = "GET", body) {
  if (!configured()) throw new Error("Razorpay Test Mode keys are not configured.");
  const auth = Buffer.from(process.env.RAZORPAY_KEY_ID + ":" + process.env.RAZORPAY_KEY_SECRET).toString("base64");
  const response = await fetch("https://api.razorpay.com/v1" + path, {
    method, headers: { Authorization: "Basic " + auth, "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(15000)
  });
  const data = await response.json();
  if (!response.ok) throw new Error("Razorpay request failed. Check test keys and gateway settings.");
  return data;
}
function fingerprint(items) {
  return crypto.createHash("sha256").update(JSON.stringify(items.map(i => [
    String(i.product?._id || i.product), Number(i.quantity), Number(i.price)
  ]).sort((a,b) => a[0].localeCompare(b[0])))).digest("hex");
}
function validSignature(orderId, paymentId, signature) {
  if (!/^order_[A-Za-z0-9]+$/.test(orderId || "") || !/^pay_[A-Za-z0-9]+$/.test(paymentId || "") ||
      !/^[a-f0-9]{64}$/i.test(signature || "")) return false;
  const expected = crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(orderId + "|" + paymentId).digest();
  return crypto.timingSafeEqual(expected, Buffer.from(signature, "hex"));
}
module.exports = { configured, gateway, fingerprint, validSignature };
