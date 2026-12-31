import { useState } from "react";
import { API } from "./api";

export default function CheckoutOffers({ pin, token, total, onCoupon }) {
  const [code, setCode] = useState("");
  const [quote, setQuote] = useState(null);
  const [pinResult, setPinResult] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function checkPin() {
    setPinResult(""); setError("");
    try {
      const response = await fetch(API + "/api/shopping/pincode/" + encodeURIComponent(pin || ""));
      const data = await response.json();
      setPinResult(data.configured === false ? "Delivery coverage is not configured yet." : !data.valid ? "Enter a valid 6-digit PIN." : data.available
        ? (data.demo ? "Delivery available in demo mode." : "Delivery available.") : "Delivery unavailable.");
    } catch { setError("PIN check failed. Try again."); }
  }
  async function apply(event) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      const response = await fetch(API + "/api/orders/quote", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({ couponCode: code })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Coupon failed.");
      setQuote(data); onCoupon(data.couponCode);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <section className="checkout-offers">
    <h3>Delivery check</h3>
    <button className="text-button" type="button" onClick={checkPin}>Check PIN {pin || ""}</button>
    {pinResult && <p role="status">{pinResult}</p>}
    <h3>Coupons</h3>
    <p>CHANDAN5 · 5% off above ₹499, up to ₹250</p>
    <p>CHANDAN10 · 10% off above ₹999, up to ₹500</p>
    <form onSubmit={apply}>
      <label>Coupon code <input value={code} onChange={e => setCode(e.target.value)} placeholder="Enter code" required /></label>
      <button className="text-button" disabled={busy}>Apply</button>
    </form>
    {quote && <><p>Discount ₹{quote.discount.toLocaleString("en-IN")}</p>
      <button className="text-button" onClick={() => { setQuote(null); setCode(""); onCoupon(""); }}>Remove coupon</button></>}
    {error && <p className="message error" role="alert">{error}</p>}
    <p><strong>Total ₹{Number(quote?.total ?? total).toLocaleString("en-IN")}</strong></p>
  </section>;
}
