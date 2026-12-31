// Razorpay Dashboard → Webhooks: payment.captured, payment.failed
// (app மூடப்பட்டாலும் payment பதிவாக)
import { AMOUNT, configured, db, validSignature } from './_lib.js'


export async function POST(request) {
  if (!configured()) return Response.json({ error: 'NOT_CONFIGURED' }, { status: 503 })
  const raw = await request.text()
  if (!validSignature(raw, request.headers.get('x-razorpay-signature'), process.env.RAZORPAY_WEBHOOK_SECRET)) {
    return Response.json({ error: 'SIGNATURE' }, { status: 400 })
  }
  const event = JSON.parse(raw)
  const payment = event.payload?.payment?.entity
  if (!/^order_\w+$/.test(payment?.order_id)) return Response.json({ ok: true })
  if (event.event === 'payment.captured' && payment.amount === AMOUNT) {
    await db('rpc/activate_premium', { method: 'POST', body: { p_order: payment.order_id, p_payment: payment.id } })
  } else if (event.event === 'payment.failed') {
    await db(`payment_history?razorpay_order_id=eq.${payment.order_id}&status=eq.created`, { method: 'PATCH', body: { status: 'failed' } })
  }
  return Response.json({ ok: true })
}
