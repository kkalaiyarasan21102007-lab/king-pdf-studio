import { useEffect, useRef, useState } from 'react'
import * as pdf from '../utils/pdf/index.js'
import Result from '../components/Result.jsx'

const PDF = { accept: 'application/pdf,.pdf', ok: (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name) }
const IMG = { accept: 'image/*', ok: (f) => f.type.startsWith('image/') }
export const pdfTools = {
  'Open PDF': { ...PDF, view: true }, 'PDF Viewer': { ...PDF, view: true },
  'PDF to Image': { ...PDF, run: pdf.pdfToImages }, 'PDF to Text': { ...PDF, run: pdf.pdfToText },
  'PDF to ZIP': { ...PDF, multiple: true, run: pdf.pdfToZip }, 'Image to PDF': { ...IMG, multiple: true, run: pdf.imagesToPdf },
  'Text to PDF': { text: true }, 'Share PDF': { ...PDF, pass: true }, 'PDF Info': { ...PDF, info: true },
}

const explain = (e, p) => e.message === 'NO_TEXT' ? p.noText : e.name === 'PasswordException' ? p.locked : `${p.broken} (${e.message})`

function Viewer({ doc, p }) {
  const holder = useRef(null)
  const [page, setPage] = useState(1)
  const [zoom, setZoom] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    let live = true
    const canvas = document.createElement('canvas')
    setError('')
    pdf.renderPage(doc, page, canvas, 2)
      .then(() => { if (live) holder.current.replaceChildren(canvas) })
      .catch((e) => { if (live) setError(explain(e, p)) })
    return () => { live = false }
  }, [doc, page, p])
  return (
    <>
      <div className="pager">
        <button disabled={page === 1} onClick={() => setPage(page - 1)}>{p.prev}</button>
        <span>{p.page} {page} / {doc.numPages}</span>
        <button disabled={page === doc.numPages} onClick={() => setPage(page + 1)}>{p.next}</button>
        <button aria-pressed={zoom} onClick={() => setZoom(!zoom)}>{p.zoom}</button>
      </div>
      {error && <p className="note error">{error}</p>}
      <div ref={holder} className={zoom ? 'viewer zoom' : 'viewer'} />
    </>
  )
}

export default function PdfTool({ name, p }) {
  const tool = pdfTools[name]
  const [files, setFiles] = useState([])
  const [text, setText] = useState('')
  const [out, setOut] = useState(null) // { file } | { doc } | { info }
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const busy = status !== ''

  async function work(fn) {
    setError(''); setOut(null); setStatus(p.working)
    try { setOut(await fn()) } catch (e) { setError(explain(e, p)) }
    setStatus('')
  }
  function pick(e) {
    const list = [...e.target.files]
    e.target.value = ''
    if (!list.length) return
    setOut(null); setFiles([]); setError('')
    if (!list.every(tool.ok)) return setError(p.badType)
    if (list.reduce((n, f) => n + f.size, 0) > pdf.MAX_BYTES) return setError(p.big)
    setFiles(list)
    if (tool.view) work(async () => ({ doc: await pdf.openPdf(list[0]) }))
    if (tool.info) work(async () => ({ info: await pdf.pdfInfo(list[0]) }))
    if (tool.pass) setOut({ file: list[0] })
  }
  const progress = (i, n) => setStatus(`${p.working} ${i}/${n}`)

  return (
    <div className="tool">
      {tool.text
        ? <textarea rows="10" value={text} placeholder={p.type} aria-label={p.type} onChange={(e) => { setText(e.target.value); setOut(null) }} />
        : <label className="drop">{tool.multiple ? p.chooseMany : p.choose}
            <input type="file" accept={tool.accept} multiple={tool.multiple} onChange={pick} disabled={busy} />
          </label>}
      {!!files.length && <ul>{files.map((f, i) => <li key={i}>{f.name}</li>)}</ul>}
      {tool.run && <button className="primary" disabled={busy || !files.length} onClick={() => work(async () => ({ file: await tool.run(files, progress) }))}>{p.convert}</button>}
      {tool.text && <button className="primary" disabled={busy || !text.trim()} onClick={() => work(async () => ({ file: await pdf.textToPdf(text) }))}>{p.convert}</button>}
      {busy && <p className="note" role="status">{status}</p>}
      {error && <p className="note error" role="alert">{error}</p>}
      {out?.file && <Result file={out.file} p={p} />}
      {out?.doc && <Viewer doc={out.doc} p={p} />}
      {out?.info && <dl>{Object.entries(out.info).map(([k, v]) => <div key={k}><dt>{p.labels[k]}</dt><dd>{v || '—'}</dd></div>)}</dl>}
    </div>
  )
}
