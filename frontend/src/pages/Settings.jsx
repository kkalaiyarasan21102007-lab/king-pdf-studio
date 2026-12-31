import { LuChevronRight, LuGlobe, LuType, LuStickyNote } from 'react-icons/lu'
import { languages } from '../i18n/index.js'

function Row({ Icon, title, sub, onClick }) {
  return (
    <button className="row" onClick={onClick}>
      <span className="icon"><Icon /></span>
      <span className="grow"><b>{title}</b><small>{sub}</small></span>
      <LuChevronRight />
    </button>
  )
}

export default function Settings({ t, lang, go }) {
  return (
    <div className="list">
      <Row Icon={LuGlobe} title={t.language} sub={languages.find((l) => l[0] === lang)[1]} onClick={() => go('language')} />
      <Row Icon={LuType} title={t.pages.editor} sub={t.soon.replace('{n}', 5)} onClick={() => go('editor')} />
      <Row Icon={LuStickyNote} title={t.pages.notepad} sub={t.soon.replace('{n}', 5)} onClick={() => go('notepad')} />
    </div>
  )
}
