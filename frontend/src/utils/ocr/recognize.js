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
