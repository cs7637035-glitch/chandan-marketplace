
## Razorpay Test Mode
Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to backend/.env using Test Mode keys from your own Razorpay dashboard. The key ID must start with rzp_test_. Restart the backend after editing. Never put the secret in frontend files or share it in chat.

Checkout offers COD and Razorpay Test. Test payment verification checks the signature and captured status on the server. A verified payment can be recovered from the same browser using Recover pending payment. If the cart changes or stock runs out after capture, contact support for manual reconciliation.

This integration is test-only. Live payments, webhook reconciliation, refunds, bank offer eligibility and marketplace seller settlements require additional production configuration and testing.

## Email notifications
Set SMTP_HOST, SMTP_PORT, SMTP_FROM and, if required, SMTP_USER and SMTP_PASSWORD in backend/.env. Set SMTP_SECURE=true for implicit TLS (usually port 465). Restart the backend. Without SMTP settings notifications are disabled. Messages are queued and retried up to five times; inspect EmailNotification documents for failed deliveries. Use a verified sender address. Never commit or share SMTP credentials.
