import { useEffect, useState } from "react";

import { API } from "./api";

export default function Profile({ token, onClose, onUpdate, onPasswordChanged }) {
  const [profile, setProfile] = useState(null);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(API + "/api/auth/profile", {
      headers: { Authorization: "Bearer " + token },
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Profile load nahi hua.");
        return data.user;
      })
      .then((user) => { setProfile(user); setName(user.name || ""); })
      .catch((err) => { if (err.name !== "AbortError") setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [token]);

  async function saveProfile(event) {
    event.preventDefault();
    if (saving || !name.trim()) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(API + "/api/auth/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({ name: name.trim() }),
      });
      const content = await response.text();
      let data;
      try {
        data = JSON.parse(content);
      } catch {
        throw new Error(response.status === 404
          ? "Profile update route nahi mila. Backend restart karo."
          : "Backend se unexpected response mila. Backend check karo.");
      }
      if (!response.ok) throw new Error(data.message || "Profile update nahi hua.");
      setProfile(data.user);
      setName(data.user.name);
      onUpdate(data.user);
      setMessage(data.message);
    } catch (err) {
      setError(err.message === "Failed to fetch" ? "Backend se connection nahi hua. Server check karo." : err.message);
    } finally {
      setSaving(false);
    }
  }

  async function changePassword(event) {
    event.preventDefault();
    if (changingPassword) return;
    setError("");
    setMessage("");
    if (newPassword.length < 8 || newPassword !== confirmPassword) {
      setError("Naya password 8 characters ya zyada rakho aur confirmation match karo.");
      return;
    }
    setChangingPassword(true);
    try {
      const response = await fetch(API + "/api/auth/password", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const content = await response.text();
      let data;
      try { data = JSON.parse(content); } catch { throw new Error("Password API nahi mili. Backend restart karo."); }
      if (!response.ok) throw new Error(data.message || "Password change nahi hua.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      onPasswordChanged();
    } catch (err) {
      setError(err instanceof TypeError ? "Connection lost. Dobara sign in karke password check karo." : err.message);
    } finally {
      setChangingPassword(false);
    }
  }

    return (
    <div className="login-overlay" onClick={onClose}>
      <section className="login-box cart-box" role="dialog" aria-modal="true" aria-labelledby="profile-title" onClick={(event) => event.stopPropagation()}>
        <button className="close-button" aria-label="Close profile" onClick={onClose}>×</button>
        <p className="eyebrow">YOUR ACCOUNT</p>
        <h2 id="profile-title">My Profile</h2>
        {loading && <p className="message">Loading profile…</p>}
        {error && <p className="message error" role="alert">{error}</p>}
        {message && <p className="message" role="status">{message}</p>}
        {profile && (
          <>
          <form onSubmit={saveProfile}>
            <label>Full name
              <input style={{ color: "#1d2922", background: "white" }} required maxLength={80} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} />
            </label>
            <label>Email
              <input style={{ color: "#1d2922", background: "#f4f5f2" }} type="email" readOnly value={profile.email} />
            </label>
            <button className="add-button" type="submit" disabled={saving || !name.trim() || name.trim() === profile.name}>{saving ? "Saving…" : "Save name"}</button>
          </form>
          <form onSubmit={changePassword} style={{ marginTop: 20 }}>
            <h3>Change password</h3>
            <label>Current password
              <input type="password" autoComplete="current-password" required value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)} />
            </label>
            <label>New password
              <input type="password" autoComplete="new-password" required minLength={8} value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)} />
            </label>
            <label>Confirm new password
              <input type="password" autoComplete="new-password" required minLength={8} value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)} />
            </label>
            <button className="add-button" type="submit" disabled={changingPassword}>{changingPassword ? "Changing…" : "Change password"}</button>
          </form>
          </>
        )}
      </section>
    </div>
  );
}