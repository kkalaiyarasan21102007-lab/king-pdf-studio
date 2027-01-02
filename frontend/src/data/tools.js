import * as I from 'react-icons/lu'
// Amazon Appstore build: payment Amazon In-App Purchase மூலம் மட்டும்
export const STORE_BUILD = import.meta.env.VITE_STORE === 'amazon'
// [icon, பெயர், நிறம், எந்த Phase]
export const freeTools = [
  [I.LuFolderOpen, 'Open PDF', '#2563eb', 3], [I.LuEye, 'PDF Viewer', '#0891b2', 3],
  [I.LuImage, 'PDF to Image', '#db2777', 3], [I.LuFileText, 'PDF to Text', '#7c3aed', 3],
  [I.LuFileArchive, 'PDF to ZIP', '#a16207', 3], [I.LuFileImage, 'Image to PDF', '#16a34a', 3],
  [I.LuFileType, 'Text to PDF', '#ea580c', 3], [I.LuCamera, 'Scanner', '#0d9488', 4],
  [I.LuScanText, 'OCR', '#4f46e5', 4], [I.LuShare2, 'Share PDF', '#0284c7', 3],
  [I.LuInfo, 'PDF Info', '#475569', 3],
  [I.LuFileOutput, 'PDF to Word', '#1d4ed8', 3], [I.LuFileInput, 'Word to PDF', '#1e40af', 3],
  [I.LuQrCode, 'QR Code', '#111827', 3],
]
export const premiumTools = [
  [I.LuCombine, 'Merge PDF', '#dc2626'], [I.LuScissors, 'Split PDF', '#9333ea'],
  [I.LuImagePlus, 'Add from Gallery', '#059669'], [I.LuRuler, 'Page Size', '#d97706'],
  [I.LuRotateCw, 'Rotate', '#2563eb'], [I.LuTrash2, 'Delete Pages', '#e11d48'],
  [I.LuArrowUpDown, 'Rearrange', '#0891b2'], [I.LuLock, 'Add Password', '#475569'],
  [I.LuLockOpen, 'Remove Password', '#4d7c0f'], [I.LuSignature, 'Signature', '#7c2d12'],
  [I.LuPencil, 'Edit Text', '#c026d3'], [I.LuImages, 'Add Image', '#0f766e'],
  [I.LuDroplet, 'Watermark', '#0369a1'], [I.LuMinimize2, 'Compress', '#b45309'],
  [I.LuPenLine, 'Annotate', '#be185d'], [I.LuHighlighter, 'Highlight', '#854d0e'],
  [I.LuCrop, 'Crop', '#4338ca'], [I.LuHash, 'Page Numbers', '#0e7490'],
].map((t) => [...t, 6])
