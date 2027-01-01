import { useEffect, useState } from 'react'
import { LuCrown } from 'react-icons/lu'
import { supabase } from '../services/supabase.js'
import { subscribe } from '../services/pay.js'

// Server-ல் Razorpay keys இல்லாதபோது மட்டும் இந்த link காட்டப்படும்
const PAY_LINK = 'https://razorpay.me/@Kingcreation'

export default function Premium({ a, lang, email, until, onPaid }) {
  const [grant, setGrant] = useState({ email: '', payment: '' })
  const [history, setHistory] = useState([])
  const [stats, setStats] = useState(null)
  const [msg, setMsg] = useState({ text: '', error: false })
  const [busy, setBusy] = useState(false)
  const [manual, setManual] = useState(false)
  const date = (d) => new Date(d).toLocaleDateString(lang === 'ta' ? 'ta-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

  const load = () => supabase.from('payment_history').select('id,amount_paise,status,created_at').order('created_at', { ascending: false }).limit(10)
    .then(({ data, error }) => { if (error) setMsg({ text: error.message, error: true }); else setHistory(data) })
  useEffect(() => {
    load()
    // Admin இல்லாதவர்களுக்கு server error தரும்; அப்போது panel தெரியாது
    supabase.rpc('admin_stats').then(({ data }) => setStats(data))
  }, [])

  async function pay() {
    setBusy(true); setMsg({ text: '', error: false })
    try {
      await subscribe()
      await onPaid()
      setMsg({ text: a.success, error: false })
    } catch (e) {
      const missing = e.message === 'NOT_CONFIGURED' || e.message === 'HTTP 404'
      if (missing) setManual(true)
      const text = e.message === 'CANCELLED' ? a.cancelled : missing ? a.notReady : `${a.verifyFail} (${e.message})`
      setMsg({ text, error: true })
    }
    await load()
    setBusy(false)
  }

  async function check() {
    setBusy(true)
    try { await onPaid(); setMsg({ text: a.checked, error: false }) } catch (e) { setMsg({ text: e.message, error: true }) }
    await load()
    setBusy(false)
  }
  async function activate() {
    setBusy(true)
    const { data, error } = await supabase.rpc('admin_activate', { p_email: grant.email, p_payment: grant.payment.trim() })
    if (error) setMsg({ text: a.actErrors[error.message] || error.message, error: true })
    else {
      setMsg({ text: a.activated.replace('{d}', date(data)), error: false })
      setGrant({ email: '', payment: '' })
      setStats((await supabase.rpc('admin_stats')).data)
      await onPaid(); await load()
    }
    setBusy(false)
  }

  return (
    <>
      <div className="auth">
        <h3 className="gold"><LuCrown /> {a.premium}</h3>
        <span>{until ? a.until.replace('{d}', date(until)) : a.notActive}</span>
        <button className="primary" disabled={busy} onClick={pay}>{until ? a.renew : a.subscribe}</button>
        {manual && <>
          <a className="link" href={PAY_LINK} target="_blank" rel="noopener noreferrer">razorpay.me/@Kingcreation</a>
          <small>{a.steps.replace('{e}', email)}</small>
        </>}
        <button className="link" disabled={busy} onClick={check}>{a.check}</button>
        {msg.text && <p className={msg.error ? 'note error' : 'note'} role="status">{msg.text}</p>}
        {!!history.length && <><b>{a.history}</b>{history.map((h) => <small key={h.id}>{date(h.created_at)} · ₹{h.amount_paise / 100} · {a[h.status]}</small>)}</>}
      </div>
      {stats && (
        <div className="auth">
          <h3>{a.admin}</h3>
          {[['users', stats.users], ['premiumUsers', stats.premium], ['revenue', stats.revenue], ['files', stats.files]].map(([k, v]) => <span key={k}>{a[k]}: <b>{v}</b></span>)}
          <b>{a.activate}</b>
          <input className="field" type="email" value={grant.email} placeholder={a.userEmail} aria-label={a.userEmail} onChange={(e) => setGrant({ ...grant, email: e.target.value })} />
          <input className="field" value={grant.payment} placeholder={a.payId} aria-label={a.payId} onChange={(e) => setGrant({ ...grant, payment: e.target.value })} />
          <button className="primary" disabled={busy || !grant.email || !grant.payment} onClick={activate}>{a.activate}</button>
          {stats.payments.map((h, i) => <small key={i}>{date(h.created_at)} · {h.email} · ₹{h.amount} · {a[h.status]}</small>)}
        </div>
      )}
    </>
  )
}
