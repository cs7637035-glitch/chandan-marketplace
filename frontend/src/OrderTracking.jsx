const stages = [
  ["pending", "Order placed"],
  ["processing", "Packed / processing"],
  ["shipped", "Shipped"],
  ["delivered", "Delivered"],
];

export default function OrderTracking({ item, orderStatus }) {
  const status = item.status || (orderStatus === "partially_cancelled" ? "" : orderStatus);
  const current = stages.findIndex(([key]) => key === status);
  return (
    <section className="tracking-panel" aria-label={"Tracking for " + (item.name || "product")}>
      <strong>{item.name || "Product"} · Qty {item.quantity}</strong>
      <p className="tracking-status" role="status">
        {status === "cancelled" ? "Cancelled" : current >= 0 ? stages[current][1] : "Status unavailable"}
      </p>
      {current >= 0 && (
        <ol className="tracking-steps">
          {stages.map(([key, label], index) => (
            <li key={key} className={index <= current ? "tracking-complete" : ""}
              aria-current={index === current ? "step" : undefined}>
              <span className="tracking-dot" aria-hidden="true">{index <= current ? "✓" : ""}</span>
              <span>{label}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
