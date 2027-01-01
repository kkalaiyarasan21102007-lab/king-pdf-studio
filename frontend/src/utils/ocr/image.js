// Page கண்டறிதல், நேராக்குதல், நிழல் நீக்குதல் — எல்லாம் phone-லேயே
export async function loadImage(file, max = 2000) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = makeCanvas(Math.round(bmp.width * k), Math.round(bmp.height * k))
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close()
  return c
}
function makeCanvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  return c
}
const pixels = (c) => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height)
const lum = (d, i) => (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8

// மூலைகள் [x,y] 0..1: மேல்-இடது, மேல்-வலது, கீழ்-வலது, கீழ்-இடது
function largestBright(canvas) {
  const k = Math.min(1, 320 / Math.max(canvas.width, canvas.height))
  const s = makeCanvas(Math.round(canvas.width * k), Math.round(canvas.height * k))
  s.getContext('2d').drawImage(canvas, 0, 0, s.width, s.height)
  const { data } = pixels(s), W = s.width, H = s.height
  const g = new Uint8Array(W * H), hist = new Array(256).fill(0)
  for (let p = 0; p < W * H; p++) { g[p] = lum(data, p * 4); hist[g[p]]++ }
  // Otsu threshold
  let sum = 0, sumB = 0, wB = 0, best = 0, th = 128
  hist.forEach((n, i) => { sum += n * i })
  for (let i = 0; i < 256; i++) {
    wB += hist[i]; sumB += i * hist[i]
    const wF = W * H - wB
    if (!wB || !wF) continue
    const v = wB * wF * (sumB / wB - (sum - sumB) / wF) ** 2
    if (v > best) { best = v; th = i }
  }
  // மிகப்பெரிய வெளிச்சமான பகுதி = தாள்
  const seen = new Uint8Array(W * H)
  let found = null, size = 0
  for (let start = 0; start < W * H; start++) {
    if (seen[start] || g[start] <= th) continue
    const stack = [start]; seen[start] = 1
    let n = 0
    const c = [[Infinity, 0], [-Infinity, 0], [-Infinity, 0], [Infinity, 0]] // tl, tr, br, bl
    while (stack.length) {
      const p = stack.pop(), x = p % W, y = (p - x) / W
      n++
      if (x + y < c[0][0]) c[0] = [x + y, p]
      if (x - y > c[1][0]) c[1] = [x - y, p]
      if (x + y > c[2][0]) c[2] = [x + y, p]
      if (x - y < c[3][0]) c[3] = [x - y, p]
      for (const q of [x > 0 && p - 1, x < W - 1 && p + 1, y > 0 && p - W, y < H - 1 && p + W]) {
        if (q !== false && !seen[q] && g[q] > th) { seen[q] = 1; stack.push(q) }
      }
    }
    if (n > size) { size = n; found = c.map(([, p]) => [(p % W) / (W - 1), Math.floor(p / W) / (H - 1)]) }
  }
  return { corners: found, region: size / (W * H) }
}
const FULL = () => [[0, 0], [1, 0], [1, 1], [0, 1]]
export function detectCorners(canvas) {
  const { corners, region } = largestBright(canvas)
  return region > 0.2 ? corners : FULL()
}
// Live preview-க்கு: உண்மையான நாற்கோணத் தாள் தெரிந்தால் மட்டும் மூலைகள், இல்லையென்றால் null
export function findQuad(canvas, min = 0.15) {
  const { corners, region } = largestBright(canvas)
  if (!corners) return null
  let area = 0
  corners.forEach(([x, y], i) => {
    const [x2, y2] = corners[(i + 1) % 4]
    area += x * y2 - x2 * y
  })
  area = Math.abs(area) / 2
  return area > min && area < 0.97 && region > area * 0.6 && region < area * 1.25 ? corners : null
}

function solve(A, b) {
  const n = b.length
  for (let i = 0; i < n; i++) {
    let m = i
    for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[m][i])) m = r
    ;[A[i], A[m]] = [A[m], A[i]]; [b[i], b[m]] = [b[m], b[i]]
    if (Math.abs(A[i][i]) < 1e-9) throw new Error('BAD_CORNERS')
    for (let r = 0; r < n; r++) {
      if (r === i) continue
      const f = A[r][i] / A[i][i]
      for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]
      b[r] -= f * b[i]
    }
  }
  return b.map((v, i) => v / A[i][i])
}

export function warp(canvas, corners) {
  const src = corners.map(([x, y]) => [x * (canvas.width - 1), y * (canvas.height - 1)])
  const dist = (a, b) => Math.hypot(src[a][0] - src[b][0], src[a][1] - src[b][1])
  const W = Math.round(Math.max(dist(0, 1), dist(3, 2))), H = Math.round(Math.max(dist(1, 2), dist(0, 3)))
  if (W < 20 || H < 20) throw new Error('BAD_CORNERS')
  const dst = [[0, 0], [W - 1, 0], [W - 1, H - 1], [0, H - 1]]
  const A = [], b = []
  dst.forEach(([x, y], i) => {
    const [u, v] = src[i]
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u)
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v)
  })
  const h = solve(A, b)
  const from = pixels(canvas), out = makeCanvas(W, H), to = out.getContext('2d').createImageData(W, H)
  const sw = canvas.width, sh = canvas.height
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const d = h[6] * x + h[7] * y + 1
      const u = Math.min(sw - 1.001, Math.max(0, (h[0] * x + h[1] * y + h[2]) / d))
      const v = Math.min(sh - 1.001, Math.max(0, (h[3] * x + h[4] * y + h[5]) / d))
      const x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0
      const i = (y0 * sw + x0) * 4, o = (y * W + x) * 4
      for (let c = 0; c < 3; c++) {
        to.data[o + c] = (from.data[i + c] * (1 - fx) + from.data[i + 4 + c] * fx) * (1 - fy)
          + (from.data[i + sw * 4 + c] * (1 - fx) + from.data[i + sw * 4 + 4 + c] * fx) * fy
      }
      to.data[o + 3] = 255
    }
  }
  out.getContext('2d').putImageData(to, 0, 0)
  return out
}

// பின்னணி வெளிச்சத்தை மதிப்பிட்டு வகுப்பதால் நிழல் குறையும்
// mode: original | magic (நிறத்துடன்) | gray | bw
export function enhance(canvas, mode = 'gray') {
  if (mode === 'original') return canvas
  const step = 16
  const small = makeCanvas(Math.ceil(canvas.width / step), Math.ceil(canvas.height / step))
  const src = pixels(canvas), bg = small.getContext('2d').createImageData(small.width, small.height)
  for (let y = 0; y < small.height; y++) {
    for (let x = 0; x < small.width; x++) {
      let max = 1
      for (let j = y * step; j < Math.min(canvas.height, (y + 1) * step); j++)
        for (let i = x * step; i < Math.min(canvas.width, (x + 1) * step); i++)
          max = Math.max(max, lum(src.data, (j * canvas.width + i) * 4))
      bg.data.set([max, max, max, 255], (y * small.width + x) * 4)
    }
  }
  small.getContext('2d').putImageData(bg, 0, 0)
  const big = makeCanvas(canvas.width, canvas.height)
  const bctx = big.getContext('2d')
  bctx.filter = 'blur(12px)'
  bctx.drawImage(small, 0, 0, small.width * step, small.height * step)
  const light = pixels(big).data
  const out = makeCanvas(canvas.width, canvas.height), res = out.getContext('2d').createImageData(canvas.width, canvas.height)
  for (let i = 0; i < src.data.length; i += 4) {
    const k = 255 / Math.max(40, light[i])
    const fix = (v) => (v * k - 40) * 1.19 // res.data 0..255-க்குள் தானாக வைக்கும்
    if (mode === 'magic') for (let c = 0; c < 3; c++) res.data[i + c] = fix(src.data[i + c])
    else {
      const v = fix(lum(src.data, i))
      res.data[i] = res.data[i + 1] = res.data[i + 2] = mode === 'bw' ? (v > 165 ? 255 : 0) : v
    }
    res.data[i + 3] = 255
  }
  out.getContext('2d').putImageData(res, 0, 0)
  return out
}

export function rotate(canvas, turns) {
  if (!(turns % 4)) return canvas
  const side = turns % 2
  const out = makeCanvas(side ? canvas.height : canvas.width, side ? canvas.width : canvas.height)
  const ctx = out.getContext('2d')
  ctx.translate(out.width / 2, out.height / 2)
  ctx.rotate((turns * Math.PI) / 2)
  ctx.drawImage(canvas, -canvas.width / 2, -canvas.height / 2)
  return out
}

// ID Card-ன் இரு பக்கங்களும் ஒரே A4 தாளில் (அசல் அளவுக்கு அருகில்: 85.6 x 54 mm)
export function idSheet(cards) {
  const W = 1414, H = 2000, mm = W / 210
  const out = makeCanvas(W, H), ctx = out.getContext('2d')
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H)
  const w = Math.round(85.6 * mm), h = Math.round(54 * mm)
  cards.forEach((card, i) => ctx.drawImage(card, (W - w) / 2, Math.round(40 * mm) + i * (h + Math.round(20 * mm)), w, h))
  return out
}

// வெள்ளைத் தாள் கையொப்பம் → பின்னணி இல்லாத (transparent) படம்
export function inkOnly(canvas) {
  const gray = enhance(canvas, 'gray')
  const W = gray.width, H = gray.height
  const image = gray.getContext('2d').getImageData(0, 0, W, H), d = image.data
  let left = W, top = H, right = 0, bottom = 0, ink = 0
  for (let i = 0; i < d.length; i += 4) {
    const alpha = Math.min(255, Math.max(0, (190 - d[i]) * 3))
    d[i] = d[i + 1] = d[i + 2] = 17; d[i + 3] = alpha
    if (alpha < 120) continue
    const x = (i / 4) % W, y = Math.floor(i / 4 / W)
    ink++
    left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y)
  }
  if (ink < 50 || ink > W * H * 0.4) throw new Error('EMPTY')
  gray.getContext('2d').putImageData(image, 0, 0)
  const pad = 12
  left = Math.max(0, left - pad); top = Math.max(0, top - pad)
  right = Math.min(W - 1, right + pad); bottom = Math.min(H - 1, bottom + pad)
  const out = makeCanvas(right - left + 1, bottom - top + 1)
  out.getContext('2d').drawImage(gray, left, top, out.width, out.height, 0, 0, out.width, out.height)
  return out
}
