import PaymentOptions from "./PaymentOptions";
import { useState } from "react";
import { API } from "./api";

export default function ProductDetails({
  product, products, onVariant, imageUrl, rating, saved, wishlistBusy, onClose, onCart, onWishlist, onReviews, notice,
}) {
  const images = Array.isArray(product.images) ? product.images.filter(Boolean) : [];
  const [imageIndex, setImageIndex] = useState(0);
  const [failedImage, setFailedImage] = useState("");
  const [pin, setPin] = useState("");
  const [delivery, setDelivery] = useState("");
  const [checking, setChecking] = useState(false);
  const sellerId = product.seller?._id || product.seller;
  const variants = product.variantGroup ? products.filter(p => p.variantGroup === product.variantGroup &&
    (p.seller?._id || p.seller) === sellerId) : [];
  const price = Number(product.price);
  const money = value => "₹" + Number(value).toLocaleString("en-IN", { maximumFractionDigits: 2 });

  async function checkDelivery(event) {
    event.preventDefault();
    if (!/^[1-9][0-9]{5}$/.test(pin)) { setDelivery("Enter a valid 6-digit PIN."); return; }
    setChecking(true); setDelivery("");
    try {
      const response = await fetch(API + "/api/shopping/pincode/" + pin);
      const data = await response.json();
      if (!response.ok) throw new Error("PIN check failed.");
      setDelivery(!data.configured ? "Delivery coverage is not configured." :
        data.available ? "Delivery available for this PIN." : "Delivery is unavailable for this PIN.");
    } catch { setDelivery("Could not check delivery. Try again."); }
    finally { setChecking(false); }
  }

  return (
    <div className="login-overlay" onClick={onClose}>
      <section className="product-detail-sheet" role="dialog" aria-modal="true" aria-labelledby="product-details-title" onClick={event => event.stopPropagation()}>
        <button className="close-button" aria-label="Close product details" onClick={onClose}>×</button>
        <div className="detail-gallery">
          {images[imageIndex] && failedImage !== images[imageIndex] ?
            <img className="detail-main-image" src={imageUrl(images[imageIndex])} alt={product.name}
              onError={() => setFailedImage(images[imageIndex])} /> : <p>Image unavailable</p>}
          <div className="detail-thumbnails">{images.map((image, index) =>
            <button key={image} aria-label={"View image " + (index + 1)} aria-pressed={index === imageIndex}
              onClick={() => setImageIndex(index)}><img src={imageUrl(image)} alt="" /></button>)}</div>
          <button className="add-button" disabled={product.stock < 1} onClick={onCart}>Add to cart</button>
          <button className="text-button" disabled={wishlistBusy} onClick={onWishlist}>{saved ? "Remove from wishlist" : "Add to wishlist"}</button>
        </div>
        <div className="detail-content">
          <p className="eyebrow">{product.category}</p>
          <h2 id="product-details-title">{product.name}</h2>
          <p>Sold by {product.seller?.name || "Marketplace seller"}</p>
          <button className="text-button" onClick={onReviews}>{rating?.totalReviews ?
            rating.averageRating + " ★ · " + rating.totalReviews + " reviews" : "View reviews"}</button>
          <p className="detail-price">{money(price)}</p>
          {price >= 499 && <p>With CHANDAN5 on this item · {money(price - Math.min(250, Math.round(price * 5) / 100))} (coupon applied at checkout)</p>}
          <p>{product.stock > 0 ? "In stock" : "Sold out"}</p>
          {variants.length > 1 && <label>Choose variant <select value={product._id} onChange={e => onVariant(variants.find(p => p._id === e.target.value))}>
            {variants.map(p => <option key={p._id} value={p._id}>{p.variantLabel || p.name} · {money(p.price)}</option>)}
          </select></label>}
          <section className="detail-section">
            <h3>Available offers</h3>
            {price >= 499 ? <p><strong>Coupon</strong> · CHANDAN5 — 5% off, up to ₹250. Minimum cart ₹499.</p> : <p>CHANDAN5 applies on carts of ₹499 or more.</p>}
            <p><strong>CHANDAN10</strong> · 10% off, up to ₹500. Minimum cart ₹999.</p>
            <small>Apply a coupon at checkout. One coupon per order.</small>
          </section>
          <PaymentOptions price={price} />
          <section className="detail-section">
            <h3>Delivery details</h3>
            <form className="detail-pin-form" onSubmit={checkDelivery}>
              <input value={pin} onChange={e => { setPin(e.target.value); setDelivery(""); }} placeholder="Enter PIN code" inputMode="numeric" maxLength={6} required />
              <button className="text-button" disabled={checking}>{checking ? "Checking…" : "Check"}</button>
            </form>
            {delivery && <p role="status">{delivery}</p>}
            <p>Cash on delivery available for serviceable PIN codes.</p>
          </section>
          <section className="detail-section">
            <h3>Shop with peace of mind</h3>
            <p>Review your order before confirming. Return requests can be submitted for delivered items and reviewed by the admin.</p>
          </section>
          <section className="detail-section"><h3>Product details</h3><p>{product.description || "No description available."}</p>
            <p>Category · {product.category}</p><p>Seller · {product.seller?.name || "Marketplace seller"}</p>
          </section>
          {notice && <p role="status">{notice}</p>}
        </div>
      </section>
    </div>
  );
}
