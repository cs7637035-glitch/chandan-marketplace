import { useEffect, useState } from "react";

import { API } from "./api";
const emptyAddress = {
  fullName: "", phone: "", houseNo: "", street: "",
  city: "", state: "", pinCode: "", country: "India",
};
const fields = [
  ["fullName", "Full name"],
  ["phone", "Phone (10 digits)"],
  ["houseNo", "House / flat number"],
  ["street", "Street / area"],
  ["city", "City"],
  ["state", "State"],
  ["pinCode", "PIN code (6 digits)"],
  ["country", "Country"],
];

export default function AddressBook({ token, onClose }) {
  const [addresses, setAddresses] = useState([]);
  const [form, setForm] = useState({ ...emptyAddress });
  const [editingId, setEditingId] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [completedRequest, setCompletedRequest] = useState(null);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const requestKey = JSON.stringify([token, revision]);
  const loading = completedRequest !== requestKey;

  useEffect(() => {
    const controller = new AbortController();
    fetch(API + "/api/addresses", {
      headers: { Authorization: "Bearer " + token },
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Addresses load nahi hue.");
        return data;
      })
      .then((data) => { setError(""); setAddresses(data.addresses || []); })
      .catch((err) => { if (err.name !== "AbortError") setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setCompletedRequest(requestKey); });
    return () => controller.abort();
  }, [token, requestKey]);

  function resetForm() {
    setForm({ ...emptyAddress });
    setEditingId("");
    setShowForm(false);
  }

  function editAddress(address) {
    setForm(Object.fromEntries(fields.map(([key]) => [key, address[key] || ""])));
    setEditingId(address._id);
    setShowForm(true);
    setError("");
    setMessage("");
  }

  async function request(path, method, body) {
    const response = await fetch(API + "/api/addresses" + path, {
      method,
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "Address update nahi hua.");
    return data;
  }

  async function saveAddress(event) {
    event.preventDefault();
    if (busy || loading) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const existing = addresses.find((address) => address._id === editingId);
      const body = Object.fromEntries(fields.map(([key]) => [key, form[key].trim()]));
      body.isDefault = editingId ? Boolean(existing?.isDefault) : !addresses.some((address) => address.isDefault);
      const data = await request(editingId ? "/" + editingId : "", editingId ? "PUT" : "POST", body);
      setMessage(data.message);
      resetForm();
      setRevision((value) => value + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function addressAction(address, action) {
    if (busy || loading) return;
    if (action === "delete" && !window.confirm("Delete this address?")) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const data = action === "delete"
        ? await request("/" + address._id, "DELETE")
        : await request("/" + address._id + "/default", "PUT");
      if (editingId === address._id) resetForm();
      setMessage(data.message);
      setRevision((value) => value + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-overlay" onClick={onClose}>
      <section className="cart-box" role="dialog" aria-modal="true" aria-labelledby="address-title" onClick={(event) => event.stopPropagation()}>
        <button className="close-button" aria-label="Close addresses" onClick={onClose}>×</button>
        <p className="eyebrow">YOUR ACCOUNT</p>
        <h2 id="address-title">My Addresses</h2>
        {loading && <p className="message">Loading addresses…</p>}
        {error && <p className="message error" role="alert">{error}</p>}
        {message && <p className="message" role="status">{message}</p>}
        {!loading && !error && addresses.length === 0 && !showForm && <p className="message">Abhi koi address save nahi hai.</p>}
        <div className="cart-items">
          {addresses.map((address) => (
            <div key={address._id} style={{ padding: "16px 0", borderBottom: "1px solid var(--line)" }}>
              <strong>{address.fullName}{address.isDefault ? " · Default" : ""}</strong>
              <p>{[address.houseNo, address.street, address.city, address.state, address.pinCode, address.country].filter(Boolean).join(", ")}</p>
              <p>{address.phone}</p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
                <button className="text-button" disabled={busy || loading} onClick={() => editAddress(address)}>Edit</button>
                {!address.isDefault && <button className="text-button" disabled={busy || loading} onClick={() => addressAction(address, "default")}>Set default</button>}
                <button className="text-button" disabled={busy || loading} onClick={() => addressAction(address, "delete")}>Delete</button>
              </div>
            </div>
          ))}
        </div>
        {showForm ? (
          <form onSubmit={saveAddress} style={{ display: "grid", gap: 10, marginTop: 16 }}>
            <h3>{editingId ? "Edit address" : "Add address"}</h3>
            {fields.map(([key, label]) => (
              <label key={key} style={{ display: "grid", gap: 4 }}>
                {label}
                <input
                  required
                  value={form[key]}
                  inputMode={key === "phone" || key === "pinCode" ? "numeric" : "text"}
                  pattern={key === "phone" ? "[0-9]{10}" : key === "pinCode" ? "[0-9]{6}" : undefined}
                  onChange={(event) => setForm((previous) => ({ ...previous, [key]: event.target.value }))}
                />
              </label>
            ))}
            <button className="add-button" disabled={busy || loading} type="submit">{busy ? "Saving…" : "Save address"}</button>
            <button className="text-button" type="button" disabled={busy} onClick={resetForm}>Cancel</button>
          </form>
        ) : (
          <button className="add-button" disabled={busy || loading} onClick={() => { resetForm(); setShowForm(true); setError(""); setMessage(""); }}>Add address</button>
        )}
        {error && !showForm && <button className="text-button" disabled={busy || loading} onClick={() => { setError(""); setRevision((value) => value + 1); }}>Reload addresses</button>}
      </section>
    </div>
  );
}