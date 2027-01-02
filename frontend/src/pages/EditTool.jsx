import { useEffect, useRef, useState } from 'react'
import { LuArrowLeft, LuArrowRight } from 'react-icons/lu'
import * as edit from '../utils/pdf/edit.js'
import { MAX_BYTES, openPdf, renderPage } from '../utils/pdf/index.js'
import Result from '../components/Result.jsx'
import Stage from '../components/Stage.jsx'
import Preview from '../components/Preview.jsx'
import WordEditor from '../components/WordEditor.jsx'
import SignPad from '../components/SignPad.jsx'

const AREA = ['Signature', 'Add Image', 'Edit Text', 'Annotate', 'Highlight', 'Crop']
const GRID = ['Delete Pages', 'Rotate', 'Rearrange']
// Crop பெட்டி தொடங்கும் இடம்
const START = {
  Crop: { x: 0.05, y: 0.05, w: 0.9, h: 0.9 }, Signature: { x: 0.52, y: 0.78, w: 0.4, h: 0.1 },
  'Add Image': { x: 0.25, y: 0.35, w: 0.5, h: 0.3 }, 'Edit Text': { x: 0.15, y: 0.4, w: 0.7, h: 0.08 },
  Annotate: { x: 0.15, y: 0.4, w: 0.7, h: 0.08 }, Highlight: { x: 0.1, y: 0.3, w: 0.8, h: 0.035 },
}

async function toCanvas(file) {
  const img = await createImageBitmap(file)
  const k = Math.min(1, 2000 / Math.max(img.width, img.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.width * k); canvas.height = Math.round(img.height * k)
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
  img.close()
  return canvas
}
function jpegOf(canvas) {
  const ctx = canvas.getContext('2d')
  ctx.globalCompositeOperation = 'destination-over'
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.9)
}
// Canvas-ல் எழுத்து வரைவதால் தமிழ் சரியாக வரும். shape = பெட்டியின் அகலம்/உயரம்
function textImage(text, { shape, background, color = '#000' }) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  const size = 64, font = `${size}px 'Noto Sans Tamil', system-ui, sans-serif`
  const lines = text.split('\n')
  ctx.font = font
  const wide = Math.ceil(Math.max(...lines.map((l) => ctx.measureText(l).width))) + 24
  const tall = Math.ceil(lines.length * size * 1.4) + 16
  canvas.width = shape ? Math.max(wide, Math.round(tall * shape)) : wide
  canvas.height = shape ? Math.max(tall, Math.round(wide / shape)) : tall
  if (background) { ctx.fillStyle = background; ctx.fillRect(0, 0, canvas.width, canvas.height) }
  ctx.font = font; ctx.fillStyle = color; ctx.textBaseline = 'middle'
  const top = (canvas.height - lines.length * size * 1.4) / 2
  lines.forEach((l, i) => ctx.fillText(l, 12, top + (i + 0.5) * size * 1.4))
  return canvas.toDataURL('image/png')
}

// ஒவ்வொரு step-ம் browser history-ல் ஒரு பதிவு; அதனால் Android back ஒரு step பின்னால் போகும்
function useSteps(onExit) {
  const [step, setStep] = useState(() => window.history.state?.edit || 1)
  const exit = useRef(onExit)
  const shown = useRef(step)
  exit.current = onExit
  shown.current = step
  useEffect(() => {
    if (!window.history.state?.edit) window.history.pushState({ edit: 1 }, '')
    const onPop = (ev) => {
      if (ev.state?.overlay) return
      if (!ev.state?.edit) return exit.current()
      if (ev.state.edit !== shown.current) window.scrollTo(0, 0) // முழுத்திரையை மூடும்போது scroll அப்படியே இருக்க
      setStep(ev.state.edit)
    }
    window.addEventListener('popstate', onPop)
    return () => {
      window.removeEventListener('popstate', onPop)
      const depth = window.history.state?.edit
      if (depth) window.history.go(-depth) // bottom menu மூலம் வெளியேறினால்
    }
  }, [])
  const next = (n) => { window.history.pushState({ edit: n }, ''); setStep(n); window.scrollTo(0, 0) }
  return [step, next]
}

export default function EditTool({ name, e, p, onExit }) {
  const [step, goStep] = useSteps(onExit)
  const [files, setFiles] = useState([])
  const [doc, setDoc] = useState(null)
  const [page, setPage] = useState(1)
  const [rect, setRect] = useState(null)
  const [pages, setPages] = useState([])
  const [images, setImages] = useState([])
  const [sign, setSign] = useState('')
  const [changes, setChanges] = useState([]) // Edit Text: தொட்டு மாற்றிய சொற்கள்
  const [boxMode, setBoxMode] = useState(false)
  const [form, setForm] = useState({ ranges: '', password: '', text: '', opacity: 0.25, size: 'A4', level: 'balanced', kind: 'highlight', all: true, position: 'bc', start: '1', total: false })
  const [result, setResult] = useState(null)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const busy = status !== ''
  const merge = name === 'Merge PDF', locked = name === 'Remove Password'
  const set = (key) => (ev) => { setForm({ ...form, [key]: ev.target.type === 'checkbox' ? ev.target.checked : ev.target.value }); setResult(null) }
  const explain = (err) => e.errors[err.message] || (err.name === 'PasswordException' ? (locked ? e.errors.PASS : e.errors.LOCKED) : `${p.broken} (${err.message})`)

  async function pickPdf(ev) {
    const list = [...ev.target.files]
    ev.target.value = ''
    if (!list.length) return
    setError(''); setResult(null); setDoc(null); setFiles([]); setPages([]); setRect(START[name] || null); setPage(1); setChanges([]); setBoxMode(false)
    if (!list.every((f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name))) return setError(p.badType)
    const all = merge ? [...files, ...list] : list
    if (all.reduce((n, f) => n + f.size, 0) > MAX_BYTES) return setError(p.big)
    setFiles(all)
    if (merge) return
    if (locked) return goStep(2)
    setStatus(p.working)
    try {
      const opened = await openPdf(all[0])
      setDoc(opened)
      if (GRID.includes(name)) {
        const list = [], canvas = document.createElement('canvas')
        for (let i = 1; i <= opened.numPages; i++) {
          await renderPage(opened, i, canvas, 0.3)
          list.push({ index: i - 1, turn: 0, on: false, thumb: canvas.toDataURL('image/jpeg', 0.7) })
        }
        setPages(list)
      }
      goStep(2)
    } catch (err) { setError(explain(err)) }
    setStatus('')
  }
  async function pickImages(ev) {
    const list = [...ev.target.files]
    ev.target.value = ''
    setError(''); setResult(null)
    try {
      if (!list.every((f) => f.type.startsWith('image/'))) throw new Error('NEED')
      const done = []
      for (const file of list) {
        const canvas = await toCanvas(file)
        done.push(name === 'Add Image' ? { name: file.name, png: canvas.toDataURL('image/png'), shape: canvas.width / canvas.height } : { name: file.name, bytes: jpegOf(canvas) })
      }
      setImages(done)
    } catch (err) { setError(explain(err)) }
  }

  function toggle(i) { setResult(null); setPages(pages.map((pg, n) => (n === i ? { ...pg, on: !pg.on } : pg))) }
  function move(i, step) {
    const next = [...pages]
    ;[next[i], next[i + step]] = [next[i + step], next[i]]
    setPages(next); setResult(null)
  }

  async function run() {
    const file = files[0]
    const progress = (i, n) => setStatus(`${p.working} ${i}/${n}`)
    const area = () => { if (!rect || rect.w < 0.02 || rect.h < 0.005) throw new Error('AREA'); return rect }
    const need = (value) => { if (!value) throw new Error('NEED'); return value }
    const shape = async () => {
      const view = (await doc.getPage(page)).getViewport({ scale: 1 })
      return (area().w * view.width) / (rect.h * view.height)
    }
    // படத்தின் விகிதம் மாறாமல் பெட்டிக்குள் பொருத்துதல்
    const fit = async (ratio) => {
      const box = await shape()
      return box > ratio ? { ...rect, w: rect.w * ratio / box } : { ...rect, h: rect.h * box / ratio }
    }
    const jobs = {
      'Merge PDF': () => edit.merge(files),
      'Page Numbers': () => edit.pageNumbers(file, form),
      'Split PDF': () => edit.split(file, form.ranges),
      'Add from Gallery': () => edit.addImages(file, need(images.length && images)),
      'Page Size': () => edit.pageSize(file, form.size, progress),
      Rotate: () => edit.arrange(file, pages.map((pg) => ({ index: pg.index, turn: pg.on || !pages.some((x) => x.on) ? 90 : 0 }))),
      'Delete Pages': () => { need(pages.some((x) => x.on)); return edit.arrange(file, pages.filter((pg) => !pg.on)) },
      Rearrange: () => edit.arrange(file, pages),
      'Add Password': () => edit.addPassword(file, form.password),
      'Remove Password': () => edit.removePassword(file, need(form.password), progress),
      Signature: async () => { need(sign); return edit.stampImage(file, page - 1, await fit(600 / 220), sign) },
      'Add Image': async () => { const image = need(images[0]); return edit.stampImage(file, page - 1, await fit(image.shape), image.png) },
      'Edit Text': async () => (!boxMode ? edit.replaceWords(file, changes) : edit.stampImage(file, page - 1, area(), textImage(need(form.text.trim()), { shape: await shape(), background: '#fff' }))),
      Annotate: async () => edit.stampImage(file, page - 1, area(), textImage(need(form.text.trim()), { shape: await shape(), background: '#fff3a3' })),
      Highlight: () => edit.mark(file, page - 1, area(), form.kind),
      Crop: () => edit.crop(file, area(), form.all ? null : page - 1),
      Watermark: () => edit.watermark(file, textImage(need(form.text.trim()), { color: '#555' }), Number(form.opacity)),
      Compress: () => edit.compress(file, form.level, progress),
    }
    setError(''); setResult(null); setStatus(p.working)
    try { setResult(await jobs[name]()); goStep(3) } catch (err) { setError(explain(err)) }
    setStatus('')
  }

  const warn = ['Page Size', 'Compress', 'Remove Password'].includes(name) ? e.imageWarn : name === 'Edit Text' ? e.coverWarn : name === 'Crop' ? e.cropWarn : ''
  const view = step === 3 && !result ? 2 : step === 2 && !files.length ? 1 : step
  // பெட்டிக்குள் என்ன வரும் என்பதைக் காட்டுதல்
  const content = (shape) => {
    if (name === 'Signature') return sign
    if (name === 'Add Image') return images[0]?.png
    const text = form.text.trim()
    return text && (name === 'Edit Text' || name === 'Annotate') ? textImage(text, { shape, background: name === 'Edit Text' ? '#fff' : '#fff3a3' }) : ''
  }
  return (
    <div className="tool">
      <ol className="steps">{e.steps.map((label, i) => <li key={label} className={view === i + 1 ? 'on' : view > i + 1 ? 'done' : ''}><span>{i + 1}</span>{label}</li>)}</ol>

      <div className="step" hidden={view !== 1}>
        <label className="drop">{merge ? e.choosePdfs : e.choosePdf}
          <input type="file" accept="application/pdf,.pdf" multiple={merge} onChange={pickPdf} disabled={busy} />
        </label>
        {!!files.length && <ul>{files.map((f, i) => <li key={i}>{f.name}</li>)}</ul>}
        {busy && view === 1 && <p className="note" role="status">{status}</p>}
        {!!files.length && (merge || locked || doc) && <button className="primary" disabled={busy} onClick={() => goStep(2)}>{e.next}</button>}
      </div>

      <div className="step" hidden={view !== 2}>
      {!!files.length && <small className="filename">{files.map((f) => f.name).join(', ')}</small>}
      {warn && <small>{warn}</small>}

      {name === 'Page Numbers' && <>
        <label>{e.position}
          <select className="field" value={form.position} onChange={set('position')}>
            {['bc', 'br', 'tr'].map((key) => <option key={key} value={key}>{e.positions[key]}</option>)}
          </select>
        </label>
        <label>{e.startAt}<input className="field" type="number" min="0" inputMode="numeric" value={form.start} onChange={set('start')} /></label>
        <label className="row check"><input type="checkbox" checked={form.total} onChange={set('total')} /> {e.withTotal}</label>
      </>}

      {(name === 'Add from Gallery' || name === 'Add Image') && <>
        <label className="drop">{name === 'Add Image' ? e.chooseImage : e.chooseImages}
          <input type="file" accept="image/*" multiple={name !== 'Add Image'} onChange={pickImages} />
        </label>
        {!!images.length && <ul>{images.map((f, i) => <li key={i}>{f.name}</li>)}</ul>}
      </>}
      {name === 'Split PDF' && <input className="field" value={form.ranges} placeholder={e.ranges} aria-label={e.ranges} onChange={set('ranges')} />}
      {name.endsWith('Password') && <input className="field" type="password" value={form.password} placeholder={e.password} aria-label={e.password} autoComplete="new-password" onChange={set('password')} />}
      {name === 'Edit Text' && <div className="bar">{[false, true].map((b) => <button type="button" key={String(b)} className={boxMode === b ? 'on' : ''} aria-pressed={boxMode === b} onClick={() => { setBoxMode(b); setResult(null) }}>{b ? e.boxMode : e.wordMode}</button>)}</div>}
      {(['Annotate', 'Watermark'].includes(name) || (name === 'Edit Text' && boxMode)) && <textarea rows="3" maxLength="500" value={form.text} placeholder={e.text} aria-label={e.text} onChange={set('text')} />}
      {name === 'Watermark' && <label className="check">{e.opacity}<input type="range" min="0.1" max="0.8" step="0.05" value={form.opacity} onChange={set('opacity')} /></label>}
      {name === 'Page Size' && <label className="check">{e.size}<select value={form.size} onChange={set('size')}>{Object.keys(edit.SIZES).map((s) => <option key={s}>{s}</option>)}</select></label>}
      {name === 'Compress' && <label className="check">{e.level}<select value={form.level} onChange={set('level')}><option value="balanced">{e.balanced}</option><option value="small">{e.small}</option></select></label>}
      {name === 'Highlight' && <label className="check"><select value={form.kind} onChange={set('kind')}><option value="highlight">{e.highlight}</option><option value="underline">{e.underline}</option></select></label>}
      {name === 'Signature' && <SignPad e={e} onChange={(v) => { setSign(v); setResult(null) }} />}
      {name === 'Crop' && <label className="check"><input type="checkbox" checked={form.all} onChange={set('all')} /> {e.allPages}</label>}

      {doc && AREA.includes(name) && <>
        {!(name === 'Edit Text' && !boxMode) && <small>{e.drag}</small>}
        <div className="pager">
          <button disabled={page === 1} onClick={() => { setPage(page - 1); setResult(null) }}>{p.prev}</button>
          <span>{p.page} {page} / {doc.numPages}</span>
          <button disabled={page === doc.numPages} onClick={() => { setPage(page + 1); setResult(null) }}>{p.next}</button>
        </div>
        {name === 'Edit Text' && !boxMode
          ? <WordEditor doc={doc} page={page} changes={changes} e={e} onChanges={(list) => { setChanges(list); setResult(null) }} onError={(err) => setError(explain(err))} />
          : <Stage doc={doc} page={page} rect={rect} mode={name === 'Highlight' ? form.kind : name === 'Crop' ? 'cut' : ''} content={content} onRect={(r) => { setRect(r); setResult(null) }} onError={(err) => setError(explain(err))} />}
      </>}

      {!!pages.length && <>
        <small>{name === 'Delete Pages' ? e.selectDelete : name === 'Rotate' ? e.selectRotate : e.reorder}</small>
        <div className="thumbs">
          {pages.map((pg, i) => (
            <div key={pg.index} className={pg.on ? 'thumb on' : 'thumb'}>
              <button className="pic" disabled={name === 'Rearrange'} aria-pressed={pg.on} onClick={() => toggle(i)}><img src={pg.thumb} alt={`${p.page} ${pg.index + 1}`} /></button>
              <small>{pg.index + 1}</small>
              {name === 'Rearrange' && <div>
                <button disabled={i === 0} aria-label={e.moveBack} onClick={() => move(i, -1)}><LuArrowLeft /></button>
                <button disabled={i === pages.length - 1} aria-label={e.moveNext} onClick={() => move(i, 1)}><LuArrowRight /></button>
              </div>}
            </div>
          ))}
        </div>
      </>}

      <button className="primary" disabled={busy || !files.length} onClick={run}>{e.preview}</button>
      {busy && view === 2 && <p className="note" role="status">{status}</p>}
      </div>

      {error && <p className="note error" role="alert">{error}</p>}

      {view === 3 && <div className="step">
        <Preview file={result} password={name === 'Add Password' ? form.password : undefined} p={p} e={e} />
        <Result file={result} p={p} keep={name !== 'Remove Password'} />
        <button className="link" onClick={() => window.history.back()}>{e.change}</button>
      </div>}
    </div>
  )
}
