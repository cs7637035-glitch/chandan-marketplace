import { useEffect, useState } from "react";
import { API } from "./api";

export default function SupportPanel({ token, orderId, admin = false }) {
  const [tickets, setTickets] = useState([]);
  const [revision, setRevision] = useState(0);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [replyId, setReplyId] = useState("");
  const [reply, setReply] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const path = admin ? "/admin" : "/mine?orderId=" + encodeURIComponent(orderId || "");
    fetch(API + "/api/support" + path, {
      headers: { Authorization: "Bearer " + token }, signal: controller.signal
    }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Tickets could not load.");
      if (!controller.signal.aborted) setTickets(data.tickets || []);
    }).catch(err => { if (err.name !== "AbortError") setError(err.message); });
    return () => controller.abort();
  }, [token, orderId, admin, revision]);

  async function send(path, method, body) {
    if (busy) return false;
    setBusy(true); setError("");
    try {
      const response = await fetch(API + "/api/support" + path, {
        method, headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        ...(body ? { body: JSON.stringify(body) } : {})
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Support request failed.");
      setRevision(n => n + 1); return true;
    } catch (err) { setError(err.message); return false; }
    finally { setBusy(false); }
  }
  return <section className="support-panel">
    <h3>{admin ? "Support tickets" : "Order support"}</h3>
    <button className="text-button" onClick={() => setRevision(n => n + 1)}>Refresh tickets</button>
    {!admin && <form onSubmit={async event => {
      event.preventDefault();
      if (await send("", "POST", { orderId, subject, message })) { setSubject(""); setMessage(""); }
    }}>
      <label>Subject <input required minLength={3} maxLength={120} value={subject} onChange={e => setSubject(e.target.value)} /></label>
      <label>Describe the problem <textarea required minLength={5} maxLength={2000} value={message} onChange={e => setMessage(e.target.value)} /></label>
      <button className="add-button" disabled={busy}>Submit ticket</button>
    </form>}
    {error && <p role="alert">{error}</p>}
    {tickets.length === 0 && <p>No tickets yet.</p>}
    {tickets.map(ticket => <article className="support-ticket" key={ticket._id}>
      <strong>{ticket.subject}</strong><p>{ticket.orderId} · {ticket.status}</p>
      {admin && <p>{ticket.user?.name} · {ticket.user?.email}</p>}
      {ticket.messages.map((item, index) => <p key={item._id || index}><b>{item.author}</b> · {item.text}</p>)}
      {ticket.status !== "closed" && <>
        <button className="text-button" onClick={() => { setReplyId(ticket._id); setReply(""); }}>Reply</button>
        {admin && <button className="text-button" disabled={busy} onClick={() => send("/" + ticket._id + "/close", "PUT")}>Close ticket</button>}
        {replyId === ticket._id && <form onSubmit={async event => {
          event.preventDefault();
          if (await send("/" + ticket._id + "/reply", "POST", { message: reply })) { setReplyId(""); setReply(""); }
        }}>
          <textarea required maxLength={2000} value={reply} onChange={e => setReply(e.target.value)} />
          <button className="text-button" disabled={busy}>Send reply</button>
        </form>}
      </>}
    </article>)}
  </section>;
}
