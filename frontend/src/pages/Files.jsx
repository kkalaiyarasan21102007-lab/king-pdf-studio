import { useEffect, useState } from 'react'
import { LuDownload, LuTrash2 } from 'react-icons/lu'
import { supabase } from '../services/supabase.js'
import { isNative, saveNative } from '../services/native.js'
import { deleteFile, fileUrl, listFiles, saveFile } from '../services/files.js'

export default function Files({ a, uid, p }) {
  const [files, setFiles] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function run(action) {
    setBusy(true); setError('')
    try { await action?.(); setFiles(await listFiles()) }
    catch (e) { setError(e.message === 'BADFILE' ? a.badFile : e.message) }
    setBusy(false)
  }
  useEffect(() => { if (uid && supabase) run() }, [uid])
  if (!uid || !supabase) return <p className="soon">{a.filesLogin}</p>

  function upload(ev) {
    const file = ev.target.files[0]
    ev.target.value = ''
    if (file) run(() => saveFile(uid, file))
  }
  return (
    <div className="tool">
      <label className="drop">{a.upload}<input type="file" accept=".pdf,.docx,.txt,.jpg,.jpeg,.png" onChange={upload} disabled={busy} /></label>
      {busy && <p className="note" role="status">{p.working}</p>}
      {error && <p className="note error" role="alert">{error}</p>}
      {files && !files.length && <p className="soon">{a.noFiles}</p>}
      {files?.map((f) => (
        <div className="scanned" key={f.id}>
          <span className="grow"><b>{f.name}</b><small>{(f.size_bytes / 1048576).toFixed(2)} MB</small></span>
          <button disabled={busy} aria-label={a.download} onClick={() => run(async () => { const url = await fileUrl(f)
            if (!isNative) return window.location.assign(url)
            await saveNative(new File([await (await fetch(url)).blob()], f.name))
          })}><LuDownload /></button>
          <button disabled={busy} aria-label={a.del} onClick={() => window.confirm(a.confirmDel) && run(() => deleteFile(f))}><LuTrash2 /></button>
        </div>
      ))}
    </div>
  )
}
