import NotificationInbox from "./NotificationInbox";
import { payWithRazorpay, recoverPayment } from "./razorpay";
import CheckoutOffers from "./CheckoutOffers";
import SearchTools from "./SearchTools";
import MarketplaceHome from "./MarketplaceHome";
import OrderActions from "./OrderActions";
import { createPortal } from "react-dom";
import { useEffect, useMemo, useState } from "react";
import "./App.css";
import AddressBook from "./AddressBook";
import Profile from "./Profile";
import ProductDetails from "./ProductDetails";
import SellerDashboard from "./SellerDashboard";
import AdminDashboard from "./AdminDashboard";
import OrderTracking from "./OrderTracking";

import { API } from "./api";

function ProductReviews({ product, token, user, onClose, onSignIn, setRatings }) {
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState(null);
  const [completedRequest, setCompletedRequest] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const requestKey = JSON.stringify([product._id, page, revision]);
  const loading = completedRequest !== requestKey;

  useEffect(() => {
    const controller = new AbortController();
    fetch(API + "/api/reviews/product/" + product._id + "?page=" + page, { signal: controller.signal })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || "Reviews load nahi hue.");
        return result;
      })
      .then((result) => {
        setError("");
        setData(result);
        setRatings((previous) => ({ ...previous, [product._id]: result }));
      })
      .catch((err) => {
        if (err.name !== "AbortError") setError(err.message || "Reviews load nahi hue.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setCompletedRequest(requestKey);
      });
    return () => controller.abort();
  }, [product._id, page, requestKey, setRatings]);

  const ownReview = (data?.reviews || []).find((review) =>
    String(review.user?._id || review.user?.id || review.user) === String(user?.id || user?._id)
  );

  async function saveReview(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(API + "/api/reviews/" + product._id, {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({ rating, comment }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Review save nahi hua.");
      setMessage(result.message);
      setEditing(false);
      setComment("");
      setRating(5);
      setPage(1);
      setRevision((value) => value + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteReview() {
    if (saving || !window.confirm("Delete your review?")) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(API + "/api/reviews/" + product._id, {
        method: "DELETE",
        headers: { Authorization: "Bearer " + token },
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Review delete nahi hua.");
      setMessage(result.message);
      setEditing(false);
      setComment("");
      setRating(5);
      setPage(1);
      setRevision((value) => value + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="login-overlay" onClick={onClose}>
      <section className="cart-box" role="dialog" aria-modal="true" aria-labelledby="reviews-title" onClick={(event) => event.stopPropagation()}>
        <button className="close-button" aria-label="Close reviews" onClick={onClose}>×</button>
        <p className="eyebrow">CUSTOMER REVIEWS</p>
        <h2 id="reviews-title">{product.name}</h2>
        {loading && <p className="message">Loading reviews…</p>}
        {error && <p className="message error" role="alert">{error}</p>}
        {message && <p className="message" role="status">{message}</p>}
        {data && (
          <>
            <p>{data.totalReviews ? data.averageRating + " / 5 · " + data.totalReviews + " reviews" : "No reviews yet"}</p>
            <div className="cart-items">
              {(data.reviews || []).map((review) => (
                <div className="cart-item" key={review._id}>
                  <div>
                    <strong>{review.user?.name || "Customer"} · {review.rating}/5</strong>
                    <p>{review.comment}</p>
                  </div>
                </div>
              ))}
            </div>
            {data.totalPages > 1 && (
              <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 12 }}>
                <button className="text-button" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}>Previous</button>
                <span>{page} / {data.totalPages}</span>
                <button className="text-button" disabled={page >= data.totalPages || loading} onClick={() => setPage(page + 1)}>Next</button>
              </div>
            )}
          </>
        )}
        {!token ? (
          <button className="add-button" onClick={onSignIn}>Sign in to review</button>
        ) : (
          <>
            {ownReview && !editing && (
              <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                <button className="text-button" onClick={() => {
                  setRating(ownReview.rating);
                  setComment(ownReview.comment);
                  setEditing(true);
                  setError("");
                  setMessage("");
                }}>Edit my review</button>
                <button className="text-button" disabled={saving} onClick={deleteReview}>Delete my review</button>
              </div>
            )}
            {(!ownReview || editing) && (
              <form onSubmit={saveReview} style={{ display: "grid", gap: 8, marginTop: 16 }}>
                <h3>{editing ? "Edit review" : "Write a review"}</h3>
                <p>Review ke liye is product ka order delivered hona chahiye.</p>
                <label>Rating
                  <select value={rating} onChange={(event) => setRating(Number(event.target.value))}>
                    {[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} / 5</option>)}
                  </select>
                </label>
                <label>Comment
                  <textarea required minLength={3} maxLength={1000} value={comment} onChange={(event) => setComment(event.target.value)} />
                </label>
                <button className="add-button" disabled={saving} type="submit">{saving ? "Saving…" : editing ? "Update review" : "Submit review"}</button>
                {editing && <button className="text-button" type="button" onClick={() => { setEditing(false); setComment(""); setRating(5); }}>Cancel edit</button>}
              </form>
            )}
          </>
        )}
      </section>
    </div>
  );
}

function AccountPanel({ target, children }) {
  return target ? createPortal(children, target) : children;
}

function App() {
  const [products, setProducts] = useState([]);
  const [visibleLimit, setVisibleLimit] = useState(24);
  const [ratingUpdates, setRatings] = useState({});
  const ratings = Object.fromEntries(products.map(product => [product._id, ratingUpdates[product._id] || product.ratingSummary || { averageRating: 0, totalReviews: 0 }]));
  const [cartItems, setCartItems] = useState([]);
  const [cartCount, setCartCount] = useState(0);
  const [cartTotal, setCartTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [category, setCategory] = useState("All");
  const [sortBy, setSortBy] = useState("recommended");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [catalogRevision, setCatalogRevision] = useState(0);
  const [completedCatalogRequest, setCompletedCatalogRequest] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showLogin, setShowLogin] = useState(false);
  const [authMode, setAuthMode] = useState("signin");
  const [customerName, setCustomerName] = useState("");
  const [authError, setAuthError] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [showCart, setShowCart] = useState(false);
  const [reviewProduct, setReviewProduct] = useState(null);
  const [detailProduct, setDetailProduct] = useState(null);
  const [showWishlist, setShowWishlist] = useState(false);
  const [showAddresses, setShowAddresses] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [accountView, setAccountView] = useState(false);
  const [accountSection, setAccountSection] = useState("overview");
  const [accountTarget, setAccountTarget] = useState(null);
  const [showSellerDashboard, setShowSellerDashboard] = useState(false);
  const [showAdminDashboard, setShowAdminDashboard] = useState(false);
  const [wishlist, setWishlist] = useState([]);
  const [completedWishlistRequest, setCompletedWishlistRequest] = useState(null);
  const [wishlistError, setWishlistError] = useState("");
  const [wishlistBusy, setWishlistBusy] = useState(false);
  const [wishlistRevision, setWishlistRevision] = useState(0);
  const [orderConfirmation, setOrderConfirmation] = useState(null);
  const [checkingOut, setCheckingOut] = useState(false);
  const [showCheckoutReview, setShowCheckoutReview] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [checkoutAddresses, setCheckoutAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [cartUpdating, setCartUpdating] = useState(false);
  const [cartError, setCartError] = useState("");
  const [showOrders, setShowOrders] = useState(false);
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState("");
  const [cancellingOrder, setCancellingOrder] = useState("");
  const [ordersMessage, setOrdersMessage] = useState("");
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("all");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState(() => localStorage.getItem("marketplaceToken") || "");
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("marketplaceUser") || "null");
    } catch {
      return null;
    }
  });

   async function loadCart(authToken = token) {
    if (!authToken) return;

    const response = await fetch(`${API}/api/cart`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    const data = await response.json();

    if (!response.ok) throw new Error(data.message || "Cart load nahi hua.");

    setCartItems(data.items || []);
    setCartCount(data.totalItems || 0);
    setCartTotal(data.totalAmount || 0);
  }

  const catalogKey = catalogRevision;
  const loading = completedCatalogRequest !== catalogKey;
  const wishlistKey = JSON.stringify([token, wishlistRevision]);
  const wishlistLoading = Boolean(token) && completedWishlistRequest !== wishlistKey;

  useEffect(() => {
    const controller = new AbortController();
    fetch(API + "/api/products", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((data) => { setError(""); setProducts(data.products || []); })
      .catch((err) => {
        if (err.name !== "AbortError") setError("Products load nahi hue. Backend aur MongoDB check karo.");
      })
      .finally(() => { if (!controller.signal.aborted) setCompletedCatalogRequest(catalogKey); });
    return () => controller.abort();
  }, [catalogKey]);

    useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    fetch(API + "/api/cart", {
      headers: { Authorization: "Bearer " + token },
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Cart load nahi hua.");
        return response.json();
      })
      .then((data) => {
        setCartItems(data.items || []);
        setCartCount(data.totalItems || 0);
        setCartTotal(data.totalAmount || 0);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [token]);

  useEffect(() => {
    const controller = new AbortController();
    if (!token) return () => controller.abort();
    fetch(API + "/api/wishlist", {
      headers: { Authorization: "Bearer " + token },
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Wishlist load nahi hui.");
        return data;
      })
      .then((data) => { setWishlistError(""); setWishlist(data.products || []); })
      .catch((err) => { if (err.name !== "AbortError") setWishlistError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setCompletedWishlistRequest(wishlistKey); });
    return () => controller.abort();
  }, [token, wishlistKey]);

  async function toggleWishlist(product) {
    if (!token) {
      setShowLogin(true);
      setNotice("Wishlist ke liye pehle sign in karo.");
      return;
    }
    if (wishlistBusy || wishlistLoading || wishlistError) return;
    const saved = wishlist.some((item) => item._id === product._id);
    setWishlistBusy(true);
    setNotice("");
    try {
      const response = await fetch(API + (saved ? "/api/wishlist/remove/" + product._id : "/api/wishlist/add"), {
        method: saved ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        ...(saved ? {} : { body: JSON.stringify({ productId: product._id }) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Wishlist update nahi hui.");
      setWishlist((previous) => saved
        ? previous.filter((item) => item._id !== product._id)
        : [...previous.filter((item) => item._id !== product._id), product]);
      setNotice(data.message);
    } catch (err) {
      setNotice(err.message);
      setWishlistRevision((value) => value + 1);
    } finally {
      setWishlistBusy(false);
    }
  }

  const categories = useMemo(
    () => ["All", ...new Set(products.map((item) => item.category).filter(Boolean))],
    [products]
  );

  const visibleProducts = products.filter((product) => {
    const text = [product.name, product.description, product.category].join(" ").toLowerCase();
    return text.includes(search.trim().toLowerCase()) &&
      (category === "All" || product.category === category) && (!inStockOnly || product.stock > 0);
  }).sort((a, b) => {
    if (sortBy === "price-low") return a.price - b.price;
    if (sortBy === "price-high") return b.price - a.price;
    if (sortBy === "name") return a.name.localeCompare(b.name);
    if (sortBy === "rating") return (ratings[b._id]?.averageRating || 0) - (ratings[a._id]?.averageRating || 0);
    return 0;
  });

    const imageUrl = (path) => {
    if (!path) return "";
    if (path.startsWith("http")) return path;
    return `${API}/${path.replace(/^\/+/, "")}`;
  };

  async function signUp(event) {
    event.preventDefault();
    if (authBusy) return;
    setAuthError("");
    setAuthMessage("");
    if (!customerName.trim() || password.length < 8) {
      setAuthError("Name aur kam se kam 8 characters ka password do.");
      return;
    }
    setAuthBusy(true);
    try {
      const response = await fetch(API + "/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: customerName.trim(), email: email.trim(), password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Account create nahi hua.");
      setEmail(email.trim());
      setPassword("");
      setCustomerName("");
      setAuthMode("signin");
      setAuthMessage("Account ban gaya. Ab sign in karo.");
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthBusy(false);
    }
  }

  async function signIn(event) {
    event.preventDefault();
    if (authBusy) return;
    setAuthBusy(true);
    setAuthError("");
    setAuthMessage("");
    setNotice("");

    try {
      const response = await fetch(`${API}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json();

      if (!response.ok) throw new Error(data.message || "Login nahi hua.");
      if (data.user.role !== "customer") {
        throw new Error("Customer account se sign in karo.");
      }

      localStorage.setItem("marketplaceToken", data.token);
      localStorage.setItem("marketplaceUser", JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
      setPassword("");
      setShowLogin(false);
      setNotice(`Welcome, ${data.user.name}!`);
    } catch (err) {
      setAuthError(err.message);
    } finally { setAuthBusy(false); }
  }

  async function addToCart(product) {
    setNotice("");

    if (!token) {
      setShowLogin(true);
      setNotice("Cart mein add karne ke liye pehle sign in karo.");
      return;
    }

    try {
      const response = await fetch(`${API}/api/cart/add`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ productId: product._id, quantity: 1 }),
      });
      const data = await response.json();

      if (!response.ok) throw new Error(data.message || "Cart mein add nahi hua.");

      await loadCart(token);
      setShowCart(true);
      setNotice(`${product.name} cart mein add ho gaya.`);
    } catch (err) {
      setNotice(err.message);
    }
  }

  async function updateCartQuantity(productId, quantity) {
    if (cartUpdating || checkingOut || quantity < 1) return;
    setCartUpdating(true);
    setCartError("");
    try {
      const response = await fetch(API + "/api/cart/update/" + encodeURIComponent(productId), {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({ quantity }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Quantity update nahi hui.");
      await loadCart(token);
    } catch (err) {
      setCartError(err.message);
    } finally {
      setCartUpdating(false);
    }
  }

  async function removeFromCart(productId) {
    if (cartUpdating || checkingOut) return;
    setCartUpdating(true);
    setCartError("");
    try {
      const response = await fetch(API + "/api/cart/remove/" + encodeURIComponent(productId), {
        method: "DELETE",
        headers: { Authorization: "Bearer " + token },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Item remove nahi hua.");
      await loadCart(token);
    } catch (err) {
      setCartError(err.message);
    } finally {
      setCartUpdating(false);
    }
  }

  async function checkout() {
    if (checkingOut || cartUpdating || !cartItems.length || cartItems.some((item) => item.available === false)) return;
    setCheckingOut(true);
    setCartError("");
    setNotice("");
    try {
      const response = await fetch(API + "/api/addresses", {
        headers: { Authorization: "Bearer " + token },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Saved address load nahi hua.");
      const addresses = data.addresses || [];
      if (!addresses.length) throw new Error("Pehle delivery address save karo.");
      setCheckoutAddresses(addresses);
      setSelectedAddressId((addresses.find((address) => address.isDefault) || addresses[0])._id);
      setShowCart(false);
      setCouponCode("");
      setShowCheckoutReview(true);
    } catch (err) {
      setCartError(err.message);
    } finally {
      setCheckingOut(false);
    }
  }

  async function placeReviewedOrder(method = "COD") {
    if (checkingOut || cartUpdating) return;
    const address = checkoutAddresses.find((item) => item._id === selectedAddressId);
    if (!address) return;
    setCheckingOut(true);
    setCartError("");
    try {
      const orderBody = {
        paymentMethod: "COD", couponCode,
        shippingAddress: {
          fullName: address.fullName,
          phone: address.phone,
          address: address.houseNo + ", " + address.street,
          city: address.city,
          state: address.state,
          pincode: address.pinCode,
        },
      };
      if (method === "Razorpay") {
        const order = await payWithRazorpay(orderBody, token);
        setShowCheckoutReview(false); setOrderConfirmation(order); setCouponCode("");
        setCartItems([]); setCartCount(0); setCartTotal(0);
        loadCart(token).catch(() => {});
        return;
      }
      const response = await fetch(API + "/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify(orderBody),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Order place nahi hua.");
      setShowCheckoutReview(false);
      setOrderConfirmation(data.order);
      setCouponCode("");
      setCartItems([]);
      setCartCount(0);
      setCartTotal(0);
      setNotice("COD order place ho gaya: " + data.order.orderId);
      loadCart(token).catch(() => {});
    } catch (err) {
      setCartError(err instanceof TypeError ? "Connection lost. Dobara confirm karne se pehle My Orders mein check karo." : err.message);
    } finally {
      setCheckingOut(false);
    }
  }

  async function openOrders() {
    setOrdersMessage("");
    setShowOrders(true);
    setOrders([]);
    setOrdersError("");
    setOrdersLoading(true);
    try {
      const response = await fetch(`${API}/api/orders/my-orders`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Orders load nahi hue.");
      setOrders(data.orders || []);
    } catch (err) {
      setOrdersError(err.message || "Orders load nahi hue.");
    } finally {
      setOrdersLoading(false);
    }
  }

  async function cancelOrder(orderId) {
    if (cancellingOrder || !window.confirm(`Cancel order ${orderId}?`)) return;
    setCancellingOrder(orderId);
    setOrdersError("");
    setOrdersMessage("");
    try {
      const response = await fetch(`${API}/api/orders/cancel/${encodeURIComponent(orderId)}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Order cancel nahi hua.");
      setOrders((previous) => previous.map((order) => order.orderId === orderId ? data.order : order));
      setOrdersMessage(data.message || "Order cancelled successfully.");
    } catch (err) {
      setOrdersError(err.message || "Order cancel nahi hua.");
    } finally {
      setCancellingOrder("");
    }
  }

  useEffect(() => {
    const closeHeaderMenus = (event) => {
      document.querySelectorAll(".header-menu[open]").forEach((menu) => {
        if (event.type === "keydown" ? event.key === "Escape" : !menu.contains(event.target)) menu.open = false;
      });
    };
    document.addEventListener("pointerdown", closeHeaderMenus);
    document.addEventListener("keydown", closeHeaderMenus);
    return () => {
      document.removeEventListener("pointerdown", closeHeaderMenus);
      document.removeEventListener("keydown", closeHeaderMenus);
    };
  }, []);

    function menuAction(event, action) {
    const menu = event.currentTarget.closest("details");
    if (menu) menu.open = false;
    action();
  }

  const visibleOrders = orders.filter((order) => {
    const text = [order.orderId, ...(order.items || []).map((item) => item.name)].join(" ").toLowerCase();
    return text.includes(orderSearch.trim().toLowerCase()) &&
      (orderStatusFilter === "all" || order.status === orderStatusFilter);
  });

    function signOut() {
    localStorage.removeItem("marketplaceToken");
    localStorage.removeItem("marketplaceUser");
    setAccountView(false);
    setToken("");
    setUser(null);
    setCartItems([]);
    setCartCount(0);
    setCartTotal(0);
    setWishlist([]);
    setWishlistError("");
    setShowWishlist(false);
    setNotice("Sign out ho gaya.");
  }

  return (
    <main className="store">
      <header className="topbar">
        <a className="brand" href="/">Chandan<span>Marketplace</span></a>
        <div className="search-wrap" onBlur={event => {
          if (!event.currentTarget.contains(event.relatedTarget)) setSearchOpen(false);
        }} onKeyDown={event => { if (event.key === "Escape") setSearchOpen(false); }}>
          <label className="search">
            <span aria-hidden="true">⌕</span>
            <input value={search} aria-label="Search products" aria-expanded={searchOpen}
              placeholder="Search products, brands and categories"
              onFocus={() => setSearchOpen(true)} onClick={() => setSearchOpen(true)}
              onChange={event => {
                setSearch(event.target.value); setAccountView(false); setCategory("All");
                setVisibleLimit(24); setSearchOpen(true);
              }}
              onKeyDown={event => {
                if (event.key === "Enter") {
                  setSearchOpen(false); setAccountView(false);
                  document.getElementById("products")?.scrollIntoView({ behavior: "smooth" });
                }
              }} />
            <SearchTools products={products} imageUrl={imageUrl} onVoice={value => { setSearch(value); setCategory("All"); setAccountView(false); setSearchOpen(false); setVisibleLimit(24); }} onProduct={product => { setSearchOpen(false); setNotice(""); setDetailProduct(product); }} />
            {search && <button type="button" className="search-clear" onClick={() => {
              setSearch(""); setCategory("All"); setVisibleLimit(24); setSearchOpen(true);
            }}>Clear</button>}
          </label>
          {searchOpen && <div className="search-suggestions">
            <p>{search.trim() ? "Matching products" : "Popular categories"}</p>
            {search.trim() ? (
              visibleProducts.slice(0, 6).length ? visibleProducts.slice(0, 6).map(product => (
                <button key={product._id} onClick={() => {
                  setSearch(product.name); setCategory("All"); setAccountView(false); setSearchOpen(false);
                  document.getElementById("products")?.scrollIntoView({ behavior: "smooth" });
                }}>
                  {product.images?.[0] && <img src={imageUrl(product.images[0])} alt="" />}
                  <span>{product.name}<small>{product.category}</small></span>
                </button>
              )) : <span className="suggestion-empty">No matching products</span>
            ) : ["Smartphones", "Laptops", "Mobile Accessories", "Mens Shirts", "Furniture", "Kitchen Accessories"].map(name => (
              <button key={name} onClick={() => {
                setSearch(name); setCategory("All"); setAccountView(false); setSearchOpen(false); setVisibleLimit(24);
                document.getElementById("products")?.scrollIntoView({ behavior: "smooth" });
              }}><span aria-hidden="true">⌕</span> {name}</button>
            ))}
          </div>}
        </div>
        <div className="header-actions">
          <details className="header-menu">
            <summary>Dashboards</summary>
            <div className="menu-panel">
              <button onClick={(event) => menuAction(event, () => setShowSellerDashboard(true))}>Seller Dashboard</button>
              <button onClick={(event) => menuAction(event, () => setShowAdminDashboard(true))}>Admin Dashboard</button>
            </div>
          </details>
          {user ? (
            <button className="account-entry" onClick={() => {
              setAccountView(true); setAccountSection("overview"); setSearch("");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}>Account</button>
          ) : (
            <button className="text-button" onClick={() => setShowLogin(true)}>Sign in</button>
          )}
          <button className="cart-pill" onClick={() => {
            setCartError(""); setShowCart(true);
            loadCart(token).catch((err) => setCartError(err.message));
          }}>Cart · {cartCount}</button>
        </div>
      </header>

      {notice && <p className="notice">{notice}</p>}

      {accountView && token && (
        <div className="account-layout">
          <aside className="account-sidebar">
            <h2>My Account</h2>
            <p>{user?.name}</p>
            {[
              ["overview", "Overview"], ["profile", "My Profile"], ["orders", "My Orders"],
              ["addresses", "My Addresses"], ["wishlist", "Wishlist"], ["notifications", "Notifications"]
            ].map(([key, label]) => (
              <button key={key} aria-current={accountSection === key ? "page" : undefined} onClick={() => {
                setShowProfile(false); setShowOrders(false); setShowAddresses(false); setShowWishlist(false);
                setAccountSection(key);
                if (key === "profile") setShowProfile(true);
                if (key === "orders") openOrders();
                if (key === "addresses") setShowAddresses(true);
                if (key === "wishlist") { setNotice(""); setShowWishlist(true); }
              }}>{label}</button>
            ))}
            <button onClick={signOut}>Sign out</button>
            <button onClick={() => setAccountView(false)}>Continue shopping</button>
          </aside>
          <div className="account-content" ref={setAccountTarget}>
            {accountSection === "notifications" && <NotificationInbox token={token} />}
            {accountSection === "overview" && <><h2>Welcome, {user?.name}</h2><p>Manage your orders, addresses and wishlist from the menu.</p></>}
          </div>
        </div>
      )}
      {!accountView && ( <>
      {!search.trim() && (
        <MarketplaceHome products={products} imageUrl={imageUrl}
          onCategory={name => {
            setCategory(name); setVisibleLimit(24);
            document.getElementById("products")?.scrollIntoView({ behavior: "smooth" });
          }}
          onProduct={product => { setNotice(""); setDetailProduct(product); }} />
      )}
      <section className="catalog" id="products">
        <div className="catalog-heading">
          <div>
            <p className="eyebrow">{search.trim() ? "SEARCH RESULTS" : "THE COLLECTION"}</p>
            <h2>{search.trim() ? "Results for “" + search.trim() + "”" : "Shop products"}</h2>
          </div>
          <span className="product-count">{visibleProducts.length} products</span>
        </div>

        <nav className="categories" aria-label="Product categories">
          {categories.map((item) => (
            <button
              key={item}
              className={category === item ? "category active" : "category"}
              onClick={() => { setCategory(item); setVisibleLimit(24); }}
            >
              {item}
            </button>
          ))}
        </nav>
        <div className="catalog-filters">
          <label><input type="checkbox" checked={inStockOnly} onChange={(event) => { setInStockOnly(event.target.checked); setVisibleLimit(24); }} /> In stock only</label>
          <label>Sort by
            <select value={sortBy} onChange={(event) => { setSortBy(event.target.value); setVisibleLimit(24); }}>
              <option value="recommended">Recommended</option>
              <option value="price-low">Price low to high</option>
              <option value="price-high">Price high to low</option>
              <option value="rating">Highest rated</option>
              <option value="name">Name A–Z</option>
            </select>
          </label>
        </div>

        {loading && <p className="message">Loading products…</p>}
        {error && <div className="message error" role="alert"><p>{error}</p><button className="text-button" onClick={() => setCatalogRevision((value) => value + 1)}>Retry products</button></div>}
        {!loading && !error && visibleProducts.length === 0 && (
          <p className="message">No products found. Try another search.</p>
        )}

        <div className="product-grid">
          {visibleProducts.slice(0, visibleLimit).map((product) => (
            <article className="product-card" key={product._id}>
              <div className="product-image">
                {product.images?.[0] ? (
                  <img
                    src={imageUrl(product.images[0])}
                    alt={product.name}
                    onError={(event) => { event.currentTarget.style.display = "none"; }}
                  />
                ) : (
                  <span className="image-placeholder">✳</span>
                )}
                <span className="category-label">{product.category}</span>
              </div>
              <div className="product-info">
                <p className="seller-name">{product.seller?.name || "Marketplace seller"}</p>
                <h3>{product.name}</h3>
                <div className="product-rating">
  {ratings[product._id] ? (
    <>
      <span className="stars">
        {"★".repeat(Math.round(ratings[product._id].averageRating))}
        {"☆".repeat(5 - Math.round(ratings[product._id].averageRating))}
      </span>
      <small>
        {ratings[product._id].totalReviews > 0
          ? `${ratings[product._id].averageRating.toFixed(1)} · ${ratings[product._id].totalReviews} reviews`
          : "No reviews yet"}
      </small>
    </>
  ) : (
    <small>Loading rating…</small>
  )}
</div>
                
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button className="text-button" onClick={() => { setNotice(""); setDetailProduct(product); }}>View details</button>
                  <button className="text-button" onClick={() => setReviewProduct(product)}>Reviews</button>
                  <button className="text-button" disabled={wishlistBusy || wishlistLoading || Boolean(wishlistError)} onClick={() => toggleWishlist(product)}>
                    {wishlist.some((item) => item._id === product._id) ? "Remove from wishlist" : "Add to wishlist"}
                  </button>
                </div>
                <div className="product-bottom">
                  <strong>₹{Number(product.price).toLocaleString("en-IN")}</strong>
                  <span>{product.stock > 0 ? "In stock" : "Sold out"}</span>
                </div>
                <button
                  className="add-button"
                  disabled={product.stock < 1}
                  onClick={() => addToCart(product)}
                >
                  {product.stock > 0 ? "Add to cart" : "Sold out"}
                </button>
              </div>
            </article>
          ))}
        </div>
        {visibleProducts.length > 0 && (
          <div className="load-more">
            <p>Showing {Math.min(visibleLimit, visibleProducts.length)} of {visibleProducts.length} products</p>
            {visibleLimit < visibleProducts.length && (
              <button className="add-button" onClick={() => setVisibleLimit(limit => limit + 24)}>
                Show more products
              </button>
            )}
          </div>
        )}
      </section>

      </> )}
      {showAdminDashboard && (
        <AdminDashboard
          onClose={() => setShowAdminDashboard(false)}
          onProductsChanged={() => {
            fetch(API + "/api/products")
              .then((response) => {
                if (!response.ok) throw new Error("Catalog refresh nahi hua.");
                return response.json();
              })
              .then((data) => setProducts(data.products || []))
              .catch((err) => setNotice(err.message));
          }}
        />
      )}

      {showSellerDashboard && (
        <SellerDashboard
          onClose={() => setShowSellerDashboard(false)}
          onProductAdded={() => {
            fetch(API + "/api/products")
              .then((response) => {
                if (!response.ok) throw new Error("Catalog refresh nahi hua.");
                return response.json();
              })
              .then((data) => setProducts(data.products || []))
              .catch((err) => setNotice(err.message));
          }}
        />
      )}

      {detailProduct && (
        <ProductDetails
          key={detailProduct._id}
          product={detailProduct} products={products} onVariant={setDetailProduct}
          imageUrl={imageUrl}
          rating={ratings[detailProduct._id]}
          saved={wishlist.some((item) => item._id === detailProduct._id)}
          wishlistBusy={wishlistBusy || wishlistLoading || Boolean(wishlistError)}
          notice={notice}
          onClose={() => setDetailProduct(null)}
          onCart={() => { setDetailProduct(null); addToCart(detailProduct); }}
          onWishlist={() => {
            if (!token) setDetailProduct(null);
            toggleWishlist(detailProduct);
          }}
          onReviews={() => { setReviewProduct(detailProduct); setDetailProduct(null); }}
        />
      )}

      {reviewProduct && (
        <ProductReviews
          key={reviewProduct._id}
          product={reviewProduct}
          token={token}
          user={user}
          setRatings={setRatings}
          onClose={() => setReviewProduct(null)}
          onSignIn={() => { setReviewProduct(null); setShowLogin(true); }}
        />
      )}

      {showLogin && (
        <div className="login-overlay" onClick={() => { setShowLogin(false); setAuthMode("signin"); setAuthError(""); setAuthMessage(""); setPassword(""); }}>
          <section className="login-box" role="dialog" aria-modal="true" aria-labelledby="auth-title" onClick={(event) => event.stopPropagation()}>
            <button className="close-button" aria-label="Close" onClick={() => { setShowLogin(false); setAuthMode("signin"); setAuthError(""); setAuthMessage(""); setPassword(""); }}>×</button>
            <p className="eyebrow">YOUR ACCOUNT</p>
            <h2 id="auth-title">{authMode === "signup" ? "Customer sign up" : "Customer sign in"}</h2>
            {authError && <p className="message error" role="alert">{authError}</p>}
            {authMessage && <p className="message" role="status">{authMessage}</p>}
            <form onSubmit={authMode === "signup" ? signUp : signIn}>
              {authMode === "signup" && (
                <label>Full name
                  <input required autoComplete="name" value={customerName} onChange={(event) => setCustomerName(event.target.value)} />
                </label>
              )}
              <label>Email
                <input type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
              </label>
              <label>Password
                <input type="password" required minLength={authMode === "signup" ? 8 : undefined} autoComplete={authMode === "signup" ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} />
              </label>
              <button className="add-button" disabled={authBusy} type="submit">{authBusy ? "Please wait…" : authMode === "signup" ? "Create account" : "Sign in"}</button>
            </form>
            <button className="text-button" style={{ marginTop: 12 }} disabled={authBusy} onClick={() => {
              setAuthMode(authMode === "signup" ? "signin" : "signup");
              setAuthError("");
              setAuthMessage("");
              setPassword("");
            }}>{authMode === "signup" ? "Already have an account? Sign in" : "New customer? Sign up"}</button>
          </section>
        </div>
      )}
<AccountPanel target={accountView ? accountTarget : null}>
{showProfile && token && (
        <Profile
          token={token}
          onClose={() => setShowProfile(false)}
            onPasswordChanged={() => {
              setShowProfile(false);
              signOut();
              setNotice("Password changed. Naye password se sign in karo.");
            }}
          onUpdate={(updatedUser) => {
            setUser(updatedUser);
            localStorage.setItem("marketplaceUser", JSON.stringify(updatedUser));
          }}
        />
      )}

      {showAddresses && token && <AddressBook token={token} onClose={() => setShowAddresses(false)} />}

      {showWishlist && (
        <div className="login-overlay" onClick={() => setShowWishlist(false)}>
          <section className="cart-box" role="dialog" aria-modal="true" aria-labelledby="wishlist-title" onClick={(event) => event.stopPropagation()}>
            <button className="close-button" aria-label="Close wishlist" onClick={() => setShowWishlist(false)}>×</button>
            <p className="eyebrow">YOUR ACCOUNT</p>
            <h2 id="wishlist-title">Wishlist</h2>
            {wishlistLoading && <p className="message">Loading wishlist…</p>}
            {wishlistError && (
              <>
                <p className="message error">{wishlistError}</p>
                <button className="text-button" onClick={() => setWishlistRevision((value) => value + 1)}>Retry</button>
              </>
            )}
            {!wishlistLoading && !wishlistError && wishlist.length === 0 && <p className="message">Wishlist khaali hai.</p>}
            <div className="cart-items">
              {wishlist.map((product) => (
                <div className="cart-item" key={product._id}>
                  <div>
                    <strong>{product.name}</strong>
                    <p>₹{Number(product.price).toLocaleString("en-IN")}</p>
                  </div>
                  <button className="remove-button" disabled={wishlistBusy || wishlistLoading || Boolean(wishlistError)} onClick={() => toggleWishlist(product)}>Remove</button>
                </div>
              ))}
            </div>
            {notice && <p className="message" role="status">{notice}</p>}
          </section>
        </div>
      )}

      {showCheckoutReview && (
        <div className="login-overlay" onClick={() => { if (!checkingOut) { setShowCheckoutReview(false); setShowCart(true); } }}>
          <section className="cart-box" role="dialog" aria-modal="true" aria-labelledby="checkout-review-title" onClick={(event) => event.stopPropagation()}>
            <button className="close-button" aria-label="Back to cart" disabled={checkingOut}
              onClick={() => { setShowCheckoutReview(false); setShowCart(true); }}>×</button>
            <p className="eyebrow">YOUR ORDER</p>
            <h2 id="checkout-review-title">Review order</h2>
            {cartError && <p className="message error" role="alert">{cartError}</p>}
            <h3>Delivery address</h3>
            <div style={{ display: "grid", gap: 10 }}>
              {checkoutAddresses.map((address) => (
                <label key={address._id} style={{ display: "flex", gap: 8, alignItems: "start" }}>
                  <input type="radio" name="checkout-address" checked={selectedAddressId === address._id}
                    disabled={checkingOut} onChange={() => { setSelectedAddressId(address._id); setCouponCode(""); }} />
                  <span>
                    <strong>{address.fullName}{address.isDefault ? " · Default" : ""}</strong><br />
                    {[address.houseNo, address.street, address.city, address.state, address.pinCode].filter(Boolean).join(", ")}<br />
                    {address.phone}
                  </span>
                </label>
              ))}
            </div>
            <h3>Products</h3>
            {cartItems.map((item) => (
              <p key={item.product._id}>{item.product.name} · Qty {item.quantity}</p>
            ))}
            <p>Payment · Cash on delivery</p>
            <CheckoutOffers key={selectedAddressId} pin={checkoutAddresses.find(a => a._id === selectedAddressId)?.pinCode} token={token} total={cartTotal} onCoupon={setCouponCode} />
            <button className="add-button" disabled={checkingOut || !selectedAddressId} onClick={() => placeReviewedOrder("COD")}>
              {checkingOut ? "Placing order…" : "Confirm COD order"}
            </button>
            <button className="add-button" disabled={checkingOut || !selectedAddressId} onClick={() => placeReviewedOrder("Razorpay")}>
              Pay online · Razorpay Test
            </button>
            <button className="text-button" disabled={checkingOut} onClick={async () => {
              try {
                const order = await recoverPayment(token);
                setShowCheckoutReview(false); setOrderConfirmation(order); setCouponCode("");
                loadCart(token).catch(() => {});
              } catch (error) { setCartError(error.message); }
            }}>Recover pending payment</button>
            <button className="text-button" disabled={checkingOut} style={{ marginTop: 8 }}
              onClick={() => { setShowCheckoutReview(false); setShowCart(true); setCartError(""); }}>Back to cart</button>
          </section>
        </div>
      )}


</AccountPanel>
      {showCart && (
        <div className="login-overlay" onClick={() => setShowCart(false)}>
          <section className="cart-box" onClick={(event) => event.stopPropagation()}>
            <button className="close-button" onClick={() => setShowCart(false)}>×</button>
            <p className="eyebrow">YOUR ORDER</p>
            <h2>Shopping cart</h2>
            {cartError && <p className="message error" role="alert">{cartError}</p>}
            {token && <button className="text-button" onClick={() => { setShowCart(false); setShowAddresses(true); }}>Manage delivery addresses</button>}

            {cartItems.length === 0 ? (
              <p className="message">Cart khaali hai.</p>
            ) : (
              <>
                <div className="cart-items">
                  {cartItems.map((item) => (
                      <div className="cart-item" key={item.product._id}>
                        <div>
                          <strong>{item.product.name}</strong>
                          <p>₹{Number(item.product.price).toLocaleString("en-IN")} each</p>
                          {item.available === false && <p className="message error">Unavailable or insufficient stock. Remove or reduce quantity.</p>}
                          <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8 }}>
                            <button className="text-button" aria-label={"Decrease quantity of " + item.product.name}
                              disabled={cartUpdating || checkingOut || item.quantity <= 1}
                              onClick={() => updateCartQuantity(item.product._id, item.quantity - 1)}>−</button>
                            <span>Qty {item.quantity}</span>
                            <button className="text-button" aria-label={"Increase quantity of " + item.product.name}
                              disabled={cartUpdating || checkingOut || item.quantity >= item.product.stock}
                              onClick={() => updateCartQuantity(item.product._id, item.quantity + 1)}>+</button>
                          </div>
                        </div>
                        <button className="remove-button" disabled={cartUpdating || checkingOut}
                          onClick={() => removeFromCart(item.product._id)}>Remove</button>
                      </div>
                    ))}
                  </div>
                  <div className="cart-total">
                  <span>Total</span>
                  <strong>₹{Number(cartTotal).toLocaleString("en-IN")}</strong>
                </div>
                <button className="add-button" onClick={checkout} disabled={checkingOut || cartUpdating || cartItems.some((item) => item.available === false)}>
                  {checkingOut ? "Loading checkout…" : "Review order"}
                </button>
              </>
            )}
          </section>
        </div>
      )}

      <AccountPanel target={accountView ? accountTarget : null}>
{showOrders && (
        <div className="login-overlay" onClick={() => setShowOrders(false)}>
          <section className="cart-box" role="dialog" aria-modal="true" aria-labelledby="orders-title" onClick={(event) => event.stopPropagation()}>
            <button className="close-button" aria-label="Close orders" onClick={() => setShowOrders(false)}>×</button>
            <p className="eyebrow">YOUR ACCOUNT</p>
            <h2 id="orders-title">My Orders</h2>
              <div className="order-filters">
                <label>Search orders
                  <input value={orderSearch} placeholder="Order ID or product" onChange={(event) => setOrderSearch(event.target.value)} />
                </label>
                <label>Status
                  <select value={orderStatusFilter} onChange={(event) => setOrderStatusFilter(event.target.value)}>
                    {["all", "pending", "processing", "shipped", "delivered", "cancelled", "partially_cancelled"].map((status) => (
                      <option key={status} value={status}>{status.replace("_", " ")}</option>
                    ))}
                  </select>
                </label>
                <button className="text-button" disabled={ordersLoading || Boolean(cancellingOrder)} onClick={openOrders}>Refresh orders</button>
              </div>
            {ordersMessage && <p className="message" role="status">{ordersMessage}</p>}
            {ordersLoading && <p className="message">Loading orders…</p>}
            {ordersError && <p className="message error">{ordersError}</p>}
            {!ordersLoading && !ordersError && orders.length === 0 && <p className="message">Abhi koi order nahi hai.</p>}
            {!ordersLoading && !ordersError && orders.length > 0 && visibleOrders.length === 0 && <p className="message">No matching orders.</p>}
              <div className="cart-items">
              {visibleOrders.map((order) => (
                <details className="order-card" key={order._id || order.orderId}>
                  <summary className="order-card-summary">
                    <div className="order-card-heading">
                      <strong>Order {order.orderId}</strong>
                      <span className={"order-badge " + order.status}>{order.status.replace("_", " ")}</span>
                    </div>
                    <div className="order-card-products">
                      {(order.items || []).map((item, index) => {
                        const product = products.find(p => p._id === (item.product?._id || item.product));
                        return (
                          <div className="order-card-product" key={item._id || index}>
                            {product?.images?.[0] ? <img src={imageUrl(product.images[0])} alt="" /> : <span className="order-image-placeholder">✳</span>}
                            <div><strong>{item.name}</strong><p>Qty {item.quantity} · ₹{Number(item.price).toLocaleString("en-IN")}</p></div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="order-card-footer">
                      <span>{order.createdAt ? new Date(order.createdAt).toLocaleDateString("en-IN") : ""} · ₹{Number(order.totalAmount).toLocaleString("en-IN")}</span>
                      <span>View tracking →</span>
                    </div>
                  </summary>
                  <div style={{ marginTop: "1rem" }}>
                    <h3>Order tracking</h3>
                      {(order.items || []).map((item, index) => (
                        <OrderTracking key={item._id || index} item={item} orderStatus={order.status} />
                      ))}
                      <h3>Payment</h3>
                    <p>{order.paymentMethod || "COD"} · {order.paymentStatus || "pending"}</p>
                    {order.shippingAddress && (
                      <>
                        <h3>Delivery address</h3>
                        <p>{order.shippingAddress.fullName}</p>
                        <p>{[order.shippingAddress.address, order.shippingAddress.city, order.shippingAddress.state, order.shippingAddress.pincode].filter(Boolean).join(", ")}</p>
                      </>
                    )}
                  </div>
                  {["pending", "processing"].includes(order.status) && (
                      <button
                        className="remove-button"
                        disabled={Boolean(cancellingOrder)}
                        onClick={() => cancelOrder(order.orderId)}
                      >
                        {cancellingOrder === order.orderId ? "Cancelling…" : "Cancel order"}
                      </button>
                    )}
                  <OrderActions order={order} products={products} token={token} onBuy={addToCart}
                    onUpdate={updated => setOrders(previous => previous.map(entry => entry.orderId === updated.orderId ? updated : entry))} />
                  </details>
              ))}
            </div>
          </section>
        </div>
      )}


</AccountPanel>
      {orderConfirmation && (
        <div className="login-overlay">
          <section className="login-box" role="dialog" aria-modal="true" aria-labelledby="order-confirmation-title">
            <p className="eyebrow">YOUR ORDER</p>
            <h2 id="order-confirmation-title">Order placed successfully</h2>
            <p>Order ID: <strong>{orderConfirmation.orderId}</strong></p>
            <p>COD total: ₹{Number(orderConfirmation.totalAmount).toLocaleString("en-IN")}</p>
            <button className="add-button" onClick={() => setOrderConfirmation(null)}>Done</button>
          </section>
        </div>
      )}
      <footer>© Chandan Marketplace</footer>
    </main>
  );
}

export default App;