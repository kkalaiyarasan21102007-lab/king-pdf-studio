import { AMOUNT, db, guard, keyId, razorpay, user } from './_lib.js'

export default guard(async (req, res) => {
  const me = await user(req)
  if (!me) return res.status(401).json({ error: 'LOGIN' })
  const order = await razorpay('orders', { amount: AMOUNT, currency: 'INR', notes: { user_id: me.id } })
  await db('payment_history', { method: 'POST', body: { user_id: me.id, razorpay_order_id: order.id, amount_paise: AMOUNT, status: 'created' } })
  res.status(200).json({ orderId: order.id, amount: AMOUNT, keyId: keyId(), email: me.email })
})
