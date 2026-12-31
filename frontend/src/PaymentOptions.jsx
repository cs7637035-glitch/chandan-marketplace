import { useState } from "react";

export default function PaymentOptions({ price }) {
  const [months, setMonths] = useState(3);
  const [rate, setRate] = useState(0);
  const monthlyRate = rate / 1200;
  const payment = monthlyRate ? price * monthlyRate / (1 - Math.pow(1 + monthlyRate, -months)) : price / months;
  const money = amount => "₹" + amount.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  return <section className="detail-section payment-options">
    <h3>Bank offers & payment options</h3>
    <details>
      <summary>Bank offers & apply for card</summary>
      <p>No bank partner is connected. Card applications and bank discounts are currently unavailable.</p>
    </details>
    <details>
      <summary>EMI calculator</summary>
      <label>Tenure
        <select value={months} onChange={e => setMonths(Number(e.target.value))}>
          {[3, 6, 9, 12, 24].map(n => <option key={n} value={n}>{n} months</option>)}
        </select>
      </label>
      <label>Annual interest (%) 
        <input type="number" min="0" max="100" value={rate} onChange={e => setRate(Math.min(100, Math.max(0, Number(e.target.value))))} />
      </label>
      <p>Estimated monthly payment · <strong>{money(payment)}</strong></p>
      <p>Estimated total · {money(payment * months)}</p>
      <small>Estimate only. EMI checkout and processing fees are not configured.</small>
    </details>
    <details>
      <summary>Pay Later</summary>
      <p>Pay Later is not available yet. Cash on delivery is available for serviceable PIN codes.</p>
    </details>
  </section>;
}
