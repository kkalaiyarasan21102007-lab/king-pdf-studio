import { useRef } from 'react'

export default function SignPad({ onChange, e }) {
  const canvas = useRef(null)
  const drawing = useRef(false)
  const point = (ev) => {
    const box = canvas.current.getBoundingClientRect()
    return [(ev.clientX - box.left) * (canvas.current.width / box.width), (ev.clientY - box.top) * (canvas.current.height / box.height)]
  }
  function down(ev) {
    ev.currentTarget.setPointerCapture(ev.pointerId)
    drawing.current = true
    const ctx = canvas.current.getContext('2d')
    ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.strokeStyle = '#0b2e6f'
    ctx.beginPath(); ctx.moveTo(...point(ev))
  }
  function move(ev) {
    if (!drawing.current) return
    const ctx = canvas.current.getContext('2d')
    ctx.lineTo(...point(ev)); ctx.stroke()
  }
  function up() {
    if (!drawing.current) return
    drawing.current = false
    onChange(canvas.current.toDataURL('image/png'))
  }
  return (
    <>
      <small>{e.sign}</small>
      <canvas ref={canvas} className="pad" width="600" height="220" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      <button className="link" onClick={() => { canvas.current.getContext('2d').clearRect(0, 0, 600, 220); onChange('') }}>{e.wipe}</button>
    </>
  )
}
