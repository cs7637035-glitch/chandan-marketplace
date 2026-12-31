import { useEffect, useState } from "react";
import { API } from "./api";

export default function NotificationInbox({ token }) {
  const [items, setItems] = useState(null);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch(API + "/api/notifications", {
      headers: { Authorization: "Bearer " + token }, signal: controller.signal
    }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Notifications unavailable.");
      if (!controller.signal.aborted) { setItems(data.notifications); setUnread(data.unread); setError(""); }
    }).catch(err => { if (err.name !== "AbortError") setError(err.message); });
    return () => controller.abort();
  }, [token, revision]);
  async function mark(path) {
    try {
      const response = await fetch(API + "/api/notifications/" + path, {
        method: "PUT", headers: { Authorization: "Bearer " + token }
      });
      if (!response.ok) throw new Error("Could not mark as read.");
      setRevision(n => n + 1);
    } catch (err) { setError(err.message); }
  }
  return <section className="notification-inbox">
    <h2>Notifications · {unread} unread</h2>
    <button className="text-button" onClick={() => mark("read-all")}>Mark all as read</button>
    <button className="text-button" onClick={() => setRevision(n => n + 1)}>Refresh</button>
    {error && <p role="alert">{error}</p>}
    {!items && !error && <p>Loading notifications…</p>}
    {items?.length === 0 && <p>No notifications yet.</p>}
    {items?.map(item => <article className={"support-ticket " + (!item.readAt ? "unread-notification" : "")} key={item._id}>
      <strong>{item.title}</strong><p>{item.message}</p>
      <small>{new Date(item.createdAt).toLocaleString("en-IN")}</small>
      {!item.readAt && <button className="text-button" onClick={() => mark(item._id + "/read")}>Mark read</button>}
    </article>)}
  </section>;
}
