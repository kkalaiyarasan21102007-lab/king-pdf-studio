import { useRef, useState } from 'react'
import { LuArrowLeft, LuArrowRight, LuCamera, LuCheck, LuFileText, LuImage, LuImagePlus, LuPlus, LuRotateCw, LuScanLine, LuScanText, LuTrash2 } from 'react-icons/lu'
import Cropper from '../components/Cropper.jsx'
import Result from '../components/Result.jsx'
import { loadImage, warp, enhance, rotate } from '../utils/ocr/image.js'
import { recognizePages } from '../utils/ocr/recognize.js'
import { readBlocks, toDocx, toPdf, toTxt } from '../utils/ocr/export.js'
import { imagesToPdf } from '../utils/pdf/index.js'

const FILTERS = ['magic', 'original', 'gray', 'bw']
const render = (page) => {
  const canvas = rotate(enhance(page.base, page.filter), page.turns)
  return { ...page, canvas, url: canvas.toDataURL('image/jpeg', 0.7) }
}
const TOOLBAR = [['B', 'bold'], ['I', 'italic'], ['U', 'underline'], ['⇤', 'justifyLeft'], ['↔', 'justifyCenter'], ['⇥', 'justifyRight'], ['•', 'insertUnorderedList'], ['1.', 'insertOrderedList']]

export default function Scanner({ s, p }) {
  const [queue, setQueue] = useState([])        // crop செய்ய வேண்டிய படங்கள்
  const [pages, setPages] = useState([])        // { id, base, filter, turns, canvas, url }
  const [figure, setFigure] = useState(null)    // document-ல் சேர்க்க வேண்டிய படம்
  const [view, setView] = useState('pages')     // pages | doc
  const [filter, setFilter] = useState('magic')
  const [selected, setSelected] = useState(null)
  const [name, setName] = useState(() => `Scan ${new Date().toLocaleDateString('en-CA')}`)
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
    const page = render({ id: nextId.current++, base: warp(queue[0], points), filter, turns: 0 })
    setPages((all) => [...all, page])
    setQueue((q) => q.slice(1)); setOut(null)
  })
  const change = (id, patch) => work(async () => {
    const next = render({ ...pages.find((x) => x.id === id), ...patch })
    setPages((all) => all.map((x) => (x.id === id ? next : x))); setOut(null)
    if (patch.filter) setFilter(patch.filter)
  })
  const move = (i, d) => { setPages((all) => { const a = [...all]; [a[i], a[i + d]] = [a[i + d], a[i]]; return a }); setOut(null) }
  const remove = (id) => { setPages((all) => all.filter((x) => x.id !== id)); setSelected(null); setOut(null) }
  const fileName = () => name.trim().replace(/[\\/:*?"<>|]+/g, '-') || 'scan'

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
    const pdf = await imagesToPdf(files, () => {})
    setOut(new File([pdf], `${fileName()}.pdf`, { type: 'application/pdf' }))
  })
  const exportAs = (make) => work(async () => {
    const blocks = readBlocks(editor.current)
    if (!blocks.length) throw new Error('EMPTY')
    setOut(await make(blocks, fileName()))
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
  const index = pages.findIndex((x) => x.id === selected)
  const page = pages[index]
  const capture = (icon, label, props) => (
    <label>{icon}<span>{label}</span><input type="file" accept="image/*" onChange={pick} disabled={busy} {...props} /></label>
  )
  return (
    <div className="tool">
      {busy && <p className="note" role="status">{status}</p>}
      {error && <p className="note error" role="alert">{error}</p>}

      {queue[0] && <Cropper key={queue.length} source={queue[0]} auto label={s.use} s={s} onDone={addPage} onCancel={() => setQueue((q) => q.slice(1))} />}
      {!queue[0] && figure && <Cropper key="figure" source={figure} label={s.figure} s={s} onDone={insertFigure} onCancel={() => setFigure(null)} />}

      {!cropping && view === 'pages' && !page && (
        <>
          {!pages.length ? (
            <div className="scan-empty">
              <LuScanLine />
              <h3>{s.title}</h3>
              <p>{s.hint}</p>
              <div className="scan-start">
                {capture(<LuCamera />, s.camera, { capture: 'environment' })}
                {capture(<LuImage />, s.gallery, { multiple: true })}
              </div>
            </div>
          ) : (
            <>
              <input className="scan-name" aria-label={s.name} value={name} onChange={(e) => { setName(e.target.value); setOut(null) }} />
              <div className="scan-grid">
                {pages.map((x, i) => (
                  <button key={x.id} className="scan-page" disabled={busy} onClick={() => setSelected(x.id)}>
                    <img src={x.url} alt={`${s.page} ${i + 1}`} />
                    <b>{i + 1}</b>
                  </button>
                ))}
                <div className="scan-add">
                  {capture(<LuPlus />, s.add, { capture: 'environment' })}
                  {capture(<LuImagePlus />, s.gallery, { multiple: true })}
                </div>
              </div>
              <div className="scan-actions">
                <button disabled={busy} onClick={scansPdf}><LuFileText />PDF</button>
                <button disabled={busy} onClick={ocr}><LuScanText />OCR</button>
                <button onClick={() => { setOut(null); setView('doc') }}><LuCheck />{s.document}</button>
              </div>
            </>
          )}
        </>
      )}

      {!cropping && view === 'pages' && page && (
        <div className="scan-view">
          <div className="scan-top">
            <button onClick={() => setSelected(null)}><LuArrowLeft />{s.done}</button>
            <b>{s.page} {index + 1} / {pages.length}</b>
          </div>
          <img className="scan-big" src={page.url} alt={`${s.page} ${index + 1}`} />
          <div className="scan-filters">
            {FILTERS.map((f) => <button key={f} aria-pressed={page.filter === f} disabled={busy} onClick={() => change(page.id, { filter: f })}>{s[f]}</button>)}
          </div>
          <div className="scan-actions">
            <button disabled={busy} onClick={() => change(page.id, { turns: (page.turns + 1) % 4 })}><LuRotateCw />{s.rotate}</button>
            <button disabled={index === 0 || busy} onClick={() => move(index, -1)}><LuArrowLeft />{s.up}</button>
            <button disabled={index === pages.length - 1 || busy} onClick={() => move(index, 1)}><LuArrowRight />{s.down}</button>
            <button disabled={busy} onClick={() => { setSelected(null); setFigure(copy(page.canvas)) }}><LuImagePlus />{s.picture}</button>
            <button disabled={busy} onClick={() => remove(page.id)}><LuTrash2 />{s.remove}</button>
          </div>
        </div>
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
