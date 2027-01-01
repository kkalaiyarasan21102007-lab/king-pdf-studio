// CI சோதனை: உருவாக்கிய QR-ஐ app பயன்படுத்தும் jsQR படிக்கிறதா
import jsQR from 'jsqr'
import QRCode from 'qrcode'
const text = 'https://king-pdf-studio.vercel.app/?q=தமிழ்'
const { modules } = QRCode.create(text)
const scale = 6, quiet = 4, side = (modules.size + quiet * 2) * scale
const data = new Uint8ClampedArray(side * side * 4).fill(255)
for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
  const mx = Math.floor(x / scale) - quiet, my = Math.floor(y / scale) - quiet
  if (mx >= 0 && my >= 0 && mx < modules.size && my < modules.size && modules.get(my, mx)) data.fill(0, (y * side + x) * 4, (y * side + x) * 4 + 3)
}
const got = jsQR(data, side, side)?.data
if (got !== text) throw new Error(`QR read failed: ${got}`)
console.log('QR OK')
