# LiveFame Payment Server (Razorpay Standard Checkout)

Backend for the LiveFame app. The app itself is a static page, so order
creation and signature verification run here — the Key Secret must never
be inside the app/frontend.

## Files
- `server.js` — Express server: `POST /api/create-order`, `POST /api/verify-payment`
- `package.json` — dependencies (express, cors, razorpay)
- `.env.example` — environment variables template (no real values)
- `frontend-checkout.html` — checkout.js snippet for the app page

## Deploy (free tier, ~5 minutes)
1. Create a free account on render.com (or railway.app).
2. New → Web Service → upload/connect this folder.
   - Build command: `npm install`
   - Start command: `npm start`
3. In Environment Variables add:
   - `RAZORPAY_KEY_ID` = your key id (test: rzp_test_..., live: rzp_live_...)
   - `RAZORPAY_KEY_SECRET` = your key secret (only here, never in code/chat)
4. Deploy. You get a URL like `https://livefame-server.onrender.com`.
5. Open that URL — it should show `{"ok":true,...}`.
6. Put that URL as `API_BASE` in the app's checkout code.

## Test (Test Mode)
- UPI test: use `success@razorpay` as UPI ID.
- Card test: 4111 1111 1111 1111, any future expiry, any CVV.
- No real money moves in test mode.

## Go live
After Razorpay approves the account (3–4 working days), generate Live
keys in the Razorpay dashboard and replace the two environment variables.
Nothing else changes.
