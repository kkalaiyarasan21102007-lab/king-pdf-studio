import { AMOUNT, db, guard, razorpay, user, validSignature } from './_lib.js'

export default guard(async (req, res) => {
  const me = await user(req)
  if (!me) return res.status(401).json({ error: 'LOGIN' })
  const { razorpay_order_id: order, razorpay_payment_id: payment, razorpay_signature: signature } = req.body || {}
  if (!/^order_\w+$/.test(order) || !/^pay_\w+$/.test(payment) || !validSignature(`${order}|${payment}`, signature, process.env.RAZORPAY_KEY_SECRET)) {
    return res.status(400).json({ error: 'SIGNATURE' })
  }
  const [row] = await db(`payment_history?razorpay_order_id=eq.${order}&user_id=eq.${me.id}&select=id`)
  if (!row) return res.status(404).json({ error: 'ORDER' })
  let info = await razorpay(`payments/${payment}`)
  if (info.order_id !== order || info.amount !== AMOUNT) return res.status(400).json({ error: 'MISMATCH' })
  if (info.status === 'authorized') info = await razorpay(`payments/${payment}/capture`, { amount: AMOUNT, currency: 'INR' })
  if (info.status !== 'captured') return res.status(402).json({ error: 'NOT_PAID' })
  const until = await db('rpc/activate_premium', { method: 'POST', body: { p_order: order, p_payment: payment } })
  res.status(200).json({ expiresAt: until })
})
