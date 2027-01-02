import { createWorker } from 'tesseract.js'

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const NUM = /^\s*(\d{1,3})[.)]\s+/
const BUL = /^\s*[•●▪‣*-]\s+/

// Tesseract blocks -> தலைப்பு, பத்தி, பட்டியல் கொண்ட HTML
export function toHtml(blocks) {
  const paras = blocks.flatMap((b) => b.paragraphs)
  const heights = paras.flatMap((p) => p.lines.map((l) => l.bbox.y1 - l.bbox.y0)).sort((a, b) => a - b)
  const median = heights[heights.length >> 1] || 0
  let html = '', list = ''
  const close = () => { if (list) html += `</${list}>`; list = '' }
  for (const p of paras) {
    let text = []
    const flush = () => {
      if (text.length) { close(); html += `<p>${esc(text.join(' '))}</p>` }
      text = []
    }
    for (const line of p.lines) {
      const s = line.text.trim()
      if (!s) continue
      const num = s.match(NUM), bul = BUL.test(s)
      if (line.bbox.y1 - line.bbox.y0 > median * 1.35 && s.length < 90) {
        flush(); close(); html += `<h2>${esc(s)}</h2>`
      } else if (num || bul) {
        flush()
        const tag = num ? 'ol' : 'ul'
        if (list !== tag) { close(); html += num ? `<ol start="${Number(num[1])}">` : '<ul>'; list = tag }
        html += `<li>${esc(s.replace(num ? NUM : BUL, ''))}</li>`
      } else text.push(s)
    }
    flush()
  }
  close()
  return html
}

export async function recognizePages(canvases, onProgress) {
  let page = 1
  // முதல் முறை Tamil + English data இணையத்திலிருந்து பதிவிறக்கமாகும்
  const worker = await createWorker(['tam', 'eng'], 1, {
    logger: (m) => { if (m.status === 'recognizing text') onProgress(page, Math.round(m.progress * 100)) },
  })
  try {
    const results = []
    for (const canvas of canvases) {
      onProgress(page, 0)
      const { data } = await worker.recognize(canvas, {}, { blocks: true })
      results.push(toHtml(data.blocks || []))
      page++
    }
    return results
  } finally {
    await worker.terminate()
  }
}

// OCR சொற்களை Edit Text-க்கான பெட்டிகளாக (0..1)
export function toWords(blocks, width, height, page) {
  const words = []
  const lines = blocks.flatMap((b) => b.paragraphs).flatMap((p) => p.lines)
  for (const line of lines) {
    const tall = line.bbox.y1 - line.bbox.y0
    const size = (line.rowAttributes?.row_height || tall) * 1.15
    const base = line.baseline && line.baseline.y1 > line.bbox.y0 ? (line.baseline.y0 + line.baseline.y1) / 2 : line.bbox.y1 - tall * 0.2
    for (const word of line.words || []) {
      const text = word.text.trim(), { x0, y0, x1, y1 } = word.bbox
      if (!text || word.confidence < 30) continue
      words.push({
        id: `${page}:ocr${words.length}`, page, old: text, aspect: width / height,
        x: Math.max(0, x0 - 2) / width, y: Math.max(0, y0 - 2) / height, w: (x1 - x0 + 4) / width, h: (y1 - y0 + 4) / height,
        top: (base - size) / height, size: size / height,
      })
    }
  }
  return words
}

export async function recognizeWords(canvas, page, onProgress) {
  const worker = await createWorker(['tam', 'eng'], 1, {
    logger: (m) => { if (m.status === 'recognizing text') onProgress(Math.round(m.progress * 100)) },
  })
  try {
    const { data } = await worker.recognize(canvas, {}, { blocks: true })
    return toWords(data.blocks || [], canvas.width, canvas.height, page)
  } finally {
    await worker.terminate()
  }
}
