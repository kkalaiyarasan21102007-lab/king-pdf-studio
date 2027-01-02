import { useEffect, useState } from 'react'
import { LuTrash2 } from 'react-icons/lu'
import { isNative } from '../services/native.js'
import { addReminder, cancelReminder, listReminders } from '../services/notify.js'

export default function Reminder({ p }) {
  const [text, setText] = useState('')
  const [when, setWhen] = useState('')
  const [list, setList] = useState([])
  const [note, setNote] = useState('')
  const load = () => listReminders().then(setList).catch(() => {})
  useEffect(() => { load() }, [])
  if (!isNative) return <p className="soon">{p.remindApp}</p>
  async function add() {
    const at = new Date(when)
    if (!(at > new Date())) return setNote(p.remindPast)
    try { await addReminder(text.trim(), at); setText(''); setWhen(''); setNote(p.remindSet); load() }
    catch (e) { setNote(e.message === 'DENIED' ? p.remindDenied : e.message) }
  }
  return (
    <div className="tool">
      <input className="field" value={text} maxLength={120} placeholder={p.remindText} aria-label={p.remindText} onChange={(e) => setText(e.target.value)} />
      <input className="field" type="datetime-local" value={when} aria-label={p.remindWhen} onChange={(e) => setWhen(e.target.value)} />
      <button className="primary" disabled={!text.trim() || !when} onClick={add}>{p.remindAdd}</button>
      {note && <p className="note" role="status">{note}</p>}
      {list.map((r) => (
        <div key={r.id} className="row">
          <span className="grow"><b>{r.body}</b><small>{new Date(r.at).toLocaleString(document.documentElement.lang === 'ta' ? 'ta-IN' : 'en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</small></span>
          <button className="link" aria-label={`${p.remindRemove} ${r.body}`} onClick={() => cancelReminder(r.id).then(load)}><LuTrash2 /></button>
        </div>
      ))}
    </div>
  )
}
