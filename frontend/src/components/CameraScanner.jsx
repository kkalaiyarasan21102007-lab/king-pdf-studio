import { useEffect, useRef, useState } from 'react'
import { LuArrowLeft, LuZap, LuZapOff, LuGrid3X3, LuSwitchCamera, LuSettings, LuCameraOff, LuTriangleAlert, LuCopy, LuShare2, LuExternalLink } from 'react-icons/lu'
import { Share } from '@capacitor/share'
import { findQuad } from '../utils/ocr/image.js'
import { askCamera, openSettings } from '../services/camera.js'
import { isNative } from '../services/native.js'
import { useBack } from '../hooks.js'

const FULL = [[0, 0], [1, 0], [1, 1], [0, 1]]
const STEADY_TICKS = 5 // 220ms x 5 ≈ 1 விநாடி அசையாமல் இருந்தால் தானாகப் படம்
export const MODES = ['id', 'single', 'book', 'sign', 'qr']
const PROCESS = ['auto', 'color', 'none']
const FRAME = { id: [1.586, 0.86], book: [1.41, 0.94], sign: [2.2, 0.86] } // [அகலம்/உயரம், திரை அகலத்தில் பங்கு]

const readPrefs = () => {
  try { return { proc: 'auto', grid: false, auto: true, asked: false, ...JSON.parse(localStorage.getItem('scanPrefs')) } } catch { return { proc: 'auto', grid: false, auto: true, asked: false } }
}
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
// வழிகாட்டிச் சட்டம் (video pixel-களில்)
function guide(w, h, mode) {
  const [ratio, part] = FRAME[mode] || FRAME.book
  let gw = w * part, gh = gw / ratio
  if (gh > h * 0.9) { gh = h * 0.9; gw = gh * ratio }
  return { x: (w - gw) / 2, y: (h - gh) / 2, w: gw, h: gh }
}

export default function CameraScanner({ s, startMode, lock, count, thumb, onCapture, onClose }) {
  const video = useRef(null)
  const stream = useRef(null)
  const shooting = useRef(false)
  const front = useRef(null) // ID Card-ன் முன்பக்கம்
  const state = useRef({ sig: null, quad: null, steady: 0, armed: true, shot: null })
  const [status, setStatus] = useState('starting') // starting | live | denied | error
  const [attempt, setAttempt] = useState(0)
  const [mode, setMode] = useState(startMode)
  const [prefs, setPrefs] = useState(readPrefs)
  const [facing, setFacing] = useState('environment')
  const [flash, setFlash] = useState('off')
  const [hasTorch, setHasTorch] = useState(false)
  const [size, setSize] = useState({ w: 3, h: 4 })
  const [quad, setQuad] = useState(null)
  const [progress, setProgress] = useState(0)
  const [busy, setBusy] = useState(false)
  const [sheet, setSheet] = useState('') // '' | process | settings | permission
  const [choice, setChoice] = useState(prefs.proc)
  const [side, setSide] = useState(1)
  const [qr, setQr] = useState('')
  const [copied, setCopied] = useState(false)
  useBack(true, onClose)
  const close = () => window.history.back()
  const save = (patch) => setPrefs((old) => {
    const next = { ...old, ...patch }
    try { localStorage.setItem('scanPrefs', JSON.stringify(next)) } catch { /* storage இல்லை */ }
    return next
  })

  const torch = (on) => stream.current?.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: on }] }).catch(() => {})

  useEffect(() => {
    let live = true
    const stop = () => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null }
    async function start() {
      stop()
      setStatus('starting')
      const denied = () => { if (live) { setStatus('denied'); setSheet('permission') } }
      try {
        if (!(await askCamera())) return denied()
        const media = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 2560 }, height: { ideal: 1920 } } })
        if (!live) return media.getTracks().forEach((t) => t.stop())
        stream.current = media
        video.current.srcObject = media
        await video.current.play()
        setHasTorch(Boolean(media.getVideoTracks()[0].getCapabilities?.().torch))
        if (live) { setStatus('live'); setSheet((old) => (old === 'permission' ? '' : old)) }
      } catch (e) {
        if (e.name === 'NotAllowedError') denied()
        else if (live) setStatus('error')
      }
    }
    // Background-க்குப் போனால் camera-வை விடு; திரும்பினால் (Settings-லிருந்தும்) மீண்டும் தொடங்கு
    const onVisible = () => (document.hidden ? stop() : !stream.current && setAttempt((n) => n + 1))
    document.addEventListener('visibilitychange', onVisible)
    start()
    return () => { live = false; document.removeEventListener('visibilitychange', onVisible); stop() }
  }, [attempt, facing])

  useEffect(() => { if (status === 'live' && hasTorch) torch(flash === 'on') }, [flash, status, hasTorch])
  useEffect(() => {
    front.current = null; setSide(1); setQr(''); setQuad(null); setProgress(0)
    state.current.armed = true
    if (mode === 'book' && !prefs.asked) { setChoice(prefs.proc); setSheet('process') }
    document.querySelector('.cam-modes [aria-pressed=true]')?.scrollIntoView({ inline: 'center', block: 'nearest' })
  }, [mode])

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
    if (shooting.current || status !== 'live' || mode === 'qr' || sheet) return
    shooting.current = true; setBusy(true)
    state.current.armed = false
    state.current.shot = state.current.sig
    try {
      const { image, w, h } = await still()
      const edges = prefs.proc === 'auto'
      // Preview என்பது photo-வின் நடுப்பகுதி என்று கொண்டு வழிகாட்டிச் சட்டத்தைப் பொருத்துகிறோம்
      const framed = () => {
        const vw = video.current.videoWidth, vh = video.current.videoHeight
        const k = Math.min(w / vw, h / vh), g = guide(vw, vh, mode)
        return { x: (w - vw * k) / 2 + g.x * k, y: (h - vh * k) / 2 + g.y * k, w: g.w * k, h: g.h * k }
      }
      navigator.vibrate?.(40)
      if (mode === 'book') {
        const g = framed()
        const shots = [0, 1].map((half) => {
          const raw = draw(image, g.x + (half * g.w) / 2, g.y, g.w / 2, g.h, 2000)
          return { raw, points: (edges && findQuad(raw, 0.5)) || FULL }
        })
        await onCapture({ kind: 'page', shots, proc: prefs.proc })
      } else if (mode === 'id') {
        const g = framed()
        const raw = draw(image, g.x, g.y, g.w, g.h, 1600)
        const shot = { raw, points: findQuad(raw, 0.5) || FULL }
        if (!front.current) { front.current = shot; setSide(2) }
        else {
          const shots = [front.current, shot]
          front.current = null; setSide(1)
          await onCapture({ kind: 'id', shots })
        }
      } else if (mode === 'sign') {
        const g = framed()
        await onCapture({ kind: 'sign', shots: [{ raw: draw(image, g.x, g.y, g.w, g.h, 1600), points: FULL }] })
      } else {
        const raw = draw(image, 0, 0, w, h, 2000)
        await onCapture({ kind: 'page', shots: [{ raw, points: (edges && findQuad(raw)) || FULL }], proc: prefs.proc })
      }
    } catch {
      setStatus('error')
    }
    shooting.current = false; setBusy(false)
  }
  const shootRef = useRef(shoot)
  shootRef.current = shoot

  useEffect(() => {
    if (status !== 'live' || sheet || (mode === 'qr' && qr)) return
    const st = state.current
    st.steady = 0
    let decode = null, live = true
    if (mode === 'qr') import('jsqr').then((m) => { decode = m.default }).catch(() => live && setStatus('error'))
    const timer = setInterval(() => {
      const v = video.current
      if (shooting.current || !v.videoWidth) return
      setSize((old) => (old.w === v.videoWidth && old.h === v.videoHeight ? old : { w: v.videoWidth, h: v.videoHeight }))
      const small = draw(v, 0, 0, v.videoWidth, v.videoHeight, mode === 'qr' ? 800 : 320)
      if (mode === 'qr') {
        const d = small.getContext('2d').getImageData(0, 0, small.width, small.height)
        const hit = decode?.(d.data, d.width, d.height)
        if (hit?.data) { navigator.vibrate?.(60); setCopied(false); setQr(hit.data) }
        return
      }
      const found = mode === 'single' ? findQuad(small) : null
      setQuad(found)
      let area = small
      if (mode !== 'single') {
        const g = guide(small.width, small.height, mode)
        area = draw(small, g.x, g.y, g.w, g.h, 320)
      }
      const sig = signature(area)
      const light = mean(sig)
      if (flash === 'auto' && hasTorch && light < 70) torch(true)
      if (!st.armed && diff(sig, st.shot) > 12) st.armed = true
      // single-ல் நான்கு மூலைகள்; book / ID-ல் வெளிச்சமும் விவர வேறுபாடும். கையொப்பம் கைமுறை மட்டும்
      const ready = mode === 'single' ? found && st.quad && moved(found, st.quad) < 0.02 : mode !== 'sign' && light > 90 && mean(sig.map((x) => Math.abs(x - light))) > 6
      st.steady = prefs.auto && st.armed && ready && diff(sig, st.sig) < 7 ? st.steady + 1 : 0
      st.sig = sig
      st.quad = found
      setProgress(Math.min(1, st.steady / STEADY_TICKS))
      if (st.steady >= STEADY_TICKS) { st.steady = 0; shootRef.current() }
    }, 220)
    return () => { live = false; clearInterval(timer) }
  }, [status, mode, sheet, qr, prefs.auto, prefs.proc, flash, hasTorch])

  const g = guide(size.w, size.h, mode)
  const framedMode = Boolean(FRAME[mode])
  const nextFlash = { off: 'on', on: 'auto', auto: 'off' }
  const modeName = { id: s.idCard, single: s.single, book: s.book, sign: s.sign, qr: s.qr }
  const hint = busy ? s.processing : progress > 0.2 ? s.hold
    : { id: side === 1 ? s.idFront : s.idBack, single: s.singleHint, book: s.bookHint, sign: s.signHint, qr: s.qrHint }[mode]
  const isLink = /^https?:\/\//i.test(qr)
  const copy = () => navigator.clipboard?.writeText(qr).then(() => setCopied(true)).catch(() => {})
  const shareText = () => (isNative ? Share.share({ text: qr }) : navigator.share ? navigator.share({ text: qr }) : copy())?.catch?.(() => {})
  const radios = (value, onPick) => PROCESS.map((key) => (
    <label key={key}><input type="radio" name="proc" checked={value === key} onChange={() => onPick(key)} />{s[`proc_${key}`]}</label>
  ))

  return (
    <div className="cam" role="dialog" aria-modal="true" aria-label={s.camera}>
      <div className="cam-top">
        <button aria-label={s.close} onClick={close}><LuArrowLeft /></button>
        <button disabled={!hasTorch} aria-label={`${s.flash}: ${s[flash]}`} onClick={() => setFlash(nextFlash[flash])}>
          {flash === 'off' ? <LuZapOff /> : <LuZap />}{flash === 'auto' && <small>A</small>}
        </button>
        <button aria-label={s.grid} aria-pressed={prefs.grid} onClick={() => save({ grid: !prefs.grid })}><LuGrid3X3 /></button>
        <button aria-label={s.switchCam} onClick={() => setFacing(facing === 'environment' ? 'user' : 'environment')}><LuSwitchCamera /></button>
        <button aria-label={s.settings} onClick={() => setSheet('settings')}><LuSettings /></button>
      </div>
      {mode === 'book' && status === 'live' && <p className="cam-warn"><LuTriangleAlert />{s.bookWarn}</p>}

      <div className="cam-stage">
        <video ref={video} muted playsInline />
        {status === 'live' && (
          <svg viewBox={`0 0 ${size.w} ${size.h}`} preserveAspectRatio="xMidYMid meet">
            {prefs.grid && [1, 2].map((n) => <path key={n} className="grid" d={`M${(size.w * n) / 3} 0V${size.h}M0 ${(size.h * n) / 3}H${size.w}`} />)}
            {mode === 'single' && quad && <polygon points={quad.map(([x, y]) => `${x * size.w},${y * size.h}`).join(' ')} />}
            {framedMode && <rect x={g.x} y={g.y} width={g.w} height={g.h} rx={Math.min(size.w, size.h) * 0.02} />}
            {mode === 'book' && <line x1={size.w / 2} x2={size.w / 2} y1={g.y} y2={g.y + g.h} />}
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
        {status === 'live' && !qr && <p className="cam-hint" role="status">{hint}</p>}
      </div>

      {!lock && (
        <div className="cam-modes">
          {MODES.map((m) => <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)}>{modeName[m]}</button>)}
        </div>
      )}
      <div className="cam-bottom">
        <button className="cam-auto" aria-pressed={prefs.auto} disabled={mode === 'sign' || mode === 'qr'} onClick={() => save({ auto: !prefs.auto })}>{prefs.auto ? s.autoOn : s.autoOff}</button>
        <button className="cam-shutter" aria-label={s.shutter} disabled={status !== 'live' || busy || mode === 'qr'} onClick={shoot} style={{ '--p': `${progress * 360}deg` }}><span /></button>
        <button className="cam-thumb" aria-label={`${s.review}: ${count}`} disabled={!count} onClick={close}>
          {thumb && <img src={thumb} alt="" />}<b>{count}</b>
        </button>
      </div>

      {qr && mode === 'qr' && (
        <div className="cam-sheet">
          <div className="cam-card">
            <h3>{s.qrFound}</h3>
            <p className="cam-qr">{qr}</p>
            {isLink && <button className="cam-primary" onClick={() => window.open(qr, '_blank', 'noopener')}><LuExternalLink />{s.openLink}</button>}
            <div className="cam-row">
              <button onClick={copy}><LuCopy />{copied ? s.copied : s.copy}</button>
              <button onClick={shareText}><LuShare2 />{s.share}</button>
            </div>
            <button className="cam-text" onClick={() => setQr('')}>{s.scanAgain}</button>
          </div>
        </div>
      )}
      {sheet === 'process' && (
        <div className="cam-sheet">
          <div className="cam-card">
            <h3>{s.procTitle}</h3>
            {radios(choice, setChoice)}
            <div className="cam-row">
              <button onClick={() => { save({ asked: true }); setSheet('') }}>{s.closeBtn}</button>
              <button onClick={() => { save({ proc: choice, asked: true }); setSheet('') }}>{s.ok}</button>
            </div>
          </div>
        </div>
      )}
      {sheet === 'settings' && (
        <div className="cam-sheet">
          <div className="cam-card">
            <h3>{s.settings}</h3>
            {radios(prefs.proc, (proc) => save({ proc, asked: true }))}
            <label><input type="checkbox" checked={prefs.auto} onChange={(e) => save({ auto: e.target.checked })} />{s.autoCapture}</label>
            <label><input type="checkbox" checked={prefs.grid} onChange={(e) => save({ grid: e.target.checked })} />{s.grid}</label>
            <div className="cam-row"><button onClick={() => setSheet('')}>{s.ok}</button></div>
          </div>
        </div>
      )}
      {sheet === 'permission' && status === 'denied' && (
        <div className="cam-sheet">
          <div className="cam-card" role="alertdialog">
            <p>{s.permAsk}</p>
            <div className="cam-row">
              <button onClick={() => setSheet('')}>{s.cancel}</button>
              <button onClick={() => { setSheet(''); if (isNative) openSettings(); else setAttempt((n) => n + 1) }}>{s.ok}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
