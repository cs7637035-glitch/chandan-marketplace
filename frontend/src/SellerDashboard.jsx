import SellerEarnings from "./SellerEarnings";
import { useEffect, useState } from "react";

import { API } from "./api";
const emptyProduct = { name: "", description: "", category: "", price: "", stock: "", image: "", variantGroup: "", variantLabel: "" };

function ImageUploader({ disabled, onUpload }) {
  const [files, setFiles] = useState([]);
  const [inputKey, setInputKey] = useState(0);
  async function upload() {
    if (!files.length || disabled) return;
    const success = await onUpload(files);
    if (success) {
      setFiles([]);
      setInputKey((value) => value + 1);
    }
  }
  return (
    <div style={{ display: "grid", gap: 8, margin: "8px 0" }}>
      <label>Choose photos (JPG, PNG, WEBP)
        <input key={inputKey} type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={disabled}
          onChange={(event) => setFiles(Array.from(event.target.files || []))} />
      </label>
      <small>Up to 5 images, 5 MB each.</small>
      <button className="text-button" type="button" disabled={disabled || !files.length} onClick={upload}>Upload images</button>
    </div>
  );
}

export default function SellerDashboard({ onClose, onProductAdded }) {
  const [token, setToken] = useState("");
  const [seller, setSeller] = useState(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMode, setAuthMode] = useState("signin");
  const [sellerName, setSellerName] = useState("");
  const [dashboard, setDashboard] = useState(null);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [tab, setTab] = useState("overview");
  const [form, setForm] = useState({ ...emptyProduct });
  const [editingProduct, setEditingProduct] = useState("");
  const [editValues, setEditValues] = useState({ name: "", description: "", category: "", price: "", stock: "", images: "", variantGroup: "", variantLabel: "" });
  const [revision, setRevision] = useState(0);
  const [completedRequest, setCompletedRequest] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const requestKey = JSON.stringify([token, revision]);
  const loading = Boolean(token) && completedRequest !== requestKey;

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    const get = async (path) => {
      const response = await fetch(API + path, {
        headers: { Authorization: "Bearer " + token },
        signal: controller.signal,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Seller data load nahi hua.");
      return data;
    };
    Promise.all([
      get("/api/products/seller-dashboard"),
      get("/api/products/my-products"),
      get("/api/orders/seller-orders"),
    ]).then(([summary, productData, orderData]) => {
      setError("");
      setDashboard(summary.dashboard);
      setProducts(productData.products || []);
      setOrders(orderData.orders || []);
    }).catch((err) => {
      if (err.name !== "AbortError") setError(err.message);
    }).finally(() => {
      if (!controller.signal.aborted) setCompletedRequest(requestKey);
    });
    return () => controller.abort();
  }, [token, requestKey]);

  async function signUp(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(API + "/api/auth/register-seller", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: sellerName.trim(), email: email.trim(), password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Seller account create nahi hua.");
      setPassword("");
      setSellerName("");
      setAuthMode("signin");
      setMessage("Seller account created. Ab sign in karo.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function signIn(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(API + "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Seller login failed.");
      if (data.user?.role !== "seller") throw new Error("Seller account se sign in karo.");
      setSeller(data.user);
      setToken(data.token);
      setPassword("");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function mutate(path, method, body) {
    const response = await fetch(API + path, {
      method,
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "Update nahi hua.");
    return data;
  }

  async function uploadImages(files, target) {
    if (busy) return false;
    if (files.length > 5 || files.some((file) => file.size > 5 * 1024 * 1024 ||
        !["image/jpeg", "image/png", "image/webp"].includes(file.type))) {
      setError("Maximum 5 JPG, PNG ya WEBP images select karo, har image 5 MB tak.");
      return false;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const body = new FormData();
      files.forEach((file) => body.append("images", file));
      const response = await fetch(API + "/api/products/upload-images", {
        method: "POST", headers: { Authorization: "Bearer " + token }, body,
      });
      const content = await response.text();
      let data;
      try { data = JSON.parse(content); } catch { throw new Error("Upload failed. Backend aur image size check karo."); }
      if (!response.ok) throw new Error(data.message || "Image upload nahi hua.");
      const append = (previous) => [previous, ...(data.images || [])].filter(Boolean).join("\n");
      if (target === "edit") setEditValues((previous) => ({ ...previous, images: append(previous.images) }));
      else setForm((previous) => ({ ...previous, image: append(previous.image) }));
      setMessage("Images uploaded. Product save karna yaad rakho.");
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function addProduct(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const data = await mutate("/api/products", "POST", {
        name: form.name.trim(), description: form.description.trim(), category: form.category.trim(),
        price: Number(form.price), stock: Number(form.stock), variantGroup: form.variantGroup.trim(), variantLabel: form.variantLabel.trim(),
        images: form.image.split(/\r?\n/).map((image) => image.trim()).filter(Boolean),
      });
      setForm({ ...emptyProduct });
      setMessage(data.message);
      setTab("products");
      setRevision((value) => value + 1);
      onProductAdded();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function startProductEdit(product) {
    setEditingProduct(product._id);
    setEditValues({
      name: product.name || "", description: product.description || "", category: product.category || "",
      variantGroup: product.variantGroup || "", variantLabel: product.variantLabel || "",
      price: String(product.price), stock: String(product.stock), images: (product.images || []).join("\n"),
    });
    setError("");
    setMessage("");
  }

  async function saveProduct(event) {
    event.preventDefault();
    if (busy || !editingProduct) return;
    const price = Number(editValues.price);
    const stock = Number(editValues.stock);
    if (!editValues.name.trim() || !editValues.description.trim() || !editValues.category.trim() ||
        editValues.price === "" || editValues.stock === "" ||
        !Number.isFinite(price) || price < 0 || !Number.isInteger(stock) || stock < 0) {
      setError("Product details, valid price aur stock enter karo.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const data = await mutate("/api/products/" + encodeURIComponent(editingProduct), "PUT", {
        name: editValues.name.trim(), description: editValues.description.trim(), category: editValues.category.trim(),
        variantGroup: editValues.variantGroup.trim(), variantLabel: editValues.variantLabel.trim(),
        price, stock, images: editValues.images.split(/\r?\n/).map((image) => image.trim()).filter(Boolean),
      });
      setMessage(data.message || "Product updated successfully.");
      setEditingProduct("");
      setRevision((value) => value + 1);
      onProductAdded();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleProductVisibility(product) {
    const isActive = product.isActive === false;
    const question = isActive ? "Restore this product to the catalog?" : "Hide this product from the catalog?";
    if (busy || !window.confirm(question)) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await mutate("/api/products/" + encodeURIComponent(product._id), "PUT", { isActive });
      setMessage(isActive ? "Product restored successfully." : "Product hidden successfully.");
      setRevision((value) => value + 1);
      onProductAdded();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function updateStatus(orderId, productId, status) {
    if (busy || !window.confirm("Update order item to " + status + "?")) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const data = await mutate("/api/orders/seller-update/" + encodeURIComponent(orderId), "PUT", { productId, status });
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
      <section className={token ? "cart-box" : "login-box"} role="dialog" aria-modal="true" aria-labelledby="seller-title" onClick={(event) => event.stopPropagation()}>
        <button className="close-button" aria-label="Close seller dashboard" onClick={onClose}>×</button>
        <p className="eyebrow">SELLER ACCOUNT</p>
        <h2 id="seller-title">Seller Dashboard</h2>
        {error && <p className="message error" role="alert">{error}</p>}
        {message && <p className="message" role="status">{message}</p>}
        {!token ? (
          <>
            <form onSubmit={authMode === "signup" ? signUp : signIn}>
              {authMode === "signup" && <label>Seller name
                <input required maxLength={80} autoComplete="name" value={sellerName} onChange={(event) => setSellerName(event.target.value)} />
              </label>}
              <label>Seller email
                <input type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
              </label>
              <label>Password
                <input type="password" required minLength={authMode === "signup" ? 8 : undefined}
                  autoComplete={authMode === "signup" ? "new-password" : "current-password"}
                  value={password} onChange={(event) => setPassword(event.target.value)} />
              </label>
              <button className="add-button" disabled={busy} type="submit">
                {busy ? "Please wait…" : authMode === "signup" ? "Create seller account" : "Seller sign in"}
              </button>
            </form>
            <button className="text-button" style={{ marginTop: 12 }} disabled={busy} onClick={() => {
              setAuthMode(authMode === "signup" ? "signin" : "signup");
              setPassword(""); setError(""); setMessage("");
            }}>{authMode === "signup" ? "Back to seller sign in" : "New seller? Sign up"}</button>
            </>
        ) : (
          <>
            <p>Hi, {seller?.name}</p>
            <nav style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "12px 0" }}>
              {[["overview", "Overview"], ["products", "Products"], ["add", "Add product"], ["orders", "Orders"], ["earnings", "Earnings"]].map(([key, label]) => (
                <button key={key} className="text-button" aria-pressed={tab === key} onClick={() => { setTab(key); setError(""); setMessage(""); }}>{label}</button>
              ))}
            </nav>
            {loading && <p className="message">Loading seller data…</p>}
            {error && <button className="text-button" disabled={loading || busy} onClick={() => setRevision((value) => value + 1)}>Reload dashboard</button>}
            {tab === "earnings" && <SellerEarnings token={token} />}
            {!loading && tab === "overview" && dashboard && (
              <div>
                <p>Total products: {dashboard.totalProducts}</p>
                <p>Active products: {dashboard.activeProducts}</p>
                <p>Out of stock: {dashboard.outOfStock}</p>
                <p>Total stock: {dashboard.totalStock}</p>
                <p>Orders: {orders.length}</p>
              </div>
            )}
            {!loading && tab === "products" && (
              <div className="cart-items">
                {products.length === 0 && <p>No products yet.</p>}
                {products.map((product) => (
                  <div key={product._id} style={{ padding: "12px 0", borderBottom: "1px solid var(--line)" }}>
                    <strong>{product.name}</strong>
                    <p>₹{Number(product.price).toLocaleString("en-IN")} · Stock {product.stock}{product.adminBlocked ? " · Blocked by admin" : product.isActive === false ? " · Inactive" : ""}</p>
                    {editingProduct === product._id ? (
                      <form onSubmit={saveProduct} style={{ display: "grid", gap: 8 }}>
                          {[["name", "Product name"], ["description", "Description"], ["category", "Category"], ["variantGroup", "Variant group (optional)"], ["variantLabel", "Size / colour / storage (optional)"],
                            ["price", "Price (₹)"], ["stock", "Stock"], ["images", "Image URLs / paths (one per line)"]].map(([key, label]) => (
                            <label key={key} style={{ display: "grid", gap: 4 }}>
                              {label}
                              {key === "description" || key === "images" ? (
                                <textarea required={key === "description"} value={editValues[key]}
                                  onChange={(event) => setEditValues((previous) => ({ ...previous, [key]: event.target.value }))} />
                              ) : (
                                <input required={!["variantGroup", "variantLabel"].includes(key)} type={key === "price" || key === "stock" ? "number" : "text"}
                                  min={key === "price" || key === "stock" ? 0 : undefined}
                                  step={key === "price" ? "any" : key === "stock" ? 1 : undefined}
                                  value={editValues[key]}
                                  onChange={(event) => setEditValues((previous) => ({ ...previous, [key]: event.target.value }))} />
                              )}
                            </label>
                          ))}
                          <ImageUploader disabled={busy} onUpload={(files) => uploadImages(files, "edit")} />
                          <button className="add-button" type="submit" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
                          <button className="text-button" type="button" disabled={busy} onClick={() => setEditingProduct("")}>Cancel</button>
                        </form>
                    ) : (
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                          <button className="text-button" disabled={busy} onClick={() => startProductEdit(product)}>Edit product</button>
                          <button className="text-button" disabled={busy || Boolean(product.adminBlocked)} onClick={() => toggleProductVisibility(product)}>
                            {product.adminBlocked ? "Blocked by admin" : product.isActive === false ? "Restore product" : "Hide product"}
                          </button>
                        </div>
                    )}
                  </div>
                ))}
                </div>
              )}
            {tab === "add" && (
              <form onSubmit={addProduct} style={{ display: "grid", gap: 10 }}>
                {[["name", "Product name"], ["description", "Description"], ["category", "Category"], ["variantGroup", "Variant group (optional)"], ["variantLabel", "Size / colour / storage (optional)"],
                  ["price", "Price (₹)"], ["stock", "Stock"], ["image", "Image URLs / paths (one per line, optional)"]].map(([key, label]) => (
                  <label key={key} style={{ display: "grid", gap: 4 }}>
                    {label}
                    {key === "image" || key === "description" ? (
                      <textarea required={key === "description"} value={form[key]}
                        onChange={(event) => setForm((previous) => ({ ...previous, [key]: event.target.value }))} />
                    ) : (
                      <input required={!["variantGroup", "variantLabel"].includes(key)} type={key === "price" || key === "stock" ? "number" : "text"}
                        min={key === "price" || key === "stock" ? 0 : undefined}
                        step={key === "price" ? "any" : key === "stock" ? 1 : undefined}
                        value={form[key]}
                        onChange={(event) => setForm((previous) => ({ ...previous, [key]: event.target.value }))} />
                    )}
                  </label>
                ))}
                <ImageUploader disabled={busy} onUpload={(files) => uploadImages(files, "new")} />
                <button className="add-button" disabled={busy} type="submit">{busy ? "Saving…" : "Create product"}</button>
              </form>
            )}

            {!loading && tab === "orders" && (
              <div className="cart-items">
                {orders.length === 0 && <p>No seller orders yet.</p>}
                {orders.map((order) => (
                  <div key={order.orderId} style={{ padding: "12px 0", borderBottom: "1px solid var(--line)" }}>
                    <strong>{order.orderId}</strong>
                    <p>Customer: {order.customer?.name || "Customer"}</p>
                    {(order.items || []).map((item, index) => {
                      const productId = item.product?._id || item.product;
                      const next = { pending: "processing", processing: "shipped", shipped: "delivered" }[item.status];
                      return (
                        <div key={item._id || index}>
                          <p>{item.name} · Qty {item.quantity} · {item.status}</p>
                          {next && productId && <button className="text-button" disabled={busy} onClick={() => updateStatus(order.orderId, productId, next)}>Mark {next}</button>}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}
            <button className="text-button" style={{ marginTop: 16 }} disabled={busy} onClick={() => {
              setToken(""); setSeller(null); setPassword(""); setDashboard(null); setProducts([]); setOrders([]);
              setTab("overview"); setError(""); setMessage("");
            }}>Seller sign out</button>
          </>
        )}
      </section>
    </div>
  );
}