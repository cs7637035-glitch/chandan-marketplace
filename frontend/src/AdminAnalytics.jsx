import { useEffect, useState } from "react";
import { API } from "./api";

export default function AdminAnalytics({ token }) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const loading = !result && !error;
  useEffect(() => {
    const controller = new AbortController();
    fetch(API + "/api/admin/analytics", {
      headers: { Authorization: "Bearer " + token }, signal: controller.signal
    }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Analytics unavailable.");
      if (!controller.signal.aborted) { setResult(data.analytics); setError(""); }
    }).catch(err => { if (err.name !== "AbortError") setError(err.message); });
    return () => controller.abort();
  }, [token, revision]);
  const max = Math.max(1, ...(result?.daily || []).map(day => day.count));
  return <section className="analytics-panel">
    <div className="home-shelf-heading"><h3>Sales analytics</h3>
      <button className="text-button" onClick={() => setRevision(n => n + 1)}>Refresh</button></div>
    {loading && <p>Loading analytics…</p>}
    {error && <p role="alert">{error}</p>}
    {result && <>
      <p>Last 30 days · Based on order creation date</p>
      <div className="analytics-stats">
        <div><small>Delivered order value</small><strong>₹{result.deliveredOrderValue.toLocaleString("en-IN")}</strong></div>
        <div><small>Delivered orders</small><strong>{result.deliveredOrders}</strong></div>
        <div><small>Low-stock products</small><strong>{result.lowStockCount}</strong></div>
      </div>
      <h4>Orders by day</h4>
      {result.daily.length ? <div className="analytics-chart">{result.daily.map(day =>
        <div key={day.date} title={day.date + ": " + day.count + " orders"}>
          <span style={{ height: Math.max(4, day.count / max * 110) }} />
          <small>{day.date.slice(5)}</small><strong>{day.count}</strong>
        </div>)}</div> : <p>No orders in this period.</p>}
      <h4>Top delivered products</h4>
      {result.topProducts.length ? <ol>{result.topProducts.map(p => <li key={p._id}>{p.name} · {p.units} units</li>)}</ol> : <p>No delivered products yet.</p>}
      <h4>Inventory alerts · stock 5 or less</h4>
      {result.lowStockCount === 0 ? <p>No low-stock alerts.</p> :
        <ul>{result.lowStock.map(p => <li key={p._id}>{p.name} · Stock {p.stock}</li>)}</ul>}
      {result.lowStockCount > result.lowStock.length && <p>Showing first {result.lowStock.length} alerts.</p>}
    </>}
  </section>;
}
