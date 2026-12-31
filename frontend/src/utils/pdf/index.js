import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import { PDFDocument } from 'pdf-lib'
import JSZip from 'jszip'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
export const MAX_BYTES = 25 * 1024 * 1024
const A4 = [595.28, 841.89]
const pdfFile = (bytes, name) => new File([bytes], name, { type: 'application/pdf' })
const baseName = (f) => f.name.replace(/\.[^.]+$/, '')

export async function openPdf(file, password) {
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), password })
  return task.promise
}

export async function renderPage(doc, number, canvas, scale = 1.5) {
  const page = await doc.getPage(number)
  let viewport = page.getViewport({ scale })
  // Phone memory-ஐக் காக்க canvas அளவுக்கு வரம்பு
  const max = 2400 / Math.max(viewport.width, viewport.height)
  if (max < 1) viewport = page.getViewport({ scale: scale * max })
  canvas.width = viewport.width
  canvas.height = viewport.height
  await page.render({ canvas, viewport }).promise
}

const toBlob = (canvas, type, quality) => new Promise((ok, fail) =>
  canvas.toBlob((b) => (b ? ok(b) : fail(new Error('Could not create image'))), type, quality))

export async function pdfToImages([file], onProgress) {
  const doc = await openPdf(file)
  const zip = new JSZip(), canvas = document.createElement('canvas')
  let first
  for (let i = 1; i <= doc.numPages; i++) {
    onProgress(i, doc.numPages)
    await renderPage(doc, i, canvas, 2)
    const blob = await toBlob(canvas, 'image/png')
    first ||= blob
    zip.file(`page-${String(i).padStart(3, '0')}.png`, blob)
  }
  if (doc.numPages === 1) return new File([first], `${baseName(file)}.png`, { type: 'image/png' })
  return new File([await zip.generateAsync({ type: 'blob' })], `${baseName(file)}-images.zip`, { type: 'application/zip' })
}

export async function pdfToText([file], onProgress) {
  const doc = await openPdf(file)
  const pages = []
  for (let i = 1; i <= doc.numPages; i++) {
    onProgress(i, doc.numPages)
    const content = await (await doc.getPage(i)).getTextContent()
    pages.push(content.items.map((t) => t.str + (t.hasEOL ? '\n' : '')).join(''))
  }
  if (!pages.join('').trim()) throw new Error('NO_TEXT')
  return new File([pages.join('\n\n')], `${baseName(file)}.txt`, { type: 'text/plain' })
}

export async function pdfToZip(files) {
  const zip = new JSZip()
  files.forEach((f, i) => zip.file(zip.file(f.name) ? `${i + 1}-${f.name}` : f.name, f))
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })
  return new File([blob], `${baseName(files[0])}.zip`, { type: 'application/zip' })
}

export async function imagesToPdf(files, onProgress) {
  const pdf = await PDFDocument.create()
  const canvas = document.createElement('canvas')
  for (const [i, file] of files.entries()) {
    onProgress(i + 1, files.length)
    const img = await createImageBitmap(file)
    const shrink = Math.min(1, 2400 / Math.max(img.width, img.height))
    canvas.width = Math.round(img.width * shrink)
    canvas.height = Math.round(img.height * shrink)
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    img.close()
    const jpg = await pdf.embedJpg(await (await toBlob(canvas, 'image/jpeg', 0.9)).arrayBuffer())
    const page = pdf.addPage(A4)
    const fit = jpg.scaleToFit(A4[0] - 40, A4[1] - 40)
    page.drawImage(jpg, { x: (A4[0] - fit.width) / 2, y: (A4[1] - fit.height) / 2, ...fit })
  }
  return pdfFile(await pdf.save(), `${baseName(files[0])}.pdf`)
}

// Tamil எழுத்துகள் சரியாக வர, உரையை browser-ல் canvas-ல் வரைந்து PDF-ல் சேர்க்கிறோம்.
// அதனால் இந்த PDF-ல் உள்ள உரையை select/copy செய்ய முடியாது.
export async function textToPdf(text) {
  const W = 1240, H = 1754, M = 110, LINE = 44
  const canvas = document.createElement('canvas')
  canvas.width = W; canvas.height = H
  const ctx = canvas.getContext('2d')
  const font = "28px 'Noto Sans Tamil', system-ui, sans-serif"
  ctx.font = font
  const fits = (s) => ctx.measureText(s).width <= W - 2 * M
  const seg = new Intl.Segmenter()
  const lines = []
  for (const para of text.replace(/\r/g, '').split('\n')) {
    let line = ''
    for (const word of para.split(' ')) {
      const next = line ? `${line} ${word}` : word
      if (fits(next)) { line = next; continue }
      if (line) lines.push(line)
      line = ''
      for (const { segment } of seg.segment(word)) {
        if (!fits(line + segment)) { lines.push(line); line = '' }
        line += segment
      }
    }
    lines.push(line)
  }
  const perPage = Math.floor((H - 2 * M) / LINE)
  const pdf = await PDFDocument.create()
  for (let start = 0; start < lines.length; start += perPage) {
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = '#000'; ctx.font = font; ctx.textBaseline = 'top'
    lines.slice(start, start + perPage).forEach((l, i) => ctx.fillText(l, M, M + i * LINE))
    const jpg = await pdf.embedJpg(await (await toBlob(canvas, 'image/jpeg', 0.92)).arrayBuffer())
    pdf.addPage(A4).drawImage(jpg, { x: 0, y: 0, width: A4[0], height: A4[1] })
  }
  return pdfFile(await pdf.save(), 'text.pdf')
}

export async function pdfInfo(file) {
  const doc = await openPdf(file)
  const { info } = await doc.getMetadata()
  const { width, height } = (await doc.getPage(1)).getViewport({ scale: 1 })
  return {
    name: file.name, size: `${(file.size / 1048576).toFixed(2)} MB`, pages: doc.numPages,
    pageSize: `${Math.round(width * 25.4 / 72)} × ${Math.round(height * 25.4 / 72)} mm`,
    version: info.PDFFormatVersion, title: info.Title, author: info.Author,
  }
}
