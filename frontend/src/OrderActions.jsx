import SupportPanel from "./SupportPanel";
import { useState } from "react";
import { createPortal } from "react-dom";
import { API } from "./api";

export default function OrderActions({ order, products, token, onBuy, onUpdate }) {
  const [returnItem, setReturnItem] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [invoice, setInvoice] = useState(false);
  const [support, setSupport] = useState(false);

  async function submitReturn(event) {
    event.preventDefault();
    if (busy || reason.trim().length < 5) return;
    setBusy(true);
    try {
      const response = await fetch(API + "/api/orders/" + encodeURIComponent(order.orderId) +
        "/items/" + encodeURIComponent(returnItem) + "/return", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({ reason: reason.trim() })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Return request failed.");
      onUpdate(data.order);
      setMessage(data.message);
      setReturnItem(""); setReason("");
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  return (
    <div className="order-actions">
      <button className="text-button" onClick={() => setInvoice(true)}>View invoice</button>
      <button className="text-button" onClick={() => setSupport(value => !value)}>{support ? "Close support" : "Get order help"}</button>
      {support && <SupportPanel token={token} orderId={order.orderId} />}
      {(order.items || []).map(item => {
        const product = products.find(p => p._id === (item.product?._id || item.product));
        return (
          <div className="order-item-actions" key={item._id}>
            <strong>{item.name}</strong>
            {product?.stock > 0 && <button className="text-button" onClick={() => onBuy(product)}>Buy again</button>}
            {item.returnRequest?.status ? <span>Return: {item.returnRequest.status}</span> :
              item.status === "delivered" && <button className="text-button" onClick={() => {
                setReturnItem(item._id); setReason(""); setMessage("");
              }}>Request return</button>}
          </div>
        );
      })}
      {returnItem && <form onSubmit={submitReturn}>
        <label>Return reason<textarea required minLength={5} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></label>
        <button className="add-button" disabled={busy}>Submit request</button>
        <button type="button" className="text-button" onClick={() => setReturnItem("")}>Cancel</button>
      </form>}
      {message && <p role="status">{message}</p>}
      {invoice && createPortal(
        <div className="invoice-overlay">
          <section className="invoice-sheet" role="dialog" aria-label="Order invoice">
            <h2>Chandan Marketplace</h2><h3>Order invoice</h3>
            <p>Order {order.orderId}</p>
            <p>{new Date(order.createdAt).toLocaleDateString("en-IN")}</p>
            <p>{order.shippingAddress?.fullName}</p>
            <table><thead><tr><th>Product</th><th>Qty</th><th>Amount</th></tr></thead>
              <tbody>{(order.items || []).map(item => <tr key={item._id}>
                <td>{item.name}</td><td>{item.quantity}</td><td>₹{Number(item.subtotal ?? item.price * item.quantity).toLocaleString("en-IN")}</td>
              </tr>)}</tbody></table>
            {order.discountAmount > 0 && <p>Coupon {order.couponCode} · Discount ₹{Number(order.discountAmount).toLocaleString("en-IN")}</p>}
            <p><strong>Total ₹{Number(order.totalAmount).toLocaleString("en-IN")}</strong></p>
            <p>Payment {order.paymentMethod} · {order.paymentStatus}</p>
            <div className="invoice-controls">
              <button className="add-button" onClick={() => window.print()}>Print / Save PDF</button>
              <button className="text-button" onClick={() => setInvoice(false)}>Close</button>
            </div>
          </section>
        </div>, document.body
      )}
    </div>
  );
}
