import { useEffect, useState } from "react";
import { API } from "./api";

export default function DeliveryCoverage({ token }) {
  const [pins, setPins] = useState("");
  const [message, setMessage] = useState("");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch(API + "/api/admin/delivery-coverage", {
      headers: { Authorization: "Bearer " + token }, signal: controller.signal
    }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Coverage could not load.");
      if (!controller.signal.aborted) { setPins(data.pincodes.join("\n")); setReady(true); }
    }).catch(error => { if (error.name !== "AbortError") setMessage(error.message); });
    return () => controller.abort();
  }, [token]);
  async function save(event) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const pincodes = pins.split(/[\s,]+/).map(p => p.trim()).filter(Boolean);
      const response = await fetch(API + "/api/admin/delivery-coverage", {
        method: "PUT", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({ pincodes })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Coverage could not be saved.");
      setPins(data.pincodes.join("\n")); setMessage("Delivery coverage saved.");
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }
  return <section>
    <h3>Delivery coverage</h3>
    <p>Enter only PIN codes confirmed by your courier. Separate them with commas or new lines. An empty list blocks checkout.</p>
    <form onSubmit={save}>
      <label>Serviceable PIN codes
        <textarea rows={10} value={pins} onChange={event => setPins(event.target.value)} placeholder="Enter confirmed 6-digit PIN codes" />
      </label>
      <button className="add-button" disabled={!ready || busy}>Save coverage</button>
    </form>
    {message && <p role="status">{message}</p>}
  </section>;
}
