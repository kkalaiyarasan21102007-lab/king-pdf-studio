import { db, guard, user } from './_lib.js'

const PRODUCT = 'com.kingcreation.pdfstudio.premium'
const DAY = 86400000

export default guard(async (req, res) => {
  const me = await user(req)
  if (!me) return res.status(401).json({ error: 'LOGIN' })
  const { check, userId, receiptId } = req.body || {}
  // வாங்கும் முன் server தயாரா என்று app கேட்கும்
  if (check) return res.status(200).json({ ready: true })
  const safe = (v) => typeof v === 'string' && /^[\w\-=:.+]{5,300}$/.test(v)
  if (!safe(userId) || !safe(receiptId)) return res.status(400).json({ error: 'BAD_RECEIPT' })

  const rvs = await fetch(`https://appstore-sdk.amazon.com/version/1.0/verifyReceiptId/developer/${encodeURIComponent(process.env.AMAZON_SHARED_SECRET)}/user/${encodeURIComponent(userId)}/receiptId/${encodeURIComponent(receiptId)}`)
  if ([400, 410, 497].includes(rvs.status)) return res.status(402).json({ error: 'NOT_PAID' })
  if (!rvs.ok) return res.status(502).json({ error: 'AMAZON' })
  const info = await rvs.json()
  const ours = [info.productId, info.termSku].some((id) => String(id || '').startsWith(PRODUCT))
  if (info.productType !== 'SUBSCRIPTION' || !ours) return res.status(400).json({ error: 'MISMATCH' })

  const end = info.cancelDate || (info.renewalDate ? info.renewalDate + DAY : Date.now() + DAY)
  try {
    const expiresAt = await db('rpc/activate_amazon', { method: 'POST', body: { p_user: me.id, p_receipt: receiptId, p_expires: new Date(end).toISOString() } })
    res.status(200).json({ expiresAt, active: end > Date.now() })
  } catch (e) {
    if (e.message.includes('OTHER_ACCOUNT')) return res.status(409).json({ error: 'OTHER_ACCOUNT' })
    throw e
  }
}, ['SUPABASE_SERVICE_ROLE_KEY', 'AMAZON_SHARED_SECRET'])
