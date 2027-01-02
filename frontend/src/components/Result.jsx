import { useEffect, useState } from 'react'
import { supabase } from '../services/supabase.js'
import { canSave, saveFile } from '../services/files.js'
import { addRecent } from '../services/recent.js'
import { accountText } from '../i18n/account.js'
import { isNative, saveNative } from '../services/native.js'

export default function Result({ file, p, keep: remember = true }) {
  const [url, setUrl] = useState('')
  const [note, setNote] = useState('')
  const [uid, setUid] = useState('')
  const [saving, setSaving] = useState(false)
  const a = accountText[document.documentElement.lang === 'ta' ? 'ta' : 'en']
  useEffect(() => { supabase?.auth.getSession().then(({ data }) => setUid(data.session?.user.id || '')) }, [])
  // Home-ல் "சமீபத்திய files" பட்டியலுக்கு
  useEffect(() => {
    if (!remember) return
    ;(async () => {
      const session = supabase && (await supabase.auth.getSession()).data.session
      await addRecent(file, session?.user.id || '')
    })().catch(() => {})
  }, [file])
  async function keep() {
    setSaving(true)
    try { await saveFile(uid, file); setNote(a.savedCloud) } catch (e) { setNote(e.message) }
    setSaving(false)
  }
  useEffect(() => {
    const u = URL.createObjectURL(file)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [file])
  async function share() {
    if (isNative) return saveNative(file).catch((e) => setNote(e.message))
    if (!navigator.canShare?.({ files: [file] })) return setNote(p.noShare)
    try { await navigator.share({ files: [file] }) } catch (e) { if (e.name !== 'AbortError') setNote(e.message) }
  }
  return (
    <div className="result">
      <b>{p.ready}: {file.name}</b>
      {isNative ? <button className="primary" onClick={share}>{p.download} / {p.share}</button> : <>
        <a className="primary" href={url} download={file.name}>{p.download}</a>
        <button className="link" onClick={share}>{p.share}</button>
      </>}
      {uid && canSave(file) && <button className="link" disabled={saving} onClick={keep}>{a.save}</button>}
      {note && <p className="note">{note}</p>}
    </div>
  )
}

