// PDF பக்கத்தில் உள்ள சொற்கள்/எண்கள் எங்கே உள்ளன, அவற்றின் நிறம் என்ன
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'

// எல்லா அளவுகளும் தெரியும் பக்கத்தின் 0..1 விகிதத்தில்
export async function pageWords(doc, number) {
  const page = await doc.getPage(number)
  const view = page.getViewport({ scale: 1 })
  const { items } = await page.getTextContent()
  const runs = []
  for (const item of items) {
    if (!item.str) continue
    const t = pdfjs.Util.transform(view.transform, item.transform)
    if (Math.abs(t[1]) > 0.01 || t[0] <= 0) continue // சாய்ந்த/சுழன்ற எழுத்துக்குப் பெட்டி முறை
    const size = Math.hypot(t[2], t[3]), x = t[4], y = t[5]
    const last = runs[runs.length - 1]
    // ஒரே சொல் இரண்டு துண்டுகளாக வந்தால் இணைத்தல்
    if (last && Math.abs(last.y - y) < 1 && Math.abs(last.size - size) < 0.5 && x - (last.x + last.w) > -1 && x - (last.x + last.w) < size * 0.15) {
      last.str += item.str; last.w = x + item.width - last.x
    } else runs.push({ str: item.str, x, y, size, w: item.width })
  }
  const ctx = document.createElement('canvas').getContext('2d')
  ctx.font = '100px sans-serif'
  const words = []
  for (const run of runs) {
    const all = ctx.measureText(run.str).width
    for (const m of run.str.matchAll(/\S+/g)) {
      const from = (ctx.measureText(run.str.slice(0, m.index)).width / all) * run.w
      const to = (ctx.measureText(run.str.slice(0, m.index + m[0].length)).width / all) * run.w
      words.push({
        id: `${number}:${words.length}`, page: number, old: m[0], aspect: view.width / view.height,
        x: (run.x + from) / view.width, y: (run.y - run.size * 0.92) / view.height,
        w: (to - from) / view.width, h: (run.size * 1.18) / view.height,
        top: (run.y - run.size) / view.height, size: run.size / view.height,
      })
    }
  }
  return words
}

// பின்னணி நிறம் (அதிகம் வரும் நிறம்), எழுத்து நிறம் (அதிலிருந்து மிகவும் வேறுபட்டது)
export function colorsOf(canvas, box) {
  const x = Math.max(0, Math.floor(box.x * canvas.width) - 3), y = Math.max(0, Math.floor(box.y * canvas.height) - 3)
  const w = Math.max(1, Math.min(canvas.width - x, Math.ceil(box.w * canvas.width) + 6))
  const h = Math.max(1, Math.min(canvas.height - y, Math.ceil(box.h * canvas.height) + 6))
  const { data } = canvas.getContext('2d').getImageData(x, y, w, h)
  const count = new Map()
  for (let i = 0; i < data.length; i += 4) {
    const key = (data[i] >> 4) * 256 + (data[i + 1] >> 4) * 16 + (data[i + 2] >> 4)
    const c = count.get(key) || count.set(key, [0, 0, 0, 0]).get(key)
    c[0]++; c[1] += data[i]; c[2] += data[i + 1]; c[3] += data[i + 2]
  }
  const list = [...count.values()].map(([n, r, g, b]) => ({ n, rgb: [r / n, g / n, b / n].map(Math.round) }))
  const bg = list.reduce((a, b) => (b.n > a.n ? b : a)).rgb
  const far = (c) => Math.hypot(c[0] - bg[0], c[1] - bg[1], c[2] - bg[2])
  const ink = list.reduce((a, b) => (far(b.rgb) * Math.min(b.n, 6) > far(a.rgb) * Math.min(a.n, 6) ? b : a)).rgb
  return { bg, color: far(ink) > 60 ? ink : [0, 0, 0] }
}

const css = (c) => `rgb(${c.join(',')})`
// புதிய சொல் படமாக (தமிழும் சரியாக வர). baseline உயரம் மேலிருந்து 1.0 × size
export function wordImage(text, color) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  const size = 96, font = `${size}px Helvetica, Arial, 'Noto Sans Tamil', sans-serif`
  ctx.font = font
  canvas.width = Math.max(1, Math.ceil(ctx.measureText(text).width))
  canvas.height = Math.round(size * 1.35)
  ctx.font = font; ctx.fillStyle = css(color); ctx.textBaseline = 'alphabetic'
  ctx.fillText(text, 0, size)
  return { png: canvas.toDataURL('image/png'), ratio: canvas.width / size }
}

// புதிய எழுத்து பக்கத்தில் எந்த இடத்தை எடுக்கும்
export function textBox(change) {
  const { png, ratio } = wordImage(change.text, change.color)
  return { png, box: { x: change.x, y: change.top, w: (ratio * change.size) / change.aspect, h: change.size * 1.35 } }
}
