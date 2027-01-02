import { useEffect, useState } from 'react'
import { LuFileText, LuTrash2 } from 'react-icons/lu'
import { listRecent, removeRecent } from '../services/recent.js'
import { openPdf } from '../utils/pdf/index.js'
import FullViewer from './FullViewer.jsx'
import Result from './Result.jsx'

export default function Recent({ owner, t, p }) {
  const [list, setList] = useState([])
  const [open, setOpen] = useState('')
  const [view, setView] = useState(null)
  const [error, setError] = useState('')
  const load = () => listRecent(owner).then(setList).catch(() => setList([]))
  useEffect(() => { setOpen(''); load() }, [owner])
  const toFile = (r) => new File([r.blob], r.name, { type: r.type, lastModified: Number(r.id.split('|').pop()) })
  async function show(file) {
    setError('')
    try { setView({ file, doc: await openPdf(file) }) } catch (e) { setError(e.name === 'PasswordException' ? p.locked : `${p.broken} (${e.message})`) }
  }
  async function drop(id) {
    await removeRecent(id).catch((e) => setError(e.message))
    load()
  }
  if (!list.length) return null
  return (
    <section className="recent">
      <h2>{t.recent}</h2>
      {list.map((r) => {
        const file = open === r.id ? toFile(r) : null
        return (
          <div key={r.id} className="recent-item">
            <div className="recent-row">
              <button className="recent-name" aria-expanded={open === r.id} onClick={() => { setError(''); setOpen(open === r.id ? '' : r.id) }}>
                <LuFileText />
                <span><b>{r.name}</b><small>{new Date(r.time).toLocaleString(document.documentElement.lang === 'ta' ? 'ta-IN' : 'en-IN', { dateStyle: 'medium', timeStyle: 'short' })} · {r.size < 1048576 ? `${Math.max(1, Math.round(r.size / 1024))} KB` : `${(r.size / 1048576).toFixed(1)} MB`}</small></span>
              </button>
              <button className="recent-del" aria-label={`${t.remove} ${r.name}`} onClick={() => drop(r.id)}><LuTrash2 /></button>
            </div>
            {file && <>
              {/\.pdf$/i.test(r.name) && <button className="primary" onClick={() => show(file)}>{p.openFull}</button>}
              <Result file={file} p={p} keep={false} />
            </>}
          </div>
        )
      })}
      {error && <p className="note error" role="alert">{error}</p>}
      {view && <FullViewer doc={view.doc} file={view.file} p={p} onClose={() => setView(null)} onError={(e) => setError(e.message)} />}
    </section>
  )
}
