import { useEffect, useState } from "react";
import { API } from "./api";

export default function SellerEarnings({ token }) {
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch(API + "/api/orders/seller-earnings", {
      headers: { Authorization: "Bearer " + token }, signal: controller.signal
    }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Report unavailable.");
      if (!controller.signal.aborted) { setReport(data); setError(""); }
    }).catch(err => { if (err.name !== "AbortError") setError(err.message); });
    return () => controller.abort();
  }, [token, revision]);
  const money = value => "₹" + Number(value).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  return <section className="analytics-panel">
    <h3>Seller earnings</h3>
    <button className="text-button" onClick={() => setRevision(n => n + 1)}>Refresh report</button>
    {error && <p role="alert">{error}</p>}
    {!report && !error && <p>Loading report…</p>}
    {report && <>
      <div className="analytics-stats">
        <div><small>Delivered item sales</small><strong>{money(report.gross)}</strong></div>
        <div><small>Delivered orders</small><strong>{report.orderCount}</strong></div>
        <div><small>Units</small><strong>{report.units}</strong></div>
      </div>
      <p>{report.commissionRate === null ? "Commission rate not configured." : "Estimated commission rate: " + report.commissionRate + "%"}</p>
      <p>Sales are before order-level discounts, taxes and fees. Payouts are not tracked here.</p>
      {report.rows.length === 0 ? <p>No delivered items yet.</p> : report.rows.map(row => <article className="support-ticket" key={row.orderId}>
        <strong>{row.orderId}</strong>
        <p>{new Date(row.date).toLocaleDateString("en-IN")} · {row.units} units</p>
        <p>Gross {money(row.gross)} · {row.paymentMethod} · {row.paymentStatus}</p>
        {row.commission !== null && <p>Estimated commission {money(row.commission)} · Net before adjustments {money(row.estimatedNet)}</p>}
      </article>)}
    </>}
  </section>;
}
