import SupportPanel from "./SupportPanel";
import AdminAnalytics from "./AdminAnalytics";
import DeliveryCoverage from "./DeliveryCoverage";
import { useEffect, useState } from "react";

import { API } from "./api";
const nextStatus = { pending: "processing", processing: "shipped", shipped: "delivered" };
async function readProductResponse(response) {
  const content = await response.text();
  try {
    return JSON.parse(content);
  } catch {
    throw new Error(response.status === 404
      ? "Admin Products API nahi mili. Backend restart karo."
      : "Backend ne JSON response nahi diya. Backend connection check karo.");
  }
}

export default function AdminDashboard({ onClose, onProductsChanged }) {
  const [token, setToken] = useState("");
  const [admin, setAdmin] = useState(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [orders, setOrders] = useState([]);
  const [tab, setTab] = useState("overview");
  const [overview, setOverview] = useState(null);
  const [completedOverviewRequest, setCompletedOverviewRequest] = useState(null);
  const [overviewError, setOverviewError] = useState("");
  const [overviewRevision, setOverviewRevision] = useState(0);
  const [users, setUsers] = useState([]);
  const [userPage, setUserPage] = useState(1);
  const [userPages, setUserPages] = useState(0);
  const [userTotal, setUserTotal] = useState(0);
  const [userSearch, setUserSearch] = useState("");
  const [userQuery, setUserQuery] = useState("");
  const [userRole, setUserRole] = useState("all");
  const [completedUsersRequest, setCompletedUsersRequest] = useState(null);
  const [usersError, setUsersError] = useState("");
  const [usersRevision, setUsersRevision] = useState(0);
  const [products, setProducts] = useState([]);
  const [productRevision, setProductRevision] = useState(0);
  const [completedProductsRequest, setCompletedProductsRequest] = useState(null);
  const [productError, setProductError] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [revision, setRevision] = useState(0);
  const [filter, setFilter] = useState("all");
  const [completedOrdersRequest, setCompletedOrdersRequest] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function changeTab(value) {
    if (value !== tab) {
      if (value === "orders") setRevision(n => n + 1);
      if (value === "products") setProductRevision(n => n + 1);
      if (value === "users") setUsersRevision(n => n + 1);
      if (value === "overview") setOverviewRevision(n => n + 1);
    }
    setTab(value);
    setMessage("");
    setError("");
  }

  const ordersKey = JSON.stringify([token, revision]);
  const productsKey = JSON.stringify([token, productRevision]);
  const usersKey = JSON.stringify([token, userPage, userRole, userQuery, usersRevision]);
  const overviewKey = JSON.stringify([token, overviewRevision]);
  const loading = Boolean(token && tab === "orders" && completedOrdersRequest !== ordersKey);
  const productsLoading = Boolean(token && tab === "products" && completedProductsRequest !== productsKey);
  const usersLoading = Boolean(token && tab === "users" && completedUsersRequest !== usersKey);
  const overviewLoading = Boolean(token && tab === "overview" && completedOverviewRequest !== overviewKey);

  useEffect(() => {
    if (!token || tab !== "orders") return;
    const controller = new AbortController();
    fetch(API + "/api/orders/admin/all", {
      headers: { Authorization: "Bearer " + token }, signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Orders load nahi hue.");
        return data;
      })
      .then((data) => { setError(""); setOrders(data.orders || []); })
      .catch((err) => { if (err.name !== "AbortError") setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setCompletedOrdersRequest(ordersKey); });
    return () => controller.abort();
  }, [token, revision, tab, ordersKey]);

  useEffect(() => {
    if (!token || tab !== "products") return;
    const controller = new AbortController();
    fetch(API + "/api/products/admin/all", {
      headers: { Authorization: "Bearer " + token }, signal: controller.signal,
    })
      .then(async (response) => {
        const data = await readProductResponse(response);
        if (!response.ok) throw new Error(data.message || "Products load nahi hue.");
        return data;
      })
      .then((data) => { setProductError(""); setProducts(data.products || []); })
      .catch((err) => { if (err.name !== "AbortError") setProductError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setCompletedProductsRequest(productsKey); });
    return () => controller.abort();
  }, [token, tab, productRevision, productsKey]);

  async function toggleProduct(product) {
    const adminBlocked = !product.adminBlocked;
    if (busy || !window.confirm(adminBlocked ? "Block this product?" : "Remove admin block?")) return;
    setBusy(true);
    setProductError("");
    setMessage("");
    try {
      const response = await fetch(API + "/api/products/admin/" + encodeURIComponent(product._id) + "/block", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({ adminBlocked }),
      });
      const data = await readProductResponse(response);
      if (!response.ok) throw new Error(data.message || "Product update nahi hua.");
      setProducts((previous) => previous.map((item) => item._id === product._id ? data.product : item));
      setMessage(data.message);
      onProductsChanged();
    } catch (err) {
      setProductError(err.message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!token || tab !== "users") return;
    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(userPage), role: userRole, search: userQuery });
    fetch(API + "/api/auth/admin/users?" + params.toString(), {
      headers: { Authorization: "Bearer " + token }, signal: controller.signal,
    })
      .then(async (response) => {
        const content = await response.text();
        let data;
        try { data = JSON.parse(content); } catch { throw new Error("Admin Users API nahi mili. Backend restart karo."); }
        if (!response.ok) throw new Error(data.message || "Users load nahi hue.");
        return data;
      })
      .then((data) => {
        setUsersError("");
        setUsers(data.users || []);
        setUserPages(data.totalPages || 0);
        setUserTotal(data.total || 0);
      })
      .catch((err) => { if (err.name !== "AbortError") setUsersError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setCompletedUsersRequest(usersKey); });
    return () => controller.abort();
  }, [token, tab, userPage, userRole, userQuery, usersRevision, usersKey]);

  useEffect(() => {
    if (!token || tab !== "overview") return;
    const controller = new AbortController();
    fetch(API + "/api/admin/overview", {
      headers: { Authorization: "Bearer " + token }, signal: controller.signal,
    })
      .then(async (response) => {
        const content = await response.text();
        let data;
        try { data = JSON.parse(content); } catch { throw new Error("Admin Overview API nahi mili. Backend restart karo."); }
        if (!response.ok) throw new Error(data.message || "Overview load nahi hua.");
        return data.overview;
      })
      .then((data) => { setOverviewError(""); setOverview(data); })
      .catch((err) => { if (err.name !== "AbortError") setOverviewError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setCompletedOverviewRequest(overviewKey); });
    return () => controller.abort();
  }, [token, tab, overviewRevision, overviewKey]);

  async function signIn(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(API + "/api/auth/login", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Admin login failed.");
      if (data.user?.role !== "admin") throw new Error("Admin account se sign in karo.");
      setAdmin(data.user);
      setToken(data.token);
      setPassword("");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function updateOrder(order, status) {
    if (busy || !window.confirm("Update all items in " + order.orderId + " to " + status + "?")) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(API + "/api/orders/admin/status/" + encodeURIComponent(order.orderId), {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({ status }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Order update nahi hua.");
      setMessage(data.message);
      setRevision((value) => value + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function decideReturn(order, item, status) {
    if (busy) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch(API + "/api/orders/" + encodeURIComponent(order.orderId) +
        "/items/" + encodeURIComponent(item._id) + "/return", {
        method: "PUT", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({ status })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Return decision failed.");
      setMessage(data.message); setRevision(value => value + 1);
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }
  const visible = filter === "all" ? orders : orders.filter((order) => order.status === filter);

  return (
    <div className="login-overlay" onClick={onClose}>
      <section className={token ? "cart-box" : "login-box"} role="dialog" aria-modal="true" aria-labelledby="admin-title" onClick={(event) => event.stopPropagation()}>
        <button className="close-button" aria-label="Close admin dashboard" onClick={onClose}>×</button>
        <p className="eyebrow">ADMIN ACCOUNT</p>
        <h2 id="admin-title">Admin Dashboard</h2>
        {error && <p className="message error" role="alert">{error}</p>}
        {message && <p className="message" role="status">{message}</p>}
        {!token ? (
          <form onSubmit={signIn}>
            <label>Admin email
              <input type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
            </label>
            <label>Password
              <input type="password" required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
            </label>
            <button className="add-button" type="submit" disabled={busy}>{busy ? "Signing in…" : "Admin sign in"}</button>
          </form>
        ) : (
          <>
            <p>Hi, {admin?.name}</p>
            <nav style={{ display: "flex", gap: 8, margin: "12px 0" }}>
              <button className="text-button" aria-pressed={tab === "overview"} onClick={() => changeTab("overview")}>Overview</button>
              <button className="text-button" aria-pressed={tab === "orders"} onClick={() => changeTab("orders")}>Orders</button>
              <button className="text-button" aria-pressed={tab === "products"} onClick={() => changeTab("products")}>Products</button>
              <button className="text-button" aria-pressed={tab === "support"} onClick={() => changeTab("support")}>Support</button>
              <button className="text-button" aria-pressed={tab === "analytics"} onClick={() => changeTab("analytics")}>Analytics</button>
              <button className="text-button" aria-pressed={tab === "delivery"} onClick={() => changeTab("delivery")}>Delivery</button>
              <button className="text-button" aria-pressed={tab === "users"} onClick={() => changeTab("users")}>Users</button>
            </nav>
            {tab === "support" && <SupportPanel token={token} admin />}
            {tab === "analytics" && <AdminAnalytics token={token} />}
            {tab === "delivery" && <DeliveryCoverage token={token} />}
            {tab === "overview" && (
              <section>
                <h3>Marketplace overview</h3>
                {overviewLoading && <p className="message">Loading overview…</p>}
                {overviewError && <p className="message error" role="alert">{overviewError}</p>}
                {overviewError && <button className="text-button" onClick={() => setOverviewRevision((value) => value + 1)}>Reload overview</button>}
                {!overviewLoading && !overviewError && overview && (
                  <>
                    <p>Users: <strong>{overview.users}</strong></p>
                    <p>Products: <strong>{overview.products}</strong></p>
                    <p>Visible products: <strong>{overview.visibleProducts}</strong></p>
                    <p>Admin-blocked products: <strong>{overview.blockedProducts}</strong></p>
                    <p>Orders: <strong>{overview.orders}</strong></p>
                    <h4>Orders by status</h4>
                    {["pending", "processing", "shipped", "delivered", "cancelled", "partially_cancelled"].map((status) => (
                      <p key={status}>{status.replace("_", " ")} · {overview.orderStatuses[status] || 0}</p>
                    ))}
                  </>
                )}
              </section>
            )}
            {tab === "orders" && (
              <>
            <p>Total orders: {orders.length}</p>
            <label>Filter status
              <select value={filter} onChange={(event) => setFilter(event.target.value)}>
                {["all", "pending", "processing", "shipped", "delivered", "cancelled", "partially_cancelled"].map((value) => (
                  <option key={value} value={value}>{value.replace("_", " ")}</option>
                ))}
              </select>
            </label>
            {loading && <p className="message">Loading orders…</p>}
            {error && <button className="text-button" disabled={loading || busy} onClick={() => setRevision((value) => value + 1)}>Reload orders</button>}
            {!loading && !error && visible.length === 0 && <p className="message">Koi matching order nahi hai.</p>}
            {!loading && visible.map((order) => {
              const activeItems = (order.items || []).filter((item) => item.status !== "cancelled");
              const canUpdate = nextStatus[order.status] && activeItems.length > 0 &&
                activeItems.length === (order.items || []).length &&
                activeItems.every((item) => item.status === order.status);
              return (
                <div key={order._id || order.orderId} style={{ padding: "14px 0", borderBottom: "1px solid var(--line)" }}>
                  <strong>{order.orderId}</strong>
                  <p>{order.user?.name || "Customer"} · {order.status}</p>
                  <p>₹{Number(order.totalAmount).toLocaleString("en-IN")}</p>
                  {(order.items || []).map((item, index) => (
                    <div key={item._id || index}>
                      <p>{item.name} · Qty {item.quantity} · {item.status}</p>
                      {item.returnRequest?.status && <p>Return: {item.returnRequest.status} · {item.returnRequest.reason}</p>}
                      {item.returnRequest?.status === "requested" && ["approved", "rejected"].map(status => (
                        <button key={status} className="text-button" disabled={busy} onClick={() => decideReturn(order, item, status)}>
                          {status === "approved" ? "Approve return" : "Reject return"}
                        </button>
                      ))}
                    </div>
                  ))}
                  {canUpdate && <button className="text-button" disabled={busy} onClick={() => updateOrder(order, nextStatus[order.status])}>Mark {nextStatus[order.status]}</button>}
                </div>
              );
            })}
              </>
            )}
            {tab === "products" && (
              <>
                <label>Search products
                  <input value={productSearch} onChange={(event) => setProductSearch(event.target.value)} />
                </label>
                {productsLoading && <p className="message">Loading products…</p>}
                {productError && <p className="message error" role="alert">{productError}</p>}
                {productError && <button className="text-button" disabled={busy || productsLoading} onClick={() => setProductRevision((value) => value + 1)}>Reload products</button>}
                {!productsLoading && products.filter((product) =>
                  [product.name, product.category, product.seller?.name].join(" ").toLowerCase().includes(productSearch.toLowerCase())
                ).map((product) => (
                  <div key={product._id} style={{ padding: "14px 0", borderBottom: "1px solid var(--line)" }}>
                    <strong>{product.name}</strong>
                    <p>Seller: {product.seller?.name || "Unknown"}</p>
                    <p>₹{Number(product.price).toLocaleString("en-IN")} · Stock {product.stock}</p>
                    <p>{product.adminBlocked ? "Blocked by admin" : product.isActive === false ? "Hidden by seller" : "Visible"}</p>
                    <button className="text-button" disabled={busy} onClick={() => toggleProduct(product)}>
                      {product.adminBlocked ? "Remove admin block" : "Block product"}
                    </button>
                  </div>
                ))}
              </>
            )}
            {tab === "users" && (
              <>
                <form onSubmit={(event) => { event.preventDefault(); setUserPage(1); setUserQuery(userSearch.trim()); }}>
                  <label>Search name or email
                    <input value={userSearch} onChange={(event) => setUserSearch(event.target.value)} />
                  </label>
                  <button className="text-button" type="submit">Search</button>
                </form>
                <label>Role
                  <select value={userRole} onChange={(event) => { setUserRole(event.target.value); setUserPage(1); }}>
                    {["all", "customer", "seller", "admin", "delivery"].map((role) => <option key={role} value={role}>{role}</option>)}
                  </select>
                </label>
                {usersLoading && <p className="message">Loading users…</p>}
                {usersError && <p className="message error" role="alert">{usersError}</p>}
                {usersError && <button className="text-button" onClick={() => setUsersRevision((value) => value + 1)}>Reload users</button>}
                {!usersLoading && !usersError && <p>Total users: {userTotal}</p>}
                {!usersLoading && !usersError && users.map((user) => (
                  <div key={user._id} style={{ padding: "12px 0", borderBottom: "1px solid var(--line)", overflowWrap: "anywhere" }}>
                    <strong>{user.name}</strong>
                    <p>{user.email} · {user.role}</p>
                  </div>
                ))}
                {!usersLoading && !usersError && userTotal === 0 && <p className="message">Koi matching user nahi hai.</p>}
                {userPages > 1 && (
                  <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                    <button className="text-button" disabled={userPage <= 1 || usersLoading} onClick={() => setUserPage(userPage - 1)}>Previous</button>
                    <span>{userPage} / {userPages}</span>
                    <button className="text-button" disabled={userPage >= userPages || usersLoading} onClick={() => setUserPage(userPage + 1)}>Next</button>
                  </div>
                )}
              </>
            )}
            <button className="text-button" style={{ marginTop: 16 }} disabled={busy} onClick={() => {
              setToken(""); setAdmin(null); setPassword(""); setOrders([]); setProducts([]); setError(""); setProductError(""); setMessage(""); setFilter("all"); setTab("overview"); setOverview(null); setOverviewError(""); setProductSearch(""); setUsers([]); setUserPage(1); setUserRole("all"); setUserSearch(""); setUserQuery(""); setUsersError("");
            }}>Admin sign out</button>
          </>
        )}
      </section>
    </div>
  );
}