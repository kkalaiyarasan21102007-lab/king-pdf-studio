import { supabase } from './supabase.js'
import { isNative, WEB_URL } from './native.js'

export async function api(path, body) {
  const { data } = await supabase.auth.getSession()
  const res = await fetch(`${isNative ? WEB_URL : ''}/api/${path}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token}` }, body: JSON.stringify(body || {}),
  })
  const out = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(out.error || `HTTP ${res.status}`)
  return out
}

const checkoutScript = () => new Promise((ok, fail) => {
  if (window.Razorpay) return ok()
  const script = document.createElement('script')
  script.src = 'https://checkout.razorpay.com/v1/checkout.js'
  script.onload = ok
  script.onerror = () => { script.remove(); fail(new Error('OFFLINE')) }
  document.head.appendChild(script)
})

// Premium-ஐ server மட்டுமே செயல்படுத்தும்; browser-ல் "success" என்பதை நம்புவதில்லை
export async function subscribe() {
  const order = await api('create-order')
  await checkoutScript()
  const response = await new Promise((ok, fail) => {
    new window.Razorpay({
      key: order.keyId, order_id: order.orderId, amount: order.amount, currency: 'INR',
      name: 'King PDF Studio', description: 'King PDF Premium - 30 days', prefill: { email: order.email }, theme: { color: '#0f4c4a' },
      handler: ok, modal: { ondismiss: () => fail(new Error('CANCELLED')) },
    }).open()
  })
  return api('verify-payment', response)
}
