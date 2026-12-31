import { languages } from '../i18n/index.js'
export default function Language({ t, lang, setLang }) {
  return (
    <div className="langs">
      {languages.map(([code, native, english, ready]) => (
        <button key={code} disabled={!ready} aria-pressed={lang === code}
          className={'lang' + (lang === code ? ' on' : '')} onClick={() => setLang(code)}>
          <b>{native}</b>
          <small>{lang === code ? t.selected : ready ? english : t.comingSoon}</small>
        </button>
      ))}
    </div>
  )
}
