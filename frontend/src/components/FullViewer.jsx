import { useEffect, useRef, useState } from 'react'
import { LuArrowLeft, LuChevronLeft, LuChevronRight, LuMoon, LuShare2 } from 'react-icons/lu'
import { renderPage } from '../utils/pdf/index.js'
import { isNative, saveNative } from '../services/native.js'
import { useBack } from '../hooks.js'

const REST = { k: 1, x: 0, y: 0 }

// முழுத்திரை PDF: ஒரு பக்கம் = ஒரு படம். Swipe, இரண்டு விரல் zoom, double tap
export default function FullViewer({ doc, file, p, start, onClose, onError }) {
  const key = `pdfpage:${file.name}:${file.size}`
  const [page, setPage] = useState(() => { if (start) return start; try { return Math.min(doc.numPages, Number(localStorage.getItem(key)) || 1) } catch { return 1 } })
  const [view, setView] = useState(REST)
  const [night, setNight] = useState(false)
  const holder = useRef(null)
  const touches = useRef(new Map())
  const gesture = useRef(null)
  const lastTap = useRef(0)
  useBack(true, onClose)
  useEffect(() => {
    let live = true
    const canvas = document.createElement('canvas')
    setView(REST)
    try { localStorage.setItem(key, page) } catch { /* storage இல்லை */ }
    renderPage(doc, page, canvas, 2.5).then(() => { if (live) holder.current.replaceChildren(canvas) }).catch((e) => live && onError(e))
    return () => { live = false }
  }, [doc, page])

  const turn = (d) => setPage((n) => Math.min(doc.numPages, Math.max(1, n + d)))
  const points = () => [...touches.current.values()]
  const spread = ([a, b]) => Math.hypot(a.x - b.x, a.y - b.y)
  const begin = () => {
    const all = points()
    gesture.current = all.length ? { from: { ...all[0] }, dist: all.length > 1 ? spread(all) : 0, view, pinched: all.length > 1 || Boolean(gesture.current?.pinched) } : null
  }
  function down(e) {
    e.currentTarget.setPointerCapture(e.pointerId)
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    begin()
  }
  function move(e) {
    if (!touches.current.has(e.pointerId)) return
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const g = gesture.current, all = points()
    const limit = (v, k, size) => Math.max(-((k - 1) * size) / 2, Math.min(((k - 1) * size) / 2, v))
    const box = e.currentTarget.getBoundingClientRect()
    if (all.length > 1 && g.dist) {
      const k = Math.min(5, Math.max(1, (g.view.k * spread(all)) / g.dist))
      setView({ k, x: limit(g.view.x, k, box.width), y: limit(g.view.y, k, box.height) })
    } else if (g.view.k > 1) {
      setView({ k: g.view.k, x: limit(g.view.x + all[0].x - g.from.x, g.view.k, box.width), y: limit(g.view.y + all[0].y - g.from.y, g.view.k, box.height) })
    }
  }
  function up(e) {
    const at = touches.current.get(e.pointerId)
    if (!at) return
    touches.current.delete(e.pointerId)
    const g = gesture.current
    if (touches.current.size) return begin()
    gesture.current = null
    if (g.pinched) return
    const dx = at.x - g.from.x, dy = at.y - g.from.y
    if (Math.hypot(dx, dy) < 10) {
      if (e.timeStamp - lastTap.current < 300) setView((v) => (v.k > 1 ? REST : { ...REST, k: 2.5 }))
      lastTap.current = e.timeStamp
    } else if (g.view.k === 1 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) turn(dx < 0 ? 1 : -1)
  }
  async function share() {
    try {
      if (isNative) await saveNative(file)
      else if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] })
      else onError(new Error(p.noShare))
    } catch (e) { if (e.name !== 'AbortError') onError(e) }
  }
  return (
    <div className={night ? 'full night' : 'full'} role="dialog" aria-modal="true" aria-label={file.name}>
      <div className="full-bar">
        <button aria-label={p.close} onClick={() => window.history.back()}><LuArrowLeft /></button>
        <b>{file.name}</b>
        <button aria-label={p.night} aria-pressed={night} onClick={() => setNight(!night)}><LuMoon /></button>
        <button aria-label={p.share} onClick={share}><LuShare2 /></button>
      </div>
      <div className="full-stage" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <div ref={holder} style={{ transform: `translate(${view.x}px,${view.y}px) scale(${view.k})` }} />
      </div>
      <div className="full-bar">
        <button aria-label={p.prev} disabled={page === 1} onClick={() => turn(-1)}><LuChevronLeft /></button>
        <input type="range" min="1" max={doc.numPages} value={page} aria-label={p.page} onChange={(e) => setPage(Number(e.target.value))} />
        <span>{page} / {doc.numPages}</span>
        <button aria-label={p.next} disabled={page === doc.numPages} onClick={() => turn(1)}><LuChevronRight /></button>
      </div>
    </div>
  )
}
