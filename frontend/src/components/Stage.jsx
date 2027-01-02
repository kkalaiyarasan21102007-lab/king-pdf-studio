import { useEffect, useRef, useState } from 'react'
import { renderPage } from '../utils/pdf/index.js'

const MIN_W = 0.04, MIN_H = 0.012
const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

// PDF பக்கத்தின் மேல் சாதாரண crop பெட்டி: நடுவில் இழுத்தால் நகரும், மூலை/ஓரத்தை இழுத்தால் அளவு மாறும் (0..1)
export default function Stage({ doc, page, rect, onRect, onError, mode, content }) {
  const holder = useRef(null)
  const canvas = useRef(null)
  const grab = useRef(null)
  const [ratio, setRatio] = useState(0)
  useEffect(() => {
    let live = true
    const off = document.createElement('canvas')
    renderPage(doc, page, off, 1.5).then(() => {
      if (!live) return
      canvas.current.width = off.width; canvas.current.height = off.height
      canvas.current.getContext('2d').drawImage(off, 0, 0)
      setRatio(off.width / off.height)
    }).catch((e) => live && onError(e))
    return () => { live = false }
  }, [doc, page])

  function down(e) {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    grab.current = { side: e.target.dataset.side || 'move', x: e.clientX, y: e.clientY, from: rect }
  }
  function move(e) {
    const g = grab.current
    if (!g) return
    const size = holder.current.getBoundingClientRect()
    const dx = (e.clientX - g.x) / size.width, dy = (e.clientY - g.y) / size.height
    const { x, y, w, h } = g.from
    if (g.side === 'move') return onRect({ x: clamp(x + dx, 0, 1 - w), y: clamp(y + dy, 0, 1 - h), w, h })
    let l = x, t = y, r = x + w, b = y + h
    if (g.side.includes('w')) l = clamp(x + dx, 0, r - MIN_W)
    if (g.side.includes('e')) r = clamp(x + w + dx, l + MIN_W, 1)
    if (g.side.includes('n')) t = clamp(y + dy, 0, b - MIN_H)
    if (g.side.includes('s')) b = clamp(y + h + dy, t + MIN_H, 1)
    onRect({ x: l, y: t, w: r - l, h: b - t })
  }
  const up = () => { grab.current = null }
  // சிறிய பெட்டியில் ஓர handle-கள் நடுவை மறைக்காமல்
  const shown = rect ? HANDLES.filter((s) => !((s === 'n' || s === 's') && (rect.w < 0.15 || rect.h < 0.08)) && !((s === 'e' || s === 'w') && rect.h < 0.06)) : []
  const inside = rect && ratio && content?.((rect.w * ratio) / rect.h)
  return (
    <div className={`stage ${mode || ''}`} ref={holder}>
      <div className="sheet-page">
        <canvas ref={canvas} />
        {rect && !!ratio && (
          <div className="mark" style={{ left: `${rect.x * 100}%`, top: `${rect.y * 100}%`, width: `${rect.w * 100}%`, height: `${rect.h * 100}%` }}
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
            {inside && <img src={inside} alt="" draggable="false" />}
          </div>
        )}
      </div>
      {rect && !!ratio && shown.map((s) => (
        <span key={s} data-side={s} className="grip"
          style={{ left: `${(rect.x + rect.w * (s.includes('w') ? 0 : s.includes('e') ? 1 : 0.5)) * 100}%`, top: `${(rect.y + rect.h * (s.includes('n') ? 0 : s.includes('s') ? 1 : 0.5)) * 100}%` }}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      ))}
    </div>
  )
}
