import { useEffect, useRef } from 'react'
import { renderPage } from '../utils/pdf/index.js'

// PDF பக்கத்தைக் காட்டி, அதன் மேல் செவ்வகம் வரைய (0..1 அளவுகளில்)
export default function Stage({ doc, page, rect, onRect, onError }) {
  const canvas = useRef(null)
  const origin = useRef(null)
  useEffect(() => {
    let live = true
    const off = document.createElement('canvas')
    renderPage(doc, page, off, 1.5).then(() => {
      if (!live) return
      canvas.current.width = off.width; canvas.current.height = off.height
      canvas.current.getContext('2d').drawImage(off, 0, 0)
    }).catch((e) => live && onError(e))
    return () => { live = false }
  }, [doc, page])
  const point = (e) => {
    const box = e.currentTarget.getBoundingClientRect()
    const clamp = (n) => Math.min(1, Math.max(0, n))
    return [clamp((e.clientX - box.left) / box.width), clamp((e.clientY - box.top) / box.height)]
  }
  function move(e) {
    if (!origin.current) return
    const [a, b] = origin.current, [c, d] = point(e)
    onRect({ x: Math.min(a, c), y: Math.min(b, d), w: Math.abs(c - a), h: Math.abs(d - b) })
  }
  return (
    <div className="stage" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); origin.current = point(e); onRect(null) }}
      onPointerMove={move} onPointerUp={() => { origin.current = null }} onPointerCancel={() => { origin.current = null }}>
      <canvas ref={canvas} />
      {rect && <span className="mark" style={{ left: `${rect.x * 100}%`, top: `${rect.y * 100}%`, width: `${rect.w * 100}%`, height: `${rect.h * 100}%` }} />}
    </div>
  )
}
