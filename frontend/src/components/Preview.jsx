import { useEffect, useRef, useState } from 'react'
import JSZip from 'jszip'
import { openPdf, renderPage } from '../utils/pdf/index.js'
import FullViewer from './FullViewer.jsx'

// திரையில் வரும்போது மட்டும் பக்கத்தை வரைதல் (பெரிய PDF-ல் memory மிச்சம்)
function Page({ doc, number, label, onOpen, onError }) {
  const holder = useRef(null)
  useEffect(() => {
    let live = true
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      watch.disconnect()
      const canvas = document.createElement('canvas')
      renderPage(doc, number, canvas, 1.2).then(() => { if (live) holder.current.replaceChildren(canvas) }).catch((e) => live && onError(e))
    }, { rootMargin: '400px' })
    watch.observe(holder.current)
    return () => { live = false; watch.disconnect() }
  }, [doc, number])
  return (
    <figure>
      <button className="shot" aria-label={label} onClick={onOpen}><div ref={holder} /></button>
      <figcaption>{label}</figcaption>
    </figure>
  )
}

// செய்த மாற்றத்தின் முன்னோட்டம். ZIP (Split) என்றால் ஒவ்வொரு பகுதியும் தனித்தனியாக
export default function Preview({ file, password, p, e }) {
  const [parts, setParts] = useState([])
  const [full, setFull] = useState(null)
  const [error, setError] = useState('')
  const fail = (err) => setError(`${p.broken} (${err.message})`)
  useEffect(() => {
    let live = true
    setParts([]); setError(''); setFull(null)
    ;(async () => {
      let files = [file]
      if (/\.zip$/i.test(file.name)) {
        const zip = await JSZip.loadAsync(await file.arrayBuffer())
        files = await Promise.all(Object.values(zip.files).map(async (z) => new File([await z.async('blob')], z.name, { type: 'application/pdf' })))
      }
      const done = []
      for (const part of files) done.push({ file: part, doc: await openPdf(part, password) })
      if (live) setParts(done)
    })().catch((err) => live && fail(err))
    return () => { live = false }
  }, [file])
  if (error) return <p className="note error" role="alert">{error}</p>
  if (!parts.length) return <p className="note" role="status">{p.working}</p>
  return (
    <div className="preview">
      <small>{e.tapFull}</small>
      {parts.map((part) => (
        <section key={part.file.name}>
          {parts.length > 1 && <b>{part.file.name}</b>}
          {Array.from({ length: part.doc.numPages }, (_, i) => (
            <Page key={i} doc={part.doc} number={i + 1} label={`${p.page} ${i + 1} / ${part.doc.numPages}`} onError={fail} onOpen={() => setFull({ ...part, start: i + 1 })} />
          ))}
        </section>
      ))}
      {full && <FullViewer doc={full.doc} file={full.file} start={full.start} p={p} onClose={() => setFull(null)} onError={fail} />}
    </div>
  )
}
