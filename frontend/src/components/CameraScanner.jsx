import { useEffect, useRef, useState } from 'react'
import { LuX, LuZap, LuZapOff, LuBookOpen, LuFileText, LuSettings, LuCameraOff } from 'react-icons/lu'
import { findQuad } from '../utils/ocr/image.js'
import { askCamera, openSettings } from '../services/camera.js'
import { isNative } from '../services/native.js'
import { useBack } from '../hooks.js'

const FULL = [[0, 0], [1, 0], [1, 1], [0, 1]]
const STEADY_TICKS = 5 // 220ms x 5 ≈ 1 விநாடி அசையாமல் இருந்தால் தானாகப் படம்

function draw(source, sx, sy, sw, sh, max) {
  const k = Math.min(1, max / Math.max(sw, sh))
  const c = document.createElement('canvas')
  c.width = Math.round(sw * k); c.height = Math.round(sh * k)
  c.getContext('2d', { willReadFrequently: true }).drawImage(source, sx, sy, sw, sh, 0, 0, c.width, c.height)
  return c
}
// 24x24 சாம்பல் "கைரேகை": அசைவு, வெளிச்சம், பக்கம் மாறியதா என அறிய
function signature(canvas) {
  const s = draw(canvas, 0, 0, canvas.width, canvas.height, 24)
  const d = s.getContext('2d').getImageData(0, 0, s.width, s.height).data
  const out = []
  for (let i = 0; i < d.length; i += 4) out.push((d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8)
  return out
}
const mean = (a) => a.reduce((n, v) => n + v, 0) / a.length
const diff = (a, b) => (!a || !b || a.length !== b.length ? 255 : mean(a.map((v, i) => Math.abs(v - b[i]))))
const moved = (a, b) => Math.max(...a.map(([x, y], i) => Math.hypot(x - b[i][0], y - b[i][1])))
// புத்தக வழிகாட்டிச் சட்டம் (video pixel-களில்): இரண்டு பக்கங்கள் ≈ 1.41 : 1
function guide(w, h) {
  let gw = w * 0.94, gh = gw / 1.41
  if (gh > h * 0.9) { gh = h * 0.9; gw = gh * 1.41 }
  return { x: (w - gw) / 2, y: (h - gh) / 2, w: gw, h: gh }
}

export default function CameraScanner({ s, startMode, count, thumb, onCapture, onClose }) {
  const video = useRef(null)
  const stream = useRef(null)
  const shooting = useRef(false)
  const state = useRef({ sig: null, quad: null, steady: 0, armed: true, shot: null })
  const [status, setStatus] = useState('starting') // starting | live | denied | error
  const [attempt, setAttempt] = useState(0)
  const [mode, setMode] = useState(startMode)
  const [auto, setAuto] = useState(true)
  const [flash, setFlash] = useState('off')
  const [hasTorch, setHasTorch] = useState(false)
  const [size, setSize] = useState({ w: 3, h: 4 })
  const [quad, setQuad] = useState(null)
  const [progress, setProgress] = useState(0)
  const [busy, setBusy] = useState(false)
  useBack(true, onClose)
  const close = () => window.history.back()

  const torch = (on) => stream.current?.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: on }] }).catch(() => {})

  useEffect(() => {
    let live = true
    const stop = () => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null }
    async function start() {
      stop()
      setStatus('starting')
      try {
        if (!(await askCamera())) return live && setStatus('denied')
        const media = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 2560 }, height: { ideal: 1920 } } })
        if (!live) return media.getTracks().forEach((t) => t.stop())
        stream.current = media
        video.current.srcObject = media
        await video.current.play()
        setHasTorch(Boolean(media.getVideoTracks()[0].getCapabilities?.().torch))
        if (live) setStatus('live')
      } catch (e) {
        if (live) setStatus(e.name === 'NotAllowedError' ? 'denied' : 'error')
      }
    }
    // Background-க்குப் போனால் camera-வை விடு; திரும்பினால் (Settings-லிருந்தும்) மீண்டும் தொடங்கு
    const onVisible = () => (document.hidden ? stop() : !stream.current && setAttempt((n) => n + 1))
    document.addEventListener('visibilitychange', onVisible)
    start()
    return () => { live = false; document.removeEventListener('visibilitychange', onVisible); stop() }
  }, [attempt])

  useEffect(() => { if (status === 'live' && hasTorch) torch(flash === 'on') }, [flash, status, hasTorch])

  async function still() {
    const v = video.current
    const track = stream.current.getVideoTracks()[0]
    // கிடைத்தால் முழுத் தெளிவு photo; இல்லையென்றால் preview frame
    if (window.ImageCapture) {
      try {
        const blob = await Promise.race([new window.ImageCapture(track).takePhoto(), new Promise((_, no) => setTimeout(no, 3000))])
        const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' })
        if ((bmp.width > bmp.height) === (v.videoWidth > v.videoHeight)) return { image: bmp, w: bmp.width, h: bmp.height }
      } catch { /* preview frame பயன்படும் */ }
    }
    return { image: v, w: v.videoWidth, h: v.videoHeight }
  }

  async function shoot() {
    if (shooting.current || status !== 'live') return
    shooting.current = true; setBusy(true)
    state.current.armed = false
    state.current.shot = state.current.sig
    try {
      const { image, w, h } = await still()
      let shots
      if (mode === 'book') {
        // Preview என்பது photo-வின் நடுப்பகுதி என்று கொண்டு வழிகாட்டிச் சட்டத்தைப் பொருத்துகிறோம்
        const vw = video.current.videoWidth, vh = video.current.videoHeight
        const k = Math.min(w / vw, h / vh), g = guide(vw, vh)
        const x = (w - vw * k) / 2 + g.x * k, y = (h - vh * k) / 2 + g.y * k
        shots = [0, 1].map((side) => {
          const raw = draw(image, x + (side * g.w * k) / 2, y, (g.w * k) / 2, g.h * k, 2000)
          return { raw, points: findQuad(raw, 0.5) || FULL }
        })
      } else {
        const raw = draw(image, 0, 0, w, h, 2000)
        shots = [{ raw, points: findQuad(raw) || FULL }]
      }
      navigator.vibrate?.(40)
      await onCapture(shots)
    } catch {
      setStatus('error')
    }
    shooting.current = false; setBusy(false)
  }
  const shootRef = useRef(shoot)
  shootRef.current = shoot

  useEffect(() => {
    if (status !== 'live') return
    const st = state.current
    st.steady = 0
    const timer = setInterval(() => {
      const v = video.current
      if (shooting.current || !v.videoWidth) return
      setSize((old) => (old.w === v.videoWidth && old.h === v.videoHeight ? old : { w: v.videoWidth, h: v.videoHeight }))
      const small = draw(v, 0, 0, v.videoWidth, v.videoHeight, 320)
      const found = mode === 'single' ? findQuad(small) : null
      setQuad(found)
      let area = small
      if (mode === 'book') {
        const g = guide(small.width, small.height)
        area = draw(small, g.x, g.y, g.w, g.h, 320)
      }
      const sig = signature(area)
      const light = mean(sig)
      if (flash === 'auto' && hasTorch && light < 70) torch(true)
      if (!st.armed && diff(sig, st.shot) > 12) st.armed = true
      // தாள் போலத் தெரிகிறதா: single-ல் நான்கு மூலைகள்; book-ல் வெளிச்சமும் எழுத்து வேறுபாடும்
      const ready = mode === 'single' ? found && st.quad && moved(found, st.quad) < 0.02 : light > 90 && mean(sig.map((x) => Math.abs(x - light))) > 6
      st.steady = auto && st.armed && ready && diff(sig, st.sig) < 7 ? st.steady + 1 : 0
      st.sig = sig
      st.quad = found
      setProgress(Math.min(1, st.steady / STEADY_TICKS))
      if (st.steady >= STEADY_TICKS) { st.steady = 0; shootRef.current() }
    }, 220)
    return () => clearInterval(timer)
  }, [status, mode, auto, flash, hasTorch])

  const g = guide(size.w, size.h)
  const nextFlash = { off: 'on', on: 'auto', auto: 'off' }
  return (
    <div className="cam" role="dialog" aria-modal="true" aria-label={s.camera}>
      <div className="cam-top">
        <button aria-label={s.close} onClick={close}><LuX /></button>
        <div className="cam-modes">
          <button aria-pressed={mode === 'single'} onClick={() => setMode('single')}><LuFileText />{s.single}</button>
          <button aria-pressed={mode === 'book'} onClick={() => setMode('book')}><LuBookOpen />{s.book}</button>
        </div>
        <button className="cam-flash" disabled={!hasTorch} aria-label={`${s.flash}: ${s[flash]}`} onClick={() => setFlash(nextFlash[flash])}>
          {flash === 'off' ? <LuZapOff /> : <LuZap />}<small>{s[flash]}</small>
        </button>
      </div>

      <div className="cam-stage">
        <video ref={video} muted playsInline />
        {status === 'live' && (
          <svg viewBox={`0 0 ${size.w} ${size.h}`} preserveAspectRatio="xMidYMid meet">
            {mode === 'single' && quad && <polygon points={quad.map(([x, y]) => `${x * size.w},${y * size.h}`).join(' ')} />}
            {mode === 'book' && <>
              <rect x={g.x} y={g.y} width={g.w} height={g.h} rx="8" />
              <line x1={size.w / 2} x2={size.w / 2} y1={g.y} y2={g.y + g.h} />
            </>}
          </svg>
        )}
        {status === 'starting' && <p className="cam-msg">{s.starting}</p>}
        {(status === 'denied' || status === 'error') && (
          <div className="cam-msg">
            <LuCameraOff />
            <h3>{status === 'denied' ? s.deniedTitle : s.errorTitle}</h3>
            <p>{status === 'denied' ? (isNative ? s.deniedText : s.deniedWeb) : s.errorText}</p>
            {status === 'denied' && isNative && <button className="cam-primary" onClick={openSettings}><LuSettings /> {s.openSettings}</button>}
            <button className="cam-link" onClick={() => setAttempt((n) => n + 1)}>{s.tryAgain}</button>
          </div>
        )}
        {status === 'live' && <p className="cam-hint" role="status">{busy ? s.processing : progress > 0.2 ? s.hold : mode === 'book' ? s.bookHint : s.singleHint}</p>}
      </div>

      <div className="cam-bottom">
        <button className="cam-auto" aria-pressed={auto} onClick={() => setAuto(!auto)}>{auto ? s.autoOn : s.autoOff}</button>
        <button className="cam-shutter" aria-label={s.shutter} disabled={status !== 'live' || busy} onClick={shoot} style={{ '--p': `${progress * 360}deg` }}><span /></button>
        <button className="cam-thumb" aria-label={`${s.review}: ${count}`} disabled={!count} onClick={close}>
          {thumb && <img src={thumb} alt="" />}<b>{count}</b>
        </button>
      </div>
    </div>
  )
}
