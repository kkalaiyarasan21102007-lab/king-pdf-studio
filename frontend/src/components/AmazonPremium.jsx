import { useState } from 'react'
import { LuCrown } from 'react-icons/lu'
import { buy, restore } from '../services/amazon.js'

export default function AmazonPremium({ a, lang, until, onPaid }) {
  const [msg, setMsg] = useState({ text: '', error: false })
  const [busy, setBusy] = useState(false)
  const date = (d) => new Date(d).toLocaleDateString(lang === 'ta' ? 'ta-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
  async function run(action) {
    setBusy(true); setMsg({ text: '', error: false })
    try {
      const found = await action()
      await onPaid()
      setMsg({ text: found === false ? a.noPurchase : a.success, error: false })
    } catch (e) {
      const known = { NOT_CONFIGURED: a.notReady, FAILED: a.cancelled, OTHER_ACCOUNT: a.otherAccount }
      setMsg({ text: known[e.message] || `${a.verifyFail} (${e.message})`, error: true })
    }
    setBusy(false)
  }
  return (
    <div className="auth">
      <h3 className="gold"><LuCrown /> {a.premium}</h3>
      <span>{until ? a.until.replace('{d}', date(until)) : a.amazonInfo}</span>
      {!until && <button className="primary" disabled={busy} onClick={() => run(buy)}>{a.amazonBuy}</button>}
      <button className="link" disabled={busy} onClick={() => run(restore)}>{a.restore}</button>
      {msg.text && <p className={msg.error ? 'note error' : 'note'} role="status">{msg.text}</p>}
    </div>
  )
}
