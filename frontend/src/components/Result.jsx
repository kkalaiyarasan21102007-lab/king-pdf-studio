import { useEffect, useState } from 'react'

export default function Result({ file, p }) {
  const [url, setUrl] = useState('')
  const [note, setNote] = useState('')
  useEffect(() => {
    const u = URL.createObjectURL(file)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [file])
  async function share() {
    if (!navigator.canShare?.({ files: [file] })) return setNote(p.noShare)
    try { await navigator.share({ files: [file] }) } catch (e) { if (e.name !== 'AbortError') setNote(e.message) }
  }
  return (
    <div className="result">
      <b>{p.ready}: {file.name}</b>
      <a className="primary" href={url} download={file.name}>{p.download}</a>
      <button className="link" onClick={share}>{p.share}</button>
      {note && <p className="note">{note}</p>}
    </div>
  )
}

