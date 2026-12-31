import { useEffect, useState } from 'react'
import { supabase } from '../services/supabase.js'
import { siteUrl } from '../services/native.js'

export default function Account({ a, session, recovering, onRecovered }) {
  const [mode, setMode] = useState('login') // login | register | forgot
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [msg, setMsg] = useState({ text: '', error: false })
  const [busy, setBusy] = useState(false)
  const userId = session?.user.id

  useEffect(() => {
    if (!userId) return
    supabase.from('profiles').select('full_name').eq('id', userId).single()
      .then(({ data, error }) => {
        if (error) setMsg({ text: error.message, error: true })
        else setForm((f) => ({ ...f, name: data.full_name }))
      })
  }, [userId])

  if (!supabase) return <p className="note">{a.noConfig}</p>

  async function run(request, success, after) {
    setBusy(true)
    setMsg({ text: '', error: false })
    try {
      const { error } = await request()
      if (error) throw error
      if (success) setMsg({ text: success, error: false })
      after?.()
    } catch (e) {
      setMsg({ text: e.message, error: true })
    } finally {
      setBusy(false)
    }
  }

  const { name, email, password } = form
  const here = siteUrl()
  const clear = () => setForm((f) => ({ ...f, password: '' }))

  function submit(e) {
    e.preventDefault()
    if (recovering) return run(() => supabase.auth.updateUser({ password }), a.updated, () => { clear(); onRecovered() })
    if (session) return run(() => supabase.from('profiles').update({ full_name: name.trim() }).eq('id', userId), a.saved)
    if (mode === 'register') return run(() => supabase.auth.signUp({ email, password, options: { emailRedirectTo: here, data: { full_name: name.trim() } } }), a.checkEmail, clear)
    if (mode === 'forgot') return run(() => supabase.auth.resetPasswordForEmail(email, { redirectTo: here }), a.sent)
    return run(() => supabase.auth.signInWithPassword({ email, password }), '', clear)
  }

  const field = (key, type, label, extra) => (
    <label>{label}
      <input type={type} value={form[key]} required {...extra} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </label>
  )
  const go = (m) => { setMode(m); setMsg({ text: '', error: false }) }
  const title = recovering ? a.reset : mode === 'register' ? a.register : mode === 'forgot' ? a.send : a.login

  return (
    <form className="auth" onSubmit={submit}>
      {recovering ? field('password', 'password', a.password, { minLength: 8, autoComplete: 'new-password' })
        : session ? <><small>{session.user.email}</small>{field('name', 'text', a.name, { maxLength: 100 })}</>
        : <>
            {mode === 'register' && field('name', 'text', a.name, { maxLength: 100 })}
            {field('email', 'email', a.email, { autoComplete: 'email' })}
            {mode !== 'forgot' && field('password', 'password', a.password, mode === 'register' ? { minLength: 8, autoComplete: 'new-password' } : { autoComplete: 'current-password' })}
          </>}
      {msg.text && <p className={msg.error ? 'note error' : 'note'} role="status">{msg.text}</p>}
      <button className="primary" disabled={busy}>{busy ? a.wait : recovering ? a.reset : session ? a.save : title}</button>
      {session && !recovering && <button type="button" className="link" onClick={() => run(() => supabase.auth.signOut())}>{a.logout}</button>}
      {!session && (mode === 'login'
        ? <><button type="button" className="link" onClick={() => go('register')}>{a.register}</button><button type="button" className="link" onClick={() => go('forgot')}>{a.forgot}</button></>
        : <button type="button" className="link" onClick={() => go('login')}>{a.back}</button>)}
    </form>
  )
}
