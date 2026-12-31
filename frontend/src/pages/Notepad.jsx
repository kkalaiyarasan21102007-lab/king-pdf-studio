import { useEffect, useRef, useState } from 'react'
import { LuPlus, LuPin, LuPinOff, LuTrash2, LuSearch } from 'react-icons/lu'
import { supabase } from '../services/supabase.js'
import { adoptGuestNotes, readNotes, syncNotes, writeNotes } from '../services/notes.js'

const start = (uid) => { try { adoptGuestNotes(uid) } catch { /* storage இல்லை */ } return readNotes(uid) }

export default function Notepad({ e, uid }) {
  const [notes, setNotes] = useState(() => start(uid))
  const [openId, setOpenId] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('')
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const timer = useRef(0)
  const cloud = Boolean(uid && supabase)

  async function sync() {
    if (!cloud) return
    if (!navigator.onLine) return setStatus(e.offline)
    setStatus(e.syncing)
    try { setNotes(await syncNotes(uid)); setStatus(e.synced); setError('') }
    catch (err) { setStatus(e.syncFail); setError(err.message) }
  }
  useEffect(() => {
    sync()
    window.addEventListener('online', sync)
    return () => { window.removeEventListener('online', sync); clearTimeout(timer.current); if (cloud && navigator.onLine) syncNotes(uid).catch(() => {}) }
  }, [])

  function commit(change) {
    const next = change(readNotes(uid))
    try { writeNotes(uid, next) } catch (err) { setError(err.message) }
    setNotes(next)
    clearTimeout(timer.current)
    timer.current = setTimeout(sync, 1500)
  }
  const stamp = () => new Date().toISOString()
  const update = (id, patch) => commit((all) => all.map((n) => (n.id === id ? { ...n, ...patch, dirty: true, updated_at: stamp() } : n)))
  function create() {
    const id = crypto.randomUUID()
    commit((all) => [...all, { id, title: '', body: '', category: filter || 'General', pinned: false, updated_at: stamp(), dirty: true }])
    setOpenId(id)
  }
  function remove(id) {
    if (!window.confirm(e.confirmDel)) return
    setOpenId('')
    commit((all) => cloud ? all.map((n) => (n.id === id ? { ...n, deleted: true, dirty: true, updated_at: stamp() } : n)) : all.filter((n) => n.id !== id))
  }

  const live = notes.filter((n) => !n.deleted)
  const categories = [...new Set(live.map((n) => n.category).filter(Boolean))]
  const q = query.trim().toLowerCase()
  const shown = live
    .filter((n) => (!filter || n.category === filter) && `${n.title} ${n.body}`.toLowerCase().includes(q))
    .sort((a, b) => b.pinned - a.pinned || b.updated_at.localeCompare(a.updated_at))
  const open = live.find((n) => n.id === openId)
  const footer = <>
    <small role="status">{cloud ? status : e.local}</small>
    {error && <p className="note error" role="alert">{error}</p>}
  </>

  if (open) return (
    <div className="tool">
      <input className="field" value={open.title} maxLength="200" placeholder={e.title} aria-label={e.title} onChange={(ev) => update(open.id, { title: ev.target.value })} />
      <input className="field" value={open.category} maxLength="40" placeholder={e.category} aria-label={e.category} list="categories" onChange={(ev) => update(open.id, { category: ev.target.value })} />
      <datalist id="categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
      <textarea rows="14" value={open.body} maxLength="100000" placeholder={e.note} aria-label={e.note} onChange={(ev) => update(open.id, { body: ev.target.value })} />
      <div className="bar">
        <button onClick={() => update(open.id, { pinned: !open.pinned })}>{open.pinned ? <LuPinOff /> : <LuPin />} {open.pinned ? e.unpin : e.pin}</button>
        <button onClick={() => remove(open.id)}><LuTrash2 /> {e.del}</button>
      </div>
      <button className="primary" onClick={() => setOpenId('')}>{e.done}</button>
      {footer}
    </div>
  )
  return (
    <div className="tool">
      <label className="search framed"><LuSearch /><input value={query} placeholder={e.searchNotes} aria-label={e.searchNotes} onChange={(ev) => setQuery(ev.target.value)} /></label>
      <div className="chips">
        {['', ...categories].map((c) => <button key={c} aria-pressed={filter === c} onClick={() => setFilter(c)}>{c || e.all}</button>)}
      </div>
      <button className="primary" onClick={create}><LuPlus /> {e.newNote}</button>
      {!shown.length && <p className="soon">{e.noNotes}</p>}
      {shown.map((n) => (
        <button key={n.id} className="row" onClick={() => setOpenId(n.id)}>
          <span className="grow"><b>{n.title || e.untitled}</b><small>{n.category} · {n.body.slice(0, 80)}</small></span>
          {n.pinned && <LuPin />}
        </button>
      ))}
      {footer}
    </div>
  )
}
