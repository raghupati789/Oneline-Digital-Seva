const express = require('express');
const Razorpay = require('razorpay');
const crypto = require('crypto');
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.static(__dirname));

const keyId = process.env.RAZORPAY_KEY_ID || '';
const keySecret = process.env.RAZORPAY_KEY_SECRET || '';

const razorpay = (keyId && keySecret)
  ? new Razorpay({ key_id: keyId, key_secret: keySecret })
  : null;

app.get('/api/config', (req, res) => {
  res.json({
    keyId: keyId,
    razorpayConfigured: Boolean(razorpay)
  });
});

app.post('/api/create-order', async (req, res) => {
  try {
    if (!razorpay) {
      return res.status(503).json({
        error: 'Razorpay KYC/Keys pending. Please add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Render Environment.'
      });
    }

    const amount = Number(req.body.amount || 0);
    if (!amount || amount < 1) {
      return res.status(400).json({ error: 'Invalid amount' });
    }

    const order = await razorpay.orders.create({
      amount: Math.round(amount * 100),
      currency: 'INR',
      receipt: 'rcpt_' + Date.now()
    });

    res.json(order);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to create order' });
  }
});

app.post('/api/verify-payment', (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
  if (!keySecret || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.json({ verified: false });
  }

  const generated_signature = crypto
    .createHmac('sha256', keySecret)
    .update(razorpay_order_id + '|' + razorpay_payment_id)
    .digest('hex');

  res.json({ verified: generated_signature === razorpay_signature });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log('Server running on port ' + PORT);
});