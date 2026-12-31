import { AlignmentType, Document, Footer, HeadingLevel, ImageRun, Packer, PageBreak, PageNumber, Paragraph, TextRun } from 'docx'
import { PDFDocument } from 'pdf-lib'

// Editor-ல் உள்ளதை block பட்டியலாக மாற்றுதல்
export function readBlocks(root) {
  const blocks = []
  let lists = 0
  const runsOf = (el) => {
    const runs = []
    const walk = (n) => {
      if (n.nodeType === 3) {
        if (!n.textContent) return
        const style = getComputedStyle(n.parentElement)
        let underline = false
        for (let p = n.parentElement; p && p !== root; p = p.parentElement) underline ||= getComputedStyle(p).textDecorationLine.includes('underline')
        runs.push({ text: n.textContent, bold: Number(style.fontWeight) >= 600, italic: style.fontStyle === 'italic', underline })
      } else if (n.nodeName === 'BR') runs.push({ text: ' ' })
      else n.childNodes.forEach(walk)
    }
    walk(el)
    return runs
  }
  const align = (el) => {
    const a = el.nodeType === 1 ? getComputedStyle(el).textAlign : ''
    return ['center', 'right', 'justify'].includes(a) ? a : 'left'
  }
  const visit = (el) => {
    if (el.nodeType === 3) { if (el.textContent.trim()) blocks.push({ type: 'p', runs: [{ text: el.textContent }], align: 'left' }); return }
    if (el.nodeName === 'IMG') blocks.push({ type: 'img', src: el.src, width: el.naturalWidth, height: el.naturalHeight })
    else if (el.nodeName === 'HR') blocks.push({ type: 'break' })
    else if (el.nodeName === 'UL' || el.nodeName === 'OL') {
      const id = ++lists, start = el.start || 1
      ;[...el.children].forEach((li, i) => blocks.push({ type: el.nodeName === 'OL' ? 'num' : 'bul', id, start, n: start + i, runs: runsOf(li), align: align(li) }))
    } else if (el.querySelector('p,div,ul,ol,h1,h2,h3,img,hr')) el.childNodes.forEach(visit)
    else blocks.push({ type: /^H[1-3]$/.test(el.nodeName) ? 'h' : 'p', runs: runsOf(el), align: align(el) })
  }
  root.childNodes.forEach(visit)
  return blocks
}

const bytes = (dataUrl) => Uint8Array.from(atob(dataUrl.split(',')[1]), (c) => c.charCodeAt(0))

export async function toDocx(blocks, name = 'scan') {
  const numbering = [...new Map(blocks.filter((b) => b.type === 'num').map((b) => [b.id, b.start])).entries()].map(([id, start]) => ({
    reference: `list${id}`,
    levels: [{ level: 0, format: 'decimal', text: '%1.', start, alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }],
  }))
  const aligns = { left: AlignmentType.LEFT, center: AlignmentType.CENTER, right: AlignmentType.RIGHT, justify: AlignmentType.JUSTIFIED }
  const children = blocks.map((b) => {
    if (b.type === 'break') return new Paragraph({ children: [new PageBreak()] })
    if (b.type === 'img') {
      const width = Math.min(600, b.width)
      return new Paragraph({ children: [new ImageRun({ type: 'jpg', data: bytes(b.src), transformation: { width, height: Math.round((b.height * width) / b.width) } })] })
    }
    return new Paragraph({
      alignment: aligns[b.align],
      heading: b.type === 'h' ? HeadingLevel.HEADING_2 : undefined,
      bullet: b.type === 'bul' ? { level: 0 } : undefined,
      numbering: b.type === 'num' ? { reference: `list${b.id}`, level: 0 } : undefined,
      children: b.runs.map((r) => new TextRun({ text: r.text, bold: r.bold, italics: r.italic, underline: r.underline ? {} : undefined })),
    })
  })
  const footer = new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT] })] })] })
  const blob = await Packer.toBlob(new Document({ numbering: { config: numbering }, sections: [{ footers: { default: footer }, children }] }))
  return new File([blob], `${name}.docx`, { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })
}

export function toTxt(blocks, name = 'scan') {
  const text = blocks.map((b) => {
    if (b.type === 'img' || b.type === 'break') return ''
    const s = b.runs.map((r) => r.text).join('')
    return b.type === 'num' ? `${b.n}. ${s}` : b.type === 'bul' ? `• ${s}` : s
  }).join('\n')
  return new File([text], `${name}.txt`, { type: 'text/plain' })
}

// Tamil சரியாக வர canvas-ல் வரைகிறோம் (PDF-ல் உரையை copy செய்ய முடியாது)
export async function toPdf(blocks, name = 'scan') {
  const W = 1240, H = 1754, M = 100
  const canvas = document.createElement('canvas')
  canvas.width = W; canvas.height = H
  const ctx = canvas.getContext('2d')
  const pdf = await PDFDocument.create()
  let y = M, used = false
  const clear = () => { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); y = M; used = false }
  const emit = async () => {
    if (!used) return
    const n = String(pdf.getPageCount() + 1)
    ctx.fillStyle = '#555'; ctx.font = '22px system-ui'; ctx.textAlign = 'center'; ctx.fillText(n, W / 2, H - 45); ctx.textAlign = 'left'
    const jpg = await pdf.embedJpg(canvas.toDataURL('image/jpeg', 0.92))
    pdf.addPage([595.28, 841.89]).drawImage(jpg, { x: 0, y: 0, width: 595.28, height: 841.89 })
    clear()
  }
  clear()
  const font = (r, size, head) => `${r.italic ? 'italic ' : ''}${r.bold || head ? 'bold ' : ''}${size}px 'Noto Sans Tamil', system-ui, sans-serif`
  const seg = new Intl.Segmenter()
  for (const b of blocks) {
    if (b.type === 'break') { await emit(); continue }
    if (b.type === 'img') {
      const img = new Image(); img.src = b.src; await img.decode()
      const k = Math.min(1, (W - 2 * M) / img.width, (H - 2 * M) / img.height)
      if (y + img.height * k > H - M) await emit()
      ctx.drawImage(img, M, y, img.width * k, img.height * k)
      y += img.height * k + 20; used = true
      continue
    }
    const head = b.type === 'h', size = head ? 36 : 28, height = size * 1.6
    const indent = b.type === 'num' || b.type === 'bul' ? 50 : 0
    const max = W - 2 * M - indent
    const lines = [[]]
    let width = 0
    const push = (text, r) => {
      ctx.font = font(r, size, head)
      const w = ctx.measureText(text).width
      if (width + w > max && width) { lines.push([]); width = 0; if (!text.trim()) return }
      if (w > max) { for (const { segment } of seg.segment(text)) push(segment, r); return }
      lines[lines.length - 1].push({ text, w, r }); width += w
    }
    for (const r of b.runs) for (const word of r.text.split(/(\s+)/)) if (word) push(word, r)
    for (const [i, line] of lines.entries()) {
      if (y + height > H - M) await emit()
      const total = line.reduce((n, p) => n + p.w, 0)
      let x = M + indent + (b.align === 'center' ? (max - total) / 2 : b.align === 'right' ? max - total : 0)
      ctx.fillStyle = '#000'; ctx.textBaseline = 'top'
      if (indent && i === 0) { ctx.font = font({}, size); ctx.fillText(b.type === 'num' ? `${b.n}.` : '•', M, y) }
      for (const p of line) {
        ctx.font = font(p.r, size, head); ctx.fillText(p.text, x, y)
        if (p.r.underline) ctx.fillRect(x, y + size * 1.2, p.w, 2)
        x += p.w
      }
      y += height; used = true
    }
    y += 12
  }
  await emit()
  if (!pdf.getPageCount()) throw new Error('EMPTY')
  return new File([await pdf.save()], `${name}.pdf`, { type: 'application/pdf' })
}
