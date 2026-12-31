import { useEffect, useState } from 'react'
import { LuCrown } from 'react-icons/lu'
import { supabase } from '../services/supabase.js'
import { subscribe } from '../services/pay.js'

export default function Premium({ a, lang, until, onPaid }) {
  const [history, setHistory] = useState([])
  const [stats, setStats] = useState(null)
  const [msg, setMsg] = useState({ text: '', error: false })
  const [busy, setBusy] = useState(false)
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
      const text = e.message === 'CANCELLED' ? a.cancelled : e.message === 'NOT_CONFIGURED' || e.message === 'HTTP 404' ? a.notReady : `${a.verifyFail} (${e.message})`
      setMsg({ text, error: true })
    }
    await load()
    setBusy(false)
  }

  return (
    <>
      <div className="auth">
        <h3 className="gold"><LuCrown /> {a.premium}</h3>
        <span>{until ? a.until.replace('{d}', date(until)) : a.notActive}</span>
        <button className="primary" disabled={busy} onClick={pay}>{until ? a.renew : a.subscribe}</button>
        {msg.text && <p className={msg.error ? 'note error' : 'note'} role="status">{msg.text}</p>}
        {!!history.length && <><b>{a.history}</b>{history.map((h) => <small key={h.id}>{date(h.created_at)} · ₹{h.amount_paise / 100} · {a[h.status]}</small>)}</>}
      </div>
      {stats && (
        <div className="auth">
          <h3>{a.admin}</h3>
          {[['users', stats.users], ['premiumUsers', stats.premium], ['revenue', stats.revenue], ['files', stats.files]].map(([k, v]) => <span key={k}>{a[k]}: <b>{v}</b></span>)}
          {stats.payments.map((h, i) => <small key={i}>{date(h.created_at)} · {h.email} · ₹{h.amount} · {a[h.status]}</small>)}
        </div>
      )}
    </>
  )
}
