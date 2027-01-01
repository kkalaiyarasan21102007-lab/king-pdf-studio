// Server code மட்டும். Secret keys இங்கே env-லிருந்து மட்டும் வரும்; browser-க்குப் போகாது.
import { createHmac, timingSafeEqual } from 'node:crypto'

export const AMOUNT = 500 // ₹5
const env = () => ({
  url: process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL,
  service: process.env.SUPABASE_SERVICE_ROLE_KEY,
  keyId: process.env.RAZORPAY_KEY_ID,
  secret: process.env.RAZORPAY_KEY_SECRET,
})
const RAZORPAY = ['SUPABASE_SERVICE_ROLE_KEY', 'RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET']
export const configured = (need = RAZORPAY) => Boolean(env().url) && need.every((name) => process.env[name])
export const keyId = () => env().keyId

export async function db(path, { method = 'GET', body, prefer } = {}) {
  const { url, service } = env()
  const headers = { apikey: service, 'Content-Type': 'application/json' }
  if (service.startsWith('eyJ')) headers.Authorization = `Bearer ${service}`
  if (prefer) headers.Prefer = prefer
  const res = await fetch(`${url}/rest/v1/${path}`, { method, headers, body: body && JSON.stringify(body) })
  const text = await res.text()
  if (!res.ok) throw new Error(`database ${res.status}: ${text}`)
  return text ? JSON.parse(text) : null
}

export async function user(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '')
  if (!token) return null
  const { url, service } = env()
  const res = await fetch(`${url}/auth/v1/user`, { headers: { apikey: service, Authorization: `Bearer ${token}` } })
  return res.ok ? res.json() : null
}

export async function razorpay(path, body) {
  const { keyId, secret } = env()
  const res = await fetch(`https://api.razorpay.com/v1/${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Basic ${Buffer.from(`${keyId}:${secret}`).toString('base64')}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error?.description || `razorpay ${res.status}`)
  return data
}

export function validSignature(text, signature, secret) {
  if (!secret || typeof signature !== 'string') return false
  const expected = createHmac('sha256', secret).update(text).digest('hex')
  return expected.length === signature.length && timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
}

export function guard(handler, need) {
  return async (req, res) => {
    // Android app (https://localhost) இந்த API-ஐ அழைக்க
    if (req.headers.origin === 'https://localhost') {
      res.setHeader('Access-Control-Allow-Origin', 'https://localhost')
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
      if (req.method === 'OPTIONS') return res.status(204).end()
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
    if (!configured(need)) return res.status(503).json({ error: 'NOT_CONFIGURED' })
    try { await handler(req, res) } catch (e) {
      console.error(e)
      res.status(500).json({ error: 'SERVER' })
    }
  }
}
