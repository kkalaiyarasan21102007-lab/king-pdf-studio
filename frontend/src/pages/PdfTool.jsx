import { useState } from 'react'
import * as pdf from '../utils/pdf/index.js'
import Result from '../components/Result.jsx'
import FullViewer from '../components/FullViewer.jsx'
import Preview from '../components/Preview.jsx'
import QrMaker from '../components/QrMaker.jsx'
import { docxToPdf, pdfToDocx } from '../utils/convert.js'

const PDF = { accept: 'application/pdf,.pdf', ok: (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name) }
const IMG = { accept: 'image/*', ok: (f) => f.type.startsWith('image/') }
const DOCX = { accept: '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document', ok: (f) => /\.docx$/i.test(f.name) }
export const pdfTools = {
  'Open PDF': { ...PDF, view: true }, 'PDF Viewer': { ...PDF, view: true },
  'PDF to Image': { ...PDF, run: pdf.pdfToImages }, 'PDF to Text': { ...PDF, run: pdf.pdfToText },
  'PDF to ZIP': { ...PDF, multiple: true, run: pdf.pdfToZip }, 'Image to PDF': { ...IMG, multiple: true, run: pdf.imagesToPdf },
  'Text to PDF': { text: true }, 'Share PDF': { ...PDF, pass: true }, 'PDF Info': { ...PDF, info: true },
  'PDF to Word': { ...PDF, run: pdfToDocx, hint: 'wordHint' }, 'Word to PDF': { ...DOCX, run: docxToPdf, hint: 'docHint' }, 'QR Code': { qr: true },
}

const explain = (e, p) => e.message === 'NO_TEXT' ? p.noText : e.message === 'DOC_BAD' || e.message === 'EMPTY' ? p.docBad : e.name === 'PasswordException' ? p.locked : `${p.broken} (${e.message})`

export default function PdfTool({ name, p, e: words }) {
  const tool = pdfTools[name]
  const [files, setFiles] = useState([])
  const [text, setText] = useState('')
  const [out, setOut] = useState(null) // { file } | { doc } | { info }
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const busy = status !== ''
  const [viewing, setViewing] = useState(false)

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
    if (tool.view) work(async () => { const doc = await pdf.openPdf(list[0]); setViewing(true); return { doc } })
    if (tool.info) work(async () => ({ info: await pdf.pdfInfo(list[0]) }))
    if (tool.pass) setOut({ file: list[0] })
  }
  const progress = (i, n) => setStatus(`${p.working} ${i}/${n}`)

  if (tool.qr) return <div className="tool"><QrMaker p={p} /></div>
  return (
    <div className="tool">
      {tool.hint && <small>{p[tool.hint]}</small>}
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
      {out?.file && !tool.pass && /\.pdf$/i.test(out.file.name) && <Preview file={out.file} p={p} e={words} />}
      {out?.file && <Result file={out.file} p={p} keep={!tool.pass} />}
      {out?.doc && <button className="primary" onClick={() => { setError(''); setViewing(true) }}>{p.openFull}</button>}
      {out?.doc && viewing && <FullViewer doc={out.doc} file={files[0]} p={p} onClose={() => setViewing(false)} onError={(e) => { setError(explain(e, p)); window.history.back() }} />}
      {out?.info && <dl>{Object.entries(out.info).map(([k, v]) => <div key={k}><dt>{p.labels[k]}</dt><dd>{v || '—'}</dd></div>)}</dl>}
    </div>
  )
}
