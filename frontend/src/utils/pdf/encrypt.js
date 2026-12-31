// PDF Standard Security Handler: V4 / R4, AES-128 (PDF 1.6)
import { PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFRawStream, PDFStream, PDFString } from 'pdf-lib'

const PAD = Uint8Array.from('28bf4e5e4e758a4164004e56fffa01082e2e00b6d0683e802f0ca9fe6453697a'.match(/../g), (h) => parseInt(h, 16))
const SHIFT = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21]
const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0)

export function md5(data) {
  const size = ((data.length + 8 >> 6) + 1) * 64
  const buf = new Uint8Array(size)
  buf.set(data); buf[data.length] = 0x80
  const view = new DataView(buf.buffer)
  view.setUint32(size - 8, (data.length * 8) >>> 0, true)
  view.setUint32(size - 4, Math.floor(data.length / 2 ** 29), true)
  const h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476]
  for (let off = 0; off < size; off += 64) {
    let [a, b, c, d] = h
    for (let i = 0; i < 64; i++) {
      let f, g
      if (i < 16) { f = (b & c) | (~b & d); g = i } else if (i < 32) { f = (d & b) | (~d & c); g = (5 * i + 1) % 16 }
      else if (i < 48) { f = b ^ c ^ d; g = (3 * i + 5) % 16 } else { f = c ^ (b | ~d); g = (7 * i) % 16 }
      const sum = (a + f + K[i] + view.getUint32(off + g * 4, true)) | 0
      const s = SHIFT[(i >> 4) * 4 + (i % 4)]
      a = d; d = c; c = b
      b = (b + ((sum << s) | (sum >>> (32 - s)))) | 0
    }
    h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0
  }
  const out = new Uint8Array(16)
  h.forEach((v, i) => new DataView(out.buffer).setUint32(i * 4, v >>> 0, true))
  return out
}

function rc4(key, data) {
  const s = Uint8Array.from({ length: 256 }, (_, i) => i)
  for (let i = 0, j = 0; i < 256; i++) { j = (j + s[i] + key[i % key.length]) & 255; [s[i], s[j]] = [s[j], s[i]] }
  let i = 0, j = 0
  return data.map((byte) => { i = (i + 1) & 255; j = (j + s[i]) & 255; [s[i], s[j]] = [s[j], s[i]]; return byte ^ s[(s[i] + s[j]) & 255] })
}
const join = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const p of parts) { out.set(p, at); at += p.length }
  return out
}
const padded = (password) => join(new TextEncoder().encode(password).slice(0, 32), PAD).slice(0, 32)
const rounds = (key, data) => {
  let out = data
  for (let i = 0; i < 20; i++) out = rc4(key.map((b) => b ^ i), out)
  return out
}
const hash50 = (data) => {
  let h = md5(data)
  for (let i = 0; i < 50; i++) h = md5(h)
  return h
}
const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')

export async function encryptPdf(bytes, password) {
  const pdf = await PDFDocument.load(bytes, { updateMetadata: false })
  await pdf.flush()
  const { context } = pdf
  const id = crypto.getRandomValues(new Uint8Array(16))
  const owner = rounds(hash50(padded(hex(crypto.getRandomValues(new Uint8Array(16))))), padded(password))
  const P = new Uint8Array([0xfc, 0xff, 0xff, 0xff])
  const key = hash50(join(padded(password), owner, P, id))
  const user = join(rounds(key, md5(join(PAD, id))), new Uint8Array(16))

  for (const [ref, object] of context.enumerateIndirectObjects()) {
    const n = ref.objectNumber, g = ref.generationNumber
    const objectKey = md5(join(key, [n & 255, (n >> 8) & 255, (n >> 16) & 255, g & 255, (g >> 8) & 255], [0x73, 0x41, 0x6c, 0x54]))
    const aesKey = await crypto.subtle.importKey('raw', objectKey, 'AES-CBC', false, ['encrypt'])
    const aes = async (data) => {
      const iv = crypto.getRandomValues(new Uint8Array(16))
      return join(iv, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CBC', iv }, aesKey, data)))
    }
    const walk = async (value) => {
      if (value instanceof PDFString || value instanceof PDFHexString) return PDFHexString.of(hex(await aes(value.asBytes())))
      if (value instanceof PDFArray) for (let i = 0; i < value.size(); i++) value.set(i, await walk(value.get(i)))
      else if (value instanceof PDFDict) for (const [name, child] of value.entries()) value.set(name, await walk(child))
      return value
    }
    if (object instanceof PDFStream) {
      await walk(object.dict)
      context.assign(ref, PDFRawStream.of(object.dict, await aes(object.getContents())))
    } else context.assign(ref, await walk(object))
  }

  context.trailerInfo.Encrypt = context.register(context.obj({
    Filter: PDFName.of('Standard'), V: 4, R: 4, Length: 128, P: -4,
    O: PDFHexString.of(hex(owner)), U: PDFHexString.of(hex(user)),
    CF: { StdCF: { CFM: PDFName.of('AESV2'), AuthEvent: PDFName.of('DocOpen'), Length: 16 } },
    StmF: PDFName.of('StdCF'), StrF: PDFName.of('StdCF'),
  }))
  context.trailerInfo.ID = context.obj([PDFHexString.of(hex(id)), PDFHexString.of(hex(id))])
  context.header = context.header.constructor.forVersion(1, 6)
  return pdf.save({ useObjectStreams: false, updateFieldAppearances: false })
}
