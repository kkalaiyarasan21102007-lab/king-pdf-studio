import { useState } from 'react'
import { LuGift } from 'react-icons/lu'
import { supabase } from '../services/supabase.js'

// Code-ஐச் சரிபார்ப்பதும் Premium கொடுப்பதும் database-ல் (redeem_code). App-ல் எந்த code-உம் இல்லை.
export default function Redeem({ a, lang, onDone }) {
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState({ text: '', error: false })
  const [busy, setBusy] = useState(false)
  async function redeem(e) {
    e.preventDefault()
    setBusy(true); setMsg({ text: '', error: false })
    try {
      const { data, error } = await supabase.rpc('redeem_code', { p_code: code })
      if (error) throw error
      if (data.error) setMsg({ text: a.redeemErrors[data.error] || data.error, error: true })
      else {
        setCode('')
        const until = new Date(data.until).toLocaleString(lang === 'ta' ? 'ta-IN' : 'en-IN', { dateStyle: 'medium', timeStyle: 'short' })
        setMsg({ text: a.redeemed.replace('{d}', until), error: false })
        await onDone()
      }
    } catch (err) {
      setMsg({ text: `${a.redeemFail} (${err.message})`, error: true })
    }
    setBusy(false)
  }
  return (
    <form className="auth" onSubmit={redeem}>
      <h3 className="gold"><LuGift /> King Redeem</h3>
      <span>{a.redeemHint}</span>
      <input className="field" value={code} placeholder={a.redeemCode} aria-label={a.redeemCode} maxLength={40} autoCapitalize="characters" autoComplete="off" onChange={(e) => setCode(e.target.value)} />
      <button className="primary" disabled={busy || !code.trim()}>{a.redeem}</button>
      {msg.text && <p className={msg.error ? 'note error' : 'note'} role="status">{msg.text}</p>}
    </form>
  )
}
