import { useState } from "react";

const groups = [
  ["Smartphones", "Laptops", "Mobile Accessories"],
  ["Mens Shirts", "Womens Dresses", "Mens Shoes", "Womens Bags"],
  ["Furniture", "Home Decoration", "Kitchen Accessories"],
];
const banners = [
  { title: "Explore electronics", subtitle: "Phones, laptops and accessories", categories: groups[0], color: "electronics" },
  { title: "Discover fashion", subtitle: "Clothing, shoes, bags and watches", categories: groups[1], color: "fashion" },
  { title: "Shop for your home", subtitle: "Furniture and kitchen essentials", categories: groups[2], color: "home" },
];
const categories = ["Smartphones", "Laptops", "Mobile Accessories", "Mens Shirts", "Womens Dresses", "Mens Shoes", "Womens Bags", "Mens Watches", "Furniture", "Kitchen Accessories", "Sports Accessories", "Beauty"];

export default function MarketplaceHome({ products, imageUrl, onCategory, onProduct }) {
  const [slide, setSlide] = useState(0);
  const banner = banners[slide];
  const findImage = category => products.find(p => p.category === category && p.images?.[0]);
  return (
    <div className="market-home">
      <nav className="shop-category-strip" aria-label="Shop by category">
        {categories.map(name => {
          const product = findImage(name);
          return <button className="shop-category" key={name} onClick={() => onCategory(name)}>
            <span className="shop-category-image">
              {product ? <img src={imageUrl(product.images[0])} alt="" loading="lazy" /> : <span>✳</span>}
            </span>
            <span>{name}</span>
          </button>;
        })}
      </nav>
      <section className={"home-banner " + banner.color} aria-label="Featured collections">
        <div className="home-banner-copy">
          <p className="eyebrow">CHANDAN MARKETPLACE</p>
          <h1>{banner.title}</h1>
          <p>{banner.subtitle}</p>
          <button className="shop-button" onClick={() => onCategory(banner.categories[0])}>Explore collection →</button>
        </div>
        <div className="home-banner-images">
          {banner.categories.slice(0, 3).map(name => {
            const product = findImage(name);
            return product && <button key={name} onClick={() => onProduct(product)} aria-label={"View " + product.name}>
              <img src={imageUrl(product.images[0])} alt="" />
            </button>;
          })}
        </div>
        <div className="banner-controls">
          {banners.map((entry, index) => <button key={entry.color} aria-label={entry.title}
            aria-pressed={index === slide} onClick={() => setSlide(index)} />)}
        </div>
      </section>
      {groups.map((group, index) => {
        const items = products.filter(p => group.includes(p.category)).slice(0, 8);
        if (!items.length) return null;
        return <section className="home-shelf" key={group[0]}>
          <div className="home-shelf-heading">
            <div><p className="eyebrow">SHOP COLLECTION</p><h2>{["Electronics", "Fashion", "Home essentials"][index]}</h2></div>
            <button className="text-button" onClick={() => onCategory(group[0])}>Explore {group[0]} →</button>
          </div>
          <div className="home-shelf-items">
            {items.map(product => <button key={product._id} className="home-shelf-card" onClick={() => onProduct(product)}>
              <span className="home-shelf-image">{product.images?.[0] && <img src={imageUrl(product.images[0])} alt="" loading="lazy" />}</span>
              <strong>{product.name}</strong>
              <span className="shelf-price">₹{Number(product.price).toLocaleString("en-IN")}</span>
              <small>{product.category}</small>
            </button>)}
          </div>
        </section>;
      })}
    </div>
  );
}
