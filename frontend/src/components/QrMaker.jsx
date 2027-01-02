import { useState } from 'react'
import QRCode from 'qrcode'
import { imagesToPdf } from '../utils/pdf/index.js'
import Result from './Result.jsx'

// எழுத்து / link → QR படம் அல்லது PDF
export default function QrMaker({ p }) {
  const [text, setText] = useState('')
  const [made, setMade] = useState(null) // { url, file }
  const [pdf, setPdf] = useState(null)
  const [error, setError] = useState('')
  async function make() {
    setError(''); setPdf(null)
    try {
      const url = await QRCode.toDataURL(text.trim(), { width: 1024, margin: 4, errorCorrectionLevel: 'M' })
      const blob = await (await fetch(url)).blob()
      setMade({ url, file: new File([blob], 'qr-code.png', { type: 'image/png' }) })
    } catch { setMade(null); setError(p.qrLong) }
  }
  async function asPdf() {
    try { setPdf(await imagesToPdf([made.file], () => {})) } catch (e) { setError(e.message) }
  }
  return (
    <>
      <textarea rows="5" value={text} maxLength={2000} placeholder={p.qrType} aria-label={p.qrType} onChange={(e) => { setText(e.target.value); setMade(null); setPdf(null); setError('') }} />
      <button className="primary" disabled={!text.trim()} onClick={make}>{p.qrMake}</button>
      {error && <p className="note error" role="alert">{error}</p>}
      {made && <>
        <img className="qr" src={made.url} alt="QR code" />
        <Result file={made.file} p={p} />
        {!pdf && <button className="link" onClick={asPdf}>{p.qrPdf}</button>}
        {pdf && <Result file={pdf} p={p} />}
      </>}
    </>
  )
}
