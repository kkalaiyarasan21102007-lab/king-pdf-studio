import { useRef, useState } from 'react'
import { LuCamera, LuImage } from 'react-icons/lu'
import Cropper from '../components/Cropper.jsx'
import Result from '../components/Result.jsx'
import { loadImage, warp, enhance } from '../utils/ocr/image.js'
import { recognizePages } from '../utils/ocr/recognize.js'
import { readBlocks, toDocx, toPdf, toTxt } from '../utils/ocr/export.js'
import { imagesToPdf } from '../utils/pdf/index.js'

const TOOLBAR = [['B', 'bold'], ['I', 'italic'], ['U', 'underline'], ['⇤', 'justifyLeft'], ['↔', 'justifyCenter'], ['⇥', 'justifyRight'], ['•', 'insertUnorderedList'], ['1.', 'insertOrderedList']]

export default function Scanner({ s, p }) {
  const [queue, setQueue] = useState([])        // crop செய்ய வேண்டிய படங்கள்
  const [pages, setPages] = useState([])        // { id, canvas, url }
  const [figure, setFigure] = useState(null)    // document-ல் சேர்க்க வேண்டிய படம்
  const [view, setView] = useState('pages')     // pages | doc
  const [clean, setClean] = useState(true)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [out, setOut] = useState(null)
  const editor = useRef(null)
  const nextId = useRef(1)
  const busy = status !== ''

  async function work(fn) {
    setError(''); setStatus(p.working)
    await new Promise((r) => setTimeout(r, 30)) // "working" திரையில் தெரிய
    try { await fn() } catch (e) {
      setError(e.message === 'BAD_CORNERS' ? s.corners : e.message === 'EMPTY' ? s.empty : `${s.fail}: ${e.message || e}`)
    }
    setStatus('')
  }
  function pick(e) {
    const files = [...e.target.files]
    e.target.value = ''
    if (files.some((f) => !f.type.startsWith('image/'))) return setError(p.badType)
    work(async () => {
      const loaded = []
      for (const f of files) loaded.push(await loadImage(f))
      setQueue((q) => [...q, ...loaded])
    })
  }
  const addPage = (points) => work(async () => {
    let canvas = warp(queue[0], points)
    if (clean) canvas = enhance(canvas)
    setPages((all) => [...all, { id: nextId.current++, canvas, url: canvas.toDataURL('image/jpeg', 0.6) }])
    setQueue((q) => q.slice(1)); setOut(null)
  })
  const move = (i, d) => setPages((all) => { const a = [...all]; [a[i], a[i + d]] = [a[i + d], a[i]]; return a })

  const ocr = () => {
    if (editor.current.textContent.trim() && !window.confirm(s.redo)) return
    work(async () => {
      setStatus(s.first)
      const html = await recognizePages(pages.map((x) => x.canvas), (n, percent) => setStatus(s.reading.replace('{p}', n).replace('{n}', percent)))
      editor.current.innerHTML = html.join('<hr>')
      setOut(null); setView('doc')
    })
  }
  const scansPdf = () => work(async () => {
    const files = []
    for (const [i, page] of pages.entries()) {
      const blob = await new Promise((r) => page.canvas.toBlob(r, 'image/jpeg', 0.9))
      files.push(new File([blob], `scan-${i + 1}.jpg`, { type: 'image/jpeg' }))
    }
    setOut(await imagesToPdf(files, () => {}))
  })
  const exportAs = (make) => work(async () => {
    const blocks = readBlocks(editor.current)
    if (!blocks.length) throw new Error('EMPTY')
    setOut(await make(blocks))
  })
  const insertFigure = (points) => work(async () => {
    const img = document.createElement('img')
    img.src = warp(figure, points).toDataURL('image/jpeg', 0.85)
    img.alt = ''
    editor.current.append(img)
    setFigure(null); setView('doc')
  })
  const copy = (c) => { const n = document.createElement('canvas'); n.width = c.width; n.height = c.height; n.getContext('2d').drawImage(c, 0, 0); return n }

  const cropping = queue[0] || figure
  return (
    <div className="tool">
      {busy && <p className="note" role="status">{status}</p>}
      {error && <p className="note error" role="alert">{error}</p>}

      {queue[0] && <Cropper key={queue.length} source={queue[0]} auto label={s.use} s={s} onDone={addPage} onCancel={() => setQueue((q) => q.slice(1))} />}
      {!queue[0] && figure && <Cropper key="figure" source={figure} label={s.figure} s={s} onDone={insertFigure} onCancel={() => setFigure(null)} />}

      {!cropping && view === 'pages' && (
        <>
          <div className="pick">
            <label className="drop"><LuCamera />{s.camera}<input type="file" accept="image/*" capture="environment" onChange={pick} disabled={busy} /></label>
            <label className="drop"><LuImage />{s.gallery}<input type="file" accept="image/*" multiple onChange={pick} disabled={busy} /></label>
          </div>
          <label className="check"><input type="checkbox" checked={clean} onChange={(e) => setClean(e.target.checked)} /> {s.clean}</label>
          {pages.map((page, i) => (
            <div className="scanned" key={page.id}>
              <img src={page.url} alt={`${s.page} ${i + 1}`} />
              <b>{s.page} {i + 1}</b>
              <button disabled={i === 0 || busy} onClick={() => move(i, -1)}>{s.up}</button>
              <button disabled={i === pages.length - 1 || busy} onClick={() => move(i, 1)}>{s.down}</button>
              <button disabled={busy} onClick={() => setPages((all) => all.filter((x) => x.id !== page.id))}>{s.remove}</button>
              <button disabled={busy} onClick={() => setFigure(copy(page.canvas))}>{s.picture}</button>
            </div>
          ))}
          {!!pages.length && <>
            <button className="primary" disabled={busy} onClick={ocr}>{s.ocr}</button>
            <button className="link" disabled={busy} onClick={scansPdf}>{s.images}</button>
            <button className="link" onClick={() => { setOut(null); setView('doc') }}>Document →</button>
          </>}
        </>
      )}

      <div hidden={!!cropping || view !== 'doc'} className="docwrap">
        <p className="note">{s.check}</p>
        <div className="bar">
          {TOOLBAR.map(([label, command]) => (
            <button key={command} aria-label={command} onMouseDown={(e) => e.preventDefault()} onClick={() => document.execCommand(command)}>{label}</button>
          ))}
        </div>
        <div ref={editor} className="doc" contentEditable suppressContentEditableWarning />
        <div className="bar">
          <button disabled={busy} onClick={() => exportAs(toDocx)}>DOCX</button>
          <button disabled={busy} onClick={() => exportAs(toTxt)}>TXT</button>
          <button disabled={busy} onClick={() => exportAs(toPdf)}>PDF</button>
        </div>
        <button className="link" onClick={() => { setOut(null); setView('pages') }}>{s.back}</button>
      </div>
      {out && !cropping && <Result file={out} p={p} />}
    </div>
  )
}
