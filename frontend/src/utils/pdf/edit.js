import { BlendMode, PDFDocument, degrees, rgb } from 'pdf-lib'
import JSZip from 'jszip'
import { openPdf, renderPage } from './index.js'
import { encryptPdf } from './encrypt.js'
import { textBox, wordImage } from './words.js'

const A4 = [595.28, 841.89]
export const SIZES = { A4, A5: [419.53, 595.28], Letter: [612, 792], Legal: [612, 1008] }
const baseName = (f) => f.name.replace(/\.[^.]+$/, '')
const out = (bytes, file, suffix) => new File([bytes], `${baseName(file)}-${suffix}.pdf`, { type: 'application/pdf' })

export async function load(file) {
  try { return await PDFDocument.load(await file.arrayBuffer()) }
  catch (e) { throw /encrypted/i.test(e.message) ? new Error('LOCKED') : e }
}

// "1-3, 5" → [[0,1,2],[4]]
export function parseRanges(text, total) {
  const groups = text.split(',').map((part) => {
    const m = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/)
    const from = Number(m?.[1]), to = Number(m?.[2] || m?.[1])
    if (!m || from < 1 || to > total || from > to) throw new Error('RANGE')
    return Array.from({ length: to - from + 1 }, (_, i) => from - 1 + i)
  })
  return groups
}

async function pick(source, indices) {
  const pdf = await PDFDocument.create()
  for (const page of await pdf.copyPages(source, indices)) pdf.addPage(page)
  return pdf
}

export async function merge(files) {
  if (files.length < 2) throw new Error('TWO')
  const pdf = await PDFDocument.create()
  for (const file of files) {
    const source = await load(file)
    for (const page of await pdf.copyPages(source, source.getPageIndices())) pdf.addPage(page)
  }
  return out(await pdf.save(), files[0], 'merged')
}

export async function split(file, ranges) {
  const source = await load(file)
  const total = source.getPageCount()
  const groups = ranges.trim() ? parseRanges(ranges, total) : source.getPageIndices().map((i) => [i])
  if (groups.length === 1) return out(await (await pick(source, groups[0])).save(), file, 'split')
  const zip = new JSZip()
  for (const [i, group] of groups.entries()) zip.file(`part-${i + 1}.pdf`, await (await pick(source, group)).save())
  return new File([await zip.generateAsync({ type: 'blob' })], `${baseName(file)}-split.zip`, { type: 'application/zip' })
}

// pages: [{ index, turn }] — rearrange, delete, rotate
export async function arrange(file, pages) {
  if (!pages.length) throw new Error('NOPAGES')
  const pdf = await pick(await load(file), pages.map((p) => p.index))
  pdf.getPages().forEach((page, i) => page.setRotation(degrees((page.getRotation().angle + pages[i].turn) % 360)))
  return out(await pdf.save(), file, 'pages')
}

// Screen-ல் தெரியும் செவ்வகத்தை (0..1) PDF coordinates ஆக மாற்றுதல் (page rotation உட்பட)
export function place(page, { x: u, y: v, w, h }) {
  const box = page.getCropBox()
  const turn = ((page.getRotation().angle % 360) + 360) % 360
  const at = (a, b) => {
    if (turn === 90) return [box.x + b * box.width, box.y + a * box.height]
    if (turn === 180) return [box.x + (1 - a) * box.width, box.y + b * box.height]
    if (turn === 270) return [box.x + (1 - b) * box.width, box.y + (1 - a) * box.height]
    return [box.x + a * box.width, box.y + (1 - b) * box.height]
  }
  const [x, y] = at(u, v + h)
  const side = turn % 180 !== 0
  return { x, y, width: w * (side ? box.height : box.width), height: h * (side ? box.width : box.height), rotate: degrees(turn) }
}

export async function stampImage(file, index, rect, png) {
  const pdf = await load(file)
  const page = pdf.getPage(index)
  page.drawImage(await pdf.embedPng(png), place(page, rect))
  return out(await pdf.save(), file, 'edited')
}

// ஒவ்வொரு பக்கத்திலும் எண். position: bc (கீழ் நடு), br (கீழ் வலது), tr (மேல் வலது)
export async function pageNumbers(file, { position, start, total }) {
  const first = Number(start)
  if (!Number.isInteger(first) || first < 0 || first > 100000) throw new Error('NUMBER')
  const pdf = await load(file)
  const pages = pdf.getPages()
  for (const [i, page] of pages.entries()) {
    const box = page.getCropBox()
    const sideways = Math.abs(page.getRotation().angle % 180) === 90
    const width = sideways ? box.height : box.width, height = sideways ? box.width : box.height
    const image = wordImage(total ? `${first + i} / ${first + pages.length - 1}` : String(first + i), [20, 20, 20])
    const size = 11, w = (image.ratio * size) / width, h = (size * 1.35) / height
    const x = position === 'bc' ? (1 - w) / 2 : 1 - w - 36 / width
    const y = position === 'tr' ? 20 / height : 1 - h - 18 / height
    page.drawImage(await pdf.embedPng(image.png), place(page, { x, y, w, h }))
  }
  return out(await pdf.save(), file, 'numbered')
}

// தொட்ட சொற்களை பின்னணி நிறத்தால் மூடி, புதிய எழுத்தை வரைதல்
export async function replaceWords(file, changes) {
  const done = changes.filter((c) => c.text !== c.old)
  if (!done.length) throw new Error('NEED')
  const pdf = await load(file)
  for (const change of done) {
    const page = pdf.getPage(change.page - 1)
    const [r, g, b] = change.bg.map((v) => v / 255)
    page.drawRectangle({ ...place(page, change), color: rgb(r, g, b) })
    if (!change.text) continue
    const next = textBox(change)
    page.drawImage(await pdf.embedPng(next.png), place(page, next.box))
  }
  return out(await pdf.save(), file, 'edited')
}

export async function mark(file, index, rect, kind) {
  const pdf = await load(file)
  const page = pdf.getPage(index)
  if (kind === 'highlight') page.drawRectangle({ ...place(page, rect), color: rgb(1, 0.9, 0), blendMode: BlendMode.Multiply })
  else page.drawRectangle({ ...place(page, { ...rect, y: rect.y + rect.h - 0.003, h: 0.003 }), color: rgb(0.8, 0.1, 0.1) })
  return out(await pdf.save(), file, kind)
}

export async function crop(file, rect, only) {
  const pdf = await load(file)
  const pages = only === null ? pdf.getPages() : [pdf.getPage(only)]
  for (const page of pages) {
    const { x, y, width, height, rotate } = place(page, rect)
    const turn = rotate.angle
    // place() தரும் anchor-லிருந்து சுழலாத box-ஐக் கணக்கிடுதல்
    const box = turn === 90 ? [x - height, y, height, width] : turn === 180 ? [x - width, y - height, width, height]
      : turn === 270 ? [x, y - width, height, width] : [x, y, width, height]
    page.setCropBox(...box)
  }
  return out(await pdf.save(), file, 'cropped')
}

export async function watermark(file, png, opacity) {
  const pdf = await load(file)
  const image = await pdf.embedPng(png)
  for (const page of pdf.getPages()) {
    const side = page.getRotation().angle % 180 !== 0
    const box = page.getCropBox()
    const shown = side ? box.height : box.width
    const w = 0.8, h = (w * shown * image.height / image.width) / (side ? box.width : box.height)
    page.drawImage(image, { ...place(page, { x: (1 - w) / 2, y: (1 - h) / 2, w, h }), opacity })
  }
  return out(await pdf.save(), file, 'watermark')
}

export async function addImages(file, images) {
  const pdf = await load(file)
  for (const { bytes } of images) {
    const image = await pdf.embedJpg(bytes)
    const page = pdf.addPage(A4)
    const fit = image.scaleToFit(A4[0] - 40, A4[1] - 40)
    page.drawImage(image, { x: (A4[0] - fit.width) / 2, y: (A4[1] - fit.height) / 2, ...fit })
  }
  return out(await pdf.save(), file, 'added')
}

// ஒவ்வொரு பக்கத்தையும் படமாக்கி புதிய PDF (சுருக்குதல், password நீக்குதல், page size)
async function raster(doc, scale, quality, onProgress, size) {
  const pdf = await PDFDocument.create()
  const canvas = document.createElement('canvas')
  for (let i = 1; i <= doc.numPages; i++) {
    onProgress(i, doc.numPages)
    await renderPage(doc, i, canvas, scale)
    const image = await pdf.embedJpg(canvas.toDataURL('image/jpeg', quality))
    const view = (await doc.getPage(i)).getViewport({ scale: 1 })
    const target = !size ? [view.width, view.height] : view.width > view.height ? [size[1], size[0]] : size
    const page = pdf.addPage(target)
    const k = Math.min(target[0] / view.width, target[1] / view.height)
    page.drawImage(image, { x: (target[0] - view.width * k) / 2, y: (target[1] - view.height * k) / 2, width: view.width * k, height: view.height * k })
  }
  return pdf.save()
}

export async function compress(file, level, onProgress) {
  const [scale, quality] = level === 'small' ? [1, 0.5] : [1.5, 0.7]
  const bytes = await raster(await openPdf(file), scale, quality, onProgress)
  if (bytes.length >= file.size) throw new Error('NOSMALLER')
  return out(bytes, file, 'compressed')
}

export async function pageSize(file, name, onProgress) {
  return out(await raster(await openPdf(file), 2, 0.9, onProgress, SIZES[name]), file, name)
}

export async function addPassword(file, password) {
  if (password.length < 4) throw new Error('SHORT')
  await load(file)
  return out(await encryptPdf(await file.arrayBuffer(), password), file, 'locked')
}

export async function removePassword(file, password, onProgress) {
  const doc = await openPdf(file, password)
  return out(await raster(doc, 2, 0.9, onProgress), file, 'unlocked')
}
