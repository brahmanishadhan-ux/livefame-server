// LiveFame payment backend — Razorpay Standard Checkout
// Endpoints:
//   GET  /                health check
//   POST /api/create-order   { packId } or { amount } -> { order_id, amount, currency, key_id }
//   POST /api/verify-payment { razorpay_order_id, razorpay_payment_id, razorpay_signature }
// Secrets come ONLY from environment variables (hosting dashboard), never from code.
const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const path = require('path');
const Razorpay = require('razorpay');

const KEY_ID = process.env.RAZORPAY_KEY_ID;
const KEY_SECRET = process.env.RAZORPAY_KEY_SECRET;
const PORT = process.env.PORT || 3000;

if (!KEY_ID || !KEY_SECRET) {
  console.error('Missing RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET environment variables');
  process.exit(1);
}

const razorpay = new Razorpay({ key_id: KEY_ID, key_secret: KEY_SECRET });

// Coin packs: price in paise (₹1 = 100 paise). Server-side prices —
// the frontend can never change what a user actually pays.
const PACKS = {
  coins_20:   { coins: 20,   amount: 5000 },   // ₹50
  coins_65:   { coins: 65,   amount: 14000 },  // ₹140
  coins_130:  { coins: 130,  amount: 24000 },  // ₹240
  coins_199:  { coins: 199,  amount: 33000 },  // ₹330
  coins_330:  { coins: 330,  amount: 47000 },  // ₹470
  coins_400:  { coins: 400,  amount: 54000 },  // ₹540
  coins_525:  { coins: 525,  amount: 63000 },  // ₹630
  coins_660:  { coins: 660,  amount: 70000 },  // ₹700
  coins_1120: { coins: 1120, amount: 75000 },  // ₹750
  coins_1321: { coins: 1321, amount: 80000 },  // ₹800
  pro_week:   { coins: 0,    amount: 99900 },  // ₹999 Pro weekly
  pro_year:   { coins: 0,    amount: 690000 }, // ₹6,900 Pro yearly
};

const app = express();
app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ ok: true, app: 'LiveFame payment server', mode: KEY_ID.startsWith('rzp_test_') ? 'test' : 'live' });
});

// Serve the LiveFame web app at /
app.use(express.static(path.join(__dirname, 'public')));

// STEP 1: Create order
app.post('/api/create-order', async (req, res) => {
  try {
    const { packId, amount } = req.body || {};
    let finalAmount;
    let coins = 0;

    if (packId && PACKS[packId]) {
      finalAmount = PACKS[packId].amount;
      coins = PACKS[packId].coins;
    } else if (Number.isInteger(amount)) {
      finalAmount = amount; // paise
    } else {
      return res.status(400).json({ error: 'packId or amount (paise) required' });
    }

    if (finalAmount < 100) {
      return res.status(400).json({ error: 'Minimum amount is 100 paise (₹1)' });
    }

    const order = await razorpay.orders.create({
      amount: finalAmount,
      currency: 'INR',
      receipt: 'livefame_' + Date.now(),
      notes: { packId: packId || 'custom', coins: String(coins) },
    });

    res.json({
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      key_id: KEY_ID, // public key id only — secret never leaves the server
      coins,
    });
  } catch (err) {
    const status = err && err.statusCode === 401 ? 401 : 500;
    console.error('create-order error:', err && err.message);
    res.status(status).json({ error: 'Could not create order' });
  }
});

// STEP 3: Verify payment signature
app.post('/api/verify-payment', (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ verified: false, error: 'Missing payment fields' });
  }

  const expected = crypto
    .createHmac('sha256', KEY_SECRET)
    .update(razorpay_order_id + '|' + razorpay_payment_id)
    .digest('hex');

  const match =
    expected.length === razorpay_signature.length &&
    crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(razorpay_signature));

  if (!match) {
    return res.status(400).json({ verified: false, error: 'Signature mismatch' });
  }

  // Signature valid — payment is genuine. Credit coins here once user
  // accounts/database are added; for now the frontend credits on verified:true.
  res.json({ verified: true, order_id: razorpay_order_id, payment_id: razorpay_payment_id });
});

app.listen(PORT, () => console.log('LiveFame payment server running on port ' + PORT));
