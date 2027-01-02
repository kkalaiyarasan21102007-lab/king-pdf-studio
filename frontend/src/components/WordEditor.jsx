import { useEffect, useRef, useState } from 'react'
import { renderPage } from '../utils/pdf/index.js'
import { colorsOf, pageWords, textBox } from '../utils/pdf/words.js'
import { recognizeWords } from '../utils/ocr/recognize.js'

const percent = (b) => ({ left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%` })

// பக்கத்தில் ஒரு சொல்/எண்ணைத் தொட்டு நீக்குதல் அல்லது மாற்றுதல்
export default function WordEditor({ doc, page, changes, onChanges, onError, e }) {
  const canvas = useRef(null)
  const input = useRef(null)
  const [words, setWords] = useState(null)
  const [active, setActive] = useState('')
  const [zoom, setZoom] = useState(false)
  const [reading, setReading] = useState('')
  const [failed, setFailed] = useState('')
  const scanned = useRef({}) // OCR செய்த பக்கங்கள்
  const shownPage = useRef(page)
  shownPage.current = page
  useEffect(() => {
    let live = true
    const off = document.createElement('canvas')
    setWords(null); setActive(''); setFailed('')
    Promise.all([renderPage(doc, page, off, 2), pageWords(doc, page)]).then(([, found]) => {
      if (!live) return
      canvas.current.width = off.width; canvas.current.height = off.height
      canvas.current.getContext('2d', { willReadFrequently: true }).drawImage(off, 0, 0)
      setWords(found.length ? found : scanned.current[page] || found)
    }).catch((err) => live && onError(err))
    return () => { live = false }
  }, [doc, page])
  useEffect(() => { scanned.current = {} }, [doc])
  // scan செய்த பக்கம்: சொற்களை OCR மூலம் கண்டுபிடித்தல்
  async function read() {
    const at = page
    setFailed(''); setReading(e.reading.replace('{n}', 0))
    try {
      const found = await recognizeWords(canvas.current, at, (n) => setReading(e.reading.replace('{n}', n)))
      scanned.current[at] = found
      if (shownPage.current === at) { setWords(found); if (!found.length) setFailed(e.noWords) }
    } catch { setFailed(e.ocrFail) }
    setReading('')
  }
  const current = changes.find((c) => c.id === active)
  useEffect(() => { if (active) input.current?.focus({ preventScroll: true }) }, [active])

  // விரல் சற்று விலகினாலும் அருகில் உள்ள சொல்லை எடுத்தல்
  function tap(ev) {
    const size = ev.currentTarget.getBoundingClientRect()
    const px = ev.clientX - size.left, py = ev.clientY - size.top
    let best = null, near = 18
    for (const w of words || []) {
      const dx = Math.max(w.x * size.width - px, 0, px - (w.x + w.w) * size.width)
      const dy = Math.max(w.y * size.height - py, 0, py - (w.y + w.h) * size.height)
      const d = Math.hypot(dx, dy)
      if (d < near) { near = d; best = w }
    }
    if (!best) return setActive('')
    if (!changes.some((c) => c.id === best.id)) onChanges([...changes, { ...best, ...colorsOf(canvas.current, best), text: best.old }])
    setActive(best.id)
  }
  const write = (text) => onChanges(changes.map((c) => (c.id === active ? { ...c, text } : c)))
  const revert = () => { onChanges(changes.filter((c) => c.id !== active)); setActive('') }

  return (
    <>
      <small>{words && !words.length ? e.noText : e.tapWord}</small>
      {words && !words.length && <button type="button" className="primary" disabled={!!reading} onClick={read}>{reading || e.readWords}</button>}
      {failed && <p className="note error" role="alert">{failed}</p>}
      <button type="button" className="link" aria-pressed={zoom} onClick={() => setZoom(!zoom)}>{zoom ? e.zoomOut : e.zoomIn}</button>
      <div className={zoom ? 'words zoom' : 'words'}>
        <div className="sheet-page" onClick={tap}>
          <canvas ref={canvas} />
          {changes.filter((c) => c.page === page).map((c) => {
            const next = c.text && textBox(c)
            return (
              <span key={c.id}>
                <i style={{ ...percent(c), background: `rgb(${c.bg})` }} />
                {next && <img src={next.png} alt="" style={percent(next.box)} />}
                {c.id === active && <b style={percent(c)} />}
              </span>
            )
          })}
        </div>
      </div>
      {current && (
        <div className="word-bar">
          <small>{current.old} →</small>
          <input ref={input} className="field" value={current.text} maxLength={200} aria-label={e.newText} placeholder={e.newText} onChange={(ev) => write(ev.target.value)} />
          <div className="bar">
            <button type="button" onClick={() => write('')}>{e.removeWord}</button>
            <button type="button" onClick={revert}>{e.revert}</button>
            <button type="button" onClick={() => setActive('')}>{e.done}</button>
          </div>
        </div>
      )}
    </>
  )
}
