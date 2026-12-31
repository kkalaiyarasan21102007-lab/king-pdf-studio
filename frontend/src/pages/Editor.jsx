import { useEffect, useRef, useState } from 'react'
import { LuBold, LuItalic, LuUnderline, LuHeading2, LuPilcrow, LuList, LuListOrdered, LuAlignLeft, LuAlignCenter, LuAlignRight, LuUndo2, LuRedo2 } from 'react-icons/lu'
import { readBlocks, toDocx, toTxt, toPdf } from '../utils/ocr/export.js'
import Result from '../components/Result.jsx'

const KEY = 'editor-draft'
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } }
const tools = [
  ['bold', 'bold', LuBold], ['italic', 'italic', LuItalic], ['underline', 'underline', LuUnderline],
  ['heading', 'formatBlock', LuHeading2, 'H2'], ['body', 'formatBlock', LuPilcrow, 'DIV'],
  ['bullets', 'insertUnorderedList', LuList], ['numbers', 'insertOrderedList', LuListOrdered],
  ['left', 'justifyLeft', LuAlignLeft], ['center', 'justifyCenter', LuAlignCenter], ['right', 'justifyRight', LuAlignRight],
  ['undo', 'undo', LuUndo2], ['redo', 'redo', LuRedo2],
]

export default function Editor({ e, p }) {
  const doc = useRef(null)
  const [title, setTitle] = useState(() => load().title || '')
  const [out, setOut] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)

  const save = (name = title) => {
    try { localStorage.setItem(KEY, JSON.stringify({ title: name, html: doc.current.innerHTML })); setSaved(true) } catch (err) { setError(err.message) }
    setOut(null)
  }
  useEffect(() => { doc.current.innerHTML = load().html || '' }, [])

  function format(command, value) {
    doc.current.focus()
    document.execCommand(command, false, value)
    save()
  }
  async function exportAs(make) {
    setError(''); setOut(null)
    const blocks = readBlocks(doc.current)
    if (!blocks.some((b) => b.runs?.some((r) => r.text.trim()))) return setError(e.empty)
    setBusy(true)
    const name = title.trim().replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 80) || 'document'
    try { setOut(await make(blocks, name)) } catch (err) { setError(err.message) }
    setBusy(false)
  }
  function clear() {
    if (!window.confirm(e.confirmClear)) return
    doc.current.innerHTML = ''; setTitle(''); save('')
  }

  return (
    <div className="tool">
      <input className="field" value={title} maxLength="120" placeholder={e.title} aria-label={e.title} onChange={(ev) => { setTitle(ev.target.value); save(ev.target.value) }} />
      <div className="docwrap">
        <div className="bar icons">
          {tools.map(([label, command, Icon, value]) => (
            <button key={label} title={e[label]} aria-label={e[label]} onMouseDown={(ev) => ev.preventDefault()} onClick={() => format(command, value)}><Icon /></button>
          ))}
        </div>
        <div ref={doc} className="doc" contentEditable role="textbox" aria-multiline="true" aria-label={e.write} data-placeholder={e.write}
          onInput={() => save()}
          onDrop={(ev) => ev.preventDefault()}
          onPaste={(ev) => { ev.preventDefault(); document.execCommand('insertText', false, ev.clipboardData.getData('text/plain')) }} />
      </div>
      {saved && <small>{e.saved}</small>}
      <div className="bar">
        <button disabled={busy} onClick={() => exportAs(toDocx)}>DOCX</button>
        <button disabled={busy} onClick={() => exportAs(toPdf)}>PDF</button>
        <button disabled={busy} onClick={() => exportAs(toTxt)}>TXT</button>
        <button onClick={clear}>{e.clear}</button>
      </div>
      <small>{e.pdfNote}</small>
      {busy && <p className="note" role="status">{p.working}</p>}
      {error && <p className="note error" role="alert">{error}</p>}
      {out && <Result file={out} p={p} />}
    </div>
  )
}
