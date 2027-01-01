import { useEffect, useRef, useState } from 'react'
import { detectCorners } from '../utils/ocr/image.js'

export default function Cropper({ source, auto, initial, label, s, onDone, onCancel }) {
  const holder = useRef(null)
  const [points, setPoints] = useState(() => initial || (auto ? detectCorners(source) : [[0.2, 0.2], [0.8, 0.2], [0.8, 0.8], [0.2, 0.8]]))
  useEffect(() => { holder.current.querySelector('.frame').replaceChildren(source) }, [source])
  function drag(i, e) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
    const r = holder.current.getBoundingClientRect()
    const clamp = (v) => Math.min(1, Math.max(0, v))
    const next = [clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height)]
    setPoints((all) => all.map((p, j) => (j === i ? next : p)))
  }
  return (
    <>
      <p className="note">{s.adjust}</p>
      <div className="crop" ref={holder}>
        <div className="frame" />
        <svg viewBox="0 0 1 1" preserveAspectRatio="none"><polygon points={points.join(' ')} /></svg>
        {points.map(([x, y], i) => (
          <span key={i} className="dot" style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
            onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={(e) => drag(i, e)} />
        ))}
      </div>
      <button className="primary" onClick={() => onDone(points)}>{label}</button>
      <button className="link" onClick={onCancel}>{s.cancel}</button>
    </>
  )
}
