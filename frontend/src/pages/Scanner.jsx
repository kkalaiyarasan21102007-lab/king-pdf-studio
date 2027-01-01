import { useEffect, useRef, useState } from 'react'
import { LuArrowLeft, LuArrowRight, LuCamera, LuCheck, LuFileText, LuImage, LuImagePlus, LuPlus, LuRotateCw, LuRotateCcw, LuCrop, LuRefreshCw, LuScanLine, LuScanText, LuTrash2 } from 'react-icons/lu'
import Cropper from '../components/Cropper.jsx'
import Result from '../components/Result.jsx'
import { loadImage, warp, enhance, rotate, idSheet, inkOnly } from '../utils/ocr/image.js'
import { recognizePages } from '../utils/ocr/recognize.js'
import { readBlocks, toDocx, toPdf, toTxt } from '../utils/ocr/export.js'
import { imagesToPdf } from '../utils/pdf/index.js'
import CameraScanner from '../components/CameraScanner.jsx'
import { listScans, removeScan, saveScan } from '../services/scanStore.js'
import { useBack } from '../hooks.js'

const FILTERS = ['magic', 'original', 'gray', 'bw']
const toBlob = (canvas, type = 'image/jpeg') => new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('IMAGE'))), type, 0.9))
// நினைவகம் குறைவாக இருக்க canvas-களை வைத்திருக்காமல் JPEG Blob-ஆக வைக்கிறோம்
async function render(page) {
  const source = await loadImage(page.raw)
  const blob = await toBlob(rotate(enhance(warp(source, page.points), page.filter), page.turns))
  return { ...page, blob, url: URL.createObjectURL(blob) }
}
const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
const defaultName = () => `Scan ${new Date().toLocaleDateString('en-CA')}`
const TOOLBAR = [['B', 'bold'], ['I', 'italic'], ['U', 'underline'], ['⇤', 'justifyLeft'], ['↔', 'justifyCenter'], ['⇥', 'justifyRight'], ['•', 'insertUnorderedList'], ['1.', 'insertOrderedList']]

export default function Scanner({ s, p, onExit }) {
  const [queue, setQueue] = useState([])        // crop செய்ய வேண்டிய படங்கள்
  const [pages, setPages] = useState([])        // { id, raw, points, filter, turns, blob, url }
  const [figure, setFigure] = useState(null)    // document-ல் சேர்க்க வேண்டிய படம்
  const [view, setView] = useState('pages')     // pages | doc
  const [filter, setFilter] = useState('magic')
  const [selected, setSelected] = useState(null)
  const [name, setName] = useState(defaultName)
  const [camera, setCamera] = useState(null)    // { mode, replace }
  const [recrop, setRecrop] = useState(null)    // { id, canvas, points }
  const [history, setHistory] = useState([])
  const scanId = useRef(newId())
  const signed = useRef(false)
  const count = useRef(0)
  count.current = pages.length
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [out, setOut] = useState(null)
  const editor = useRef(null)
    const busy = status !== ''
  const reload = () => listScans().then((all) => setHistory(all)).catch(() => {})
  useEffect(() => { reload() }, [])
  // பக்கங்கள் மாறும்போதெல்லாம் app-க்குள் தானாகச் சேமிப்பு
  useEffect(() => {
    if (!pages.length) return
    const id = scanId.current
    const timer = setTimeout(() => {
      saveScan({ id, name, updated: Date.now(), pages: pages.map(({ url, ...keep }) => keep) }).then(reload).catch(() => setError(s.saveFail))
    }, 300)
    return () => clearTimeout(timer)
  }, [pages, name])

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
    const page = await render({ id: newId(), raw: await toBlob(queue[0]), points, filter, turns: 0 })
    setPages((all) => [...all, page])
    setQueue((q) => q.slice(1)); setOut(null)
  })
  // Camera-விலிருந்து: ஆவணப் பக்கங்கள், ID Card (முன் + பின்), அல்லது கையொப்பம்
  async function captured({ kind, shots, proc }) {
    if (kind === 'sign') {
      try {
        const png = await toBlob(inkOnly(shots[0].raw), 'image/png')
        setOut(new File([png], `${s.signName}-${Date.now()}.png`, { type: 'image/png' }))
        signed.current = true
      } catch (e) {
        if (e.message !== 'EMPTY') throw e
        setError(s.empty)
      }
      return window.history.back()
    }
    const made = []
    if (kind === 'id') {
      const sheet = idSheet(shots.map((x) => warp(x.raw, x.points)))
      made.push(await render({ id: newId(), raw: await toBlob(sheet), points: [[0, 0], [1, 0], [1, 1], [0, 1]], filter: 'original', turns: 0 }))
    } else {
      const use = proc === 'none' ? 'original' : proc === 'color' ? 'magic' : filter
      for (const shot of shots) made.push(await render({ id: newId(), raw: await toBlob(shot.raw), points: shot.points, filter: use, turns: 0 }))
    }
    const replace = camera?.replace
    setPages((all) => {
      const i = all.findIndex((x) => x.id === replace)
      if (i < 0) return [...all, ...made]
      URL.revokeObjectURL(all[i].url)
      return [...all.slice(0, i), ...made, ...all.slice(i + 1)]
    })
    setOut(null)
    if (replace) window.history.back()
  }
  function cameraClosed() {
    setCamera(null)
    if (!count.current && !signed.current) onExit() // எதுவும் scan செய்யவில்லை என்றால் முகப்புக்கு
    signed.current = false
  }
  const openCamera = (replace) => { setError(''); setOut(null); setSelected(null); setView('pages'); setCamera({ mode: 'single', replace }) }
  const change = (id, patch) => work(async () => {
    const old = pages.find((x) => x.id === id)
    const next = await render({ ...old, ...patch })
    URL.revokeObjectURL(old.url)
    setPages((all) => all.map((x) => (x.id === id ? next : x))); setOut(null)
    if (patch.filter) setFilter(patch.filter)
  })
  const startCrop = (page) => work(async () => setRecrop({ id: page.id, canvas: await loadImage(page.raw), points: page.points }))
  const newScan = () => {
    pages.forEach((x) => URL.revokeObjectURL(x.url))
    scanId.current = newId()
    setPages([]); setSelected(null); setOut(null); setName(defaultName()); setView('pages')
    if (editor.current) editor.current.innerHTML = ''
  }
  const openScan = (scan) => {
    newScan()
    scanId.current = scan.id
    setName(scan.name)
    setPages(scan.pages.map((x) => ({ ...x, url: URL.createObjectURL(x.blob) })))
  }
  const deleteScan = (scan) => {
    if (window.confirm(s.deleteScan.replace('{n}', scan.name))) removeScan(scan.id).then(reload)
  }
  const move = (i, d) => { setPages((all) => { const a = [...all]; [a[i], a[i + d]] = [a[i + d], a[i]]; return a }); setOut(null) }
  const remove = (id) => {
    URL.revokeObjectURL(pages.find((x) => x.id === id).url)
    const rest = pages.filter((x) => x.id !== id)
    setPages(rest); setOut(null); window.history.back()
    if (!rest.length) removeScan(scanId.current).then(reload)
  }
  const fileName = () => name.trim().replace(/[\\/:*?"<>|]+/g, '-') || 'scan'

  const ocr = () => {
    if (editor.current.textContent.trim() && !window.confirm(s.redo)) return
    work(async () => {
      setStatus(s.first)
      const html = await recognizePages(pages.map((x) => x.blob), (n, percent) => setStatus(s.reading.replace('{p}', n).replace('{n}', percent)))
      editor.current.innerHTML = html.join('<hr>')
      setOut(null); setView('doc')
    })
  }
  const imageFiles = async (type, ext) => {
    const files = []
    for (const [i, page] of pages.entries()) {
      const blob = type === 'image/jpeg' ? page.blob : await toBlob(await loadImage(page.blob), type)
      files.push(new File([blob], `${fileName()}-${i + 1}.${ext}`, { type }))
    }
    return files
  }
  const scansPdf = () => work(async () => {
    const pdf = await imagesToPdf(await imageFiles('image/jpeg', 'jpg'), () => {})
    setOut(new File([pdf], `${fileName()}.pdf`, { type: 'application/pdf' }))
  })
  const scansImages = (type, ext) => work(async () => setOut(await imageFiles(type, ext)))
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
  const applyCrop = (points) => { const id = recrop.id; setRecrop(null); change(id, { points }) }
  const cropping = queue[0] || figure || recrop
  const index = pages.findIndex((x) => x.id === selected)
  const page = pages[index]
  useBack(Boolean(page) && !cropping && !camera, () => setSelected(null))
  const gallery = (icon) => (
    <label>{icon}<span>{s.gallery}</span><input type="file" accept="image/*" multiple onChange={pick} disabled={busy} /></label>
  )
  return (
    <div className="tool">
      {busy && <p className="note" role="status">{status}</p>}
      {error && <p className="note error" role="alert">{error}</p>}

      {queue[0] && <Cropper key={queue.length} source={queue[0]} auto label={s.use} s={s} onDone={addPage} onCancel={() => setQueue((q) => q.slice(1))} />}
      {!queue[0] && figure && <Cropper key="figure" source={figure} label={s.figure} s={s} onDone={insertFigure} onCancel={() => setFigure(null)} />}

      {recrop && <Cropper key={recrop.id} source={recrop.canvas} initial={recrop.points} label={s.apply} s={s} onDone={applyCrop} onCancel={() => setRecrop(null)} />}
      {camera && <CameraScanner s={s} startMode={camera.mode} lock={Boolean(camera.replace)} count={pages.length} thumb={pages[pages.length - 1]?.url} onCapture={captured} onClose={cameraClosed} />}

      {!cropping && view === 'pages' && !page && (
        <>
          {!pages.length ? (
            <div className="scan-empty">
              <LuScanLine />
              <h3>{s.title}</h3>
              <p>{s.hint}</p>
              <div className="scan-start">
                <button disabled={busy} onClick={() => openCamera()}><LuCamera />{s.camera}</button>
                {gallery(<LuImage />)}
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
                  <button disabled={busy} onClick={() => openCamera()}><LuPlus /><span>{s.add}</span></button>
                  {gallery(<LuImagePlus />)}
                </div>
              </div>
              <div className="scan-actions">
                <button disabled={busy} onClick={scansPdf}><LuFileText />PDF</button>
                <button disabled={busy} onClick={() => scansImages('image/jpeg', 'jpg')}><LuImage />JPG</button>
                <button disabled={busy} onClick={() => scansImages('image/png', 'png')}><LuImage />PNG</button>
                <button disabled={busy} onClick={ocr}><LuScanText />OCR</button>
                <button onClick={() => { setOut(null); setView('doc') }}><LuCheck />{s.document}</button>
              </div>
              <p className="scan-saved">{s.autoSaved}</p>
              <button className="link" disabled={busy} onClick={newScan}>{s.newScan}</button>
            </>
          )}
          {!pages.length && !!history.length && (
            <section>
              <h2>{s.savedScans}</h2>
              <div className="list">
                {history.map((scan) => (
                  <div className="scan-item" key={scan.id}>
                    <button className="grow" onClick={() => openScan(scan)}><b>{scan.name}</b><small>{scan.pages.length} · {new Date(scan.updated).toLocaleString()}</small></button>
                    <button aria-label={`${s.remove} ${scan.name}`} onClick={() => deleteScan(scan)}><LuTrash2 /></button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {!cropping && view === 'pages' && page && (
        <div className="scan-view">
          <div className="scan-top">
            <button onClick={() => window.history.back()}><LuArrowLeft />{s.done}</button>
            <b>{s.page} {index + 1} / {pages.length}</b>
          </div>
          <img className="scan-big" src={page.url} alt={`${s.page} ${index + 1}`} />
          <div className="scan-filters">
            {FILTERS.map((f) => <button key={f} aria-pressed={page.filter === f} disabled={busy} onClick={() => change(page.id, { filter: f })}>{s[f]}</button>)}
          </div>
          <div className="scan-actions">
            <button disabled={busy} onClick={() => startCrop(page)}><LuCrop />{s.crop}</button>
            <button disabled={busy} onClick={() => change(page.id, { turns: (page.turns + 3) % 4 })}><LuRotateCcw />{s.rotateLeft}</button>
            <button disabled={busy} onClick={() => change(page.id, { turns: (page.turns + 1) % 4 })}><LuRotateCw />{s.rotateRight}</button>
            <button disabled={busy} onClick={() => openCamera(page.id)}><LuRefreshCw />{s.retake}</button>
            <button disabled={index === 0 || busy} onClick={() => move(index, -1)}><LuArrowLeft />{s.up}</button>
            <button disabled={index === pages.length - 1 || busy} onClick={() => move(index, 1)}><LuArrowRight />{s.down}</button>
            <button disabled={busy} onClick={() => work(async () => { const canvas = await loadImage(page.blob); window.history.back(); setFigure(canvas) })}><LuImagePlus />{s.picture}</button>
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
      {out && !cropping && [out].flat().map((file) => <Result key={file.name} file={file} p={p} />)}
    </div>
  )
}
