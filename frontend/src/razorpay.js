import { API } from "./api";

let scriptPromise;
function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  if (!scriptPromise) scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = resolve;
    script.onerror = () => { scriptPromise = null; script.remove(); reject(new Error("Razorpay checkout could not load.")); };
    document.body.appendChild(script);
  });
  return scriptPromise;
}
async function post(path, body, token) {
  const response = await fetch(API + "/api/payments/" + path, {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify(body)
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Payment request failed.");
  return data;
}
export async function payWithRazorpay(body, token) {
  await loadCheckout();
  const config = await post("create", body, token);
  return new Promise((resolve, reject) => {
    const checkout = new window.Razorpay({
      key: config.key, order_id: config.orderId, amount: config.amount, currency: config.currency,
      name: "Chandan Marketplace", description: "Test payment",
      handler: async result => {
        try {
          localStorage.setItem("marketplacePendingPayment", JSON.stringify(result));
          const data = await post("verify", result, token);
          localStorage.removeItem("marketplacePendingPayment");
          resolve(data.order);
        } catch (error) { reject(new Error("Payment verification pending. Check My Orders before retrying. " + error.message)); }
      },
      modal: { ondismiss: () => reject(new Error("Payment window closed. Check payment status before retrying.")) }
    });
    checkout.on("payment.failed", () => reject(new Error("Payment failed. Please try again.")));
    checkout.open();
  });
}
export async function recoverPayment(token) {
  const pending = localStorage.getItem("marketplacePendingPayment");
  if (!pending) throw new Error("No pending payment on this browser.");
  const data = await post("verify", JSON.parse(pending), token);
  localStorage.removeItem("marketplacePendingPayment");
  return data.order;
}
