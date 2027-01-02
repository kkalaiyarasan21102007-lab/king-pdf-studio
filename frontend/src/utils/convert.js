// PDF ↔ Word
import JSZip from 'jszip'
import { openPdf } from './pdf/index.js'
import { toDocx, toPdf } from './ocr/export.js'

const baseName = (f) => f.name.replace(/\.[^.]+$/, '')

// எழுத்து மட்டும்: வரிகளைப் பத்திகளாகச் சேர்த்தல். படங்கள், அட்டவணை அமைப்பு வராது
export async function pdfToDocx([file], onProgress) {
  const doc = await openPdf(file)
  const blocks = []
  let found = false
  for (let n = 1; n <= doc.numPages; n++) {
    onProgress(n, doc.numPages)
    const { items } = await (await doc.getPage(n)).getTextContent()
    const lines = []
    for (const item of items) {
      if (!item.str.trim()) continue
      const y = item.transform[5], x = item.transform[4], size = Math.hypot(item.transform[2], item.transform[3])
      let line = lines.find((l) => Math.abs(l.y - y) < size * 0.5)
      if (!line) lines.push(line = { y, size, parts: [] })
      line.parts.push({ x, end: x + item.width, str: item.str })
    }
    lines.sort((a, b) => b.y - a.y)
    const sizes = lines.map((l) => l.size).sort((a, b) => a - b)
    const median = sizes[sizes.length >> 1] || 0
    if (n > 1) blocks.push({ type: 'break' })
    let last = null, previous = null
    for (const line of lines) {
      line.parts.sort((a, b) => a.x - b.x)
      let text = '', end = null
      for (const part of line.parts) {
        if (end !== null && part.x - end > line.size * 0.2 && !text.endsWith(' ')) text += ' '
        text += part.str; end = part.end
      }
      text = text.trim()
      found = true
      const head = line.size > median * 1.25 && text.length < 90
      const joins = !head && last?.type === 'p' && previous.y - line.y < line.size * 1.6 && Math.abs(previous.size - line.size) < 1
      if (joins) last.runs[0].text += ` ${text}`
      else blocks.push(last = { type: head ? 'h' : 'p', runs: [{ text }], align: 'left' })
      previous = line
    }
  }
  if (!found) throw new Error('NO_TEXT')
  return toDocx(blocks, baseName(file))
}

// .docx-ல் உள்ள எழுத்து, தலைப்பு, பட்டியல், bold/italic மட்டும்
export async function docxToPdf([file]) {
  const zip = await JSZip.loadAsync(await file.arrayBuffer())
  const xml = await zip.file('word/document.xml')?.async('string')
  if (!xml) throw new Error('DOC_BAD')
  const dom = new DOMParser().parseFromString(xml, 'application/xml')
  const all = (node, name) => [...node.getElementsByTagName(`w:${name}`)]
  const value = (node, name) => all(node, name)[0]?.getAttribute('w:val') || ''
  const on = (run, name) => { const tag = all(run, name)[0]; return Boolean(tag) && !['0', 'false', 'none'].includes(tag.getAttribute('w:val')) }
  const blocks = all(dom, 'p').map((para) => {
    const style = value(para, 'pStyle')
    const runs = all(para, 'r').map((run) => ({
      text: [...run.children].map((c) => (c.nodeName === 'w:t' ? c.textContent : c.nodeName === 'w:tab' ? '    ' : c.nodeName === 'w:br' ? ' ' : '')).join(''),
      bold: on(run, 'b'), italic: on(run, 'i'), underline: on(run, 'u'),
    })).filter((r) => r.text)
    const jc = value(para, 'jc')
    return {
      type: /^(heading|title)/i.test(style) ? 'h' : all(para, 'numPr').length ? 'bul' : 'p',
      runs, align: jc === 'center' ? 'center' : jc === 'right' || jc === 'end' ? 'right' : 'left',
    }
  })
  if (!blocks.some((b) => b.runs.length)) throw new Error('NO_TEXT')
  return toPdf(blocks, baseName(file))
}
