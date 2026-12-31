import { useEffect, useState } from 'react'
import { LuHouse, LuWrench, LuCamera, LuFolder, LuUser, LuSearch, LuArrowLeft } from 'react-icons/lu'
import Dashboard from './pages/Dashboard.jsx'
import Settings from './pages/Settings.jsx'
import Language from './pages/Language.jsx'
import Sheet from './components/Sheet.jsx'
import Account from './pages/Account.jsx'
import PdfTool, { pdfTools } from './pages/PdfTool.jsx'
import { pdfText } from './i18n/pdf.js'
import Scanner from './pages/Scanner.jsx'
import { scanText } from './i18n/scan.js'
import { strings } from './i18n/index.js'
import { auth } from './i18n/auth.js'
import { supabase } from './services/supabase.js'

const nav = [['home', LuHouse], ['tools', LuWrench], ['scan', LuCamera], ['files', LuFolder], ['profile', LuUser]]
const phase = { scan: 4, files: 8, editor: 5, notepad: 5 }

function savedLang() {
  try { return localStorage.getItem('lang') === 'ta' ? 'ta' : 'en' } catch { return 'en' }
}

export default function App() {
  const [lang, setLang] = useState(savedLang)
  const [page, setPage] = useState('home')
  const [query, setQuery] = useState('')
  const [item, setItem] = useState(null)
  const [session, setSession] = useState(null)
  const [recovering, setRecovering] = useState(false)
  const [tool, setTool] = useState('')
  const t = strings[lang]
  const [scanned, setScanned] = useState(false) // ஒருமுறை திறந்த scan வேலை அழியாமல் இருக்க
  const go = (next) => { if (next === 'scan') setScanned(true); setPage(next) }
  const open = (picked) => {
    if (picked.name === 'Scanner' || picked.name === 'OCR') { go('scan'); window.scrollTo(0, 0) }
    else if (!picked.premium && pdfTools[picked.name]) { setTool(picked.name); setPage('tool'); window.scrollTo(0, 0) }
    else setItem(picked)
  }
  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next)
      if (event === 'PASSWORD_RECOVERY') { setRecovering(true); setPage('profile') }
      if (event === 'SIGNED_OUT') setRecovering(false)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    document.documentElement.lang = lang
    try { localStorage.setItem('lang', lang) } catch { /* storage இல்லையென்றால் விட்டுவிடு */ }
  }, [lang])

  const sub = ['language', 'editor', 'notepad', 'tool'].includes(page)
  const isHome = page === 'home' || page === 'tools'
  const title = isHome ? 'King PDF Studio' : page === 'tool' ? t.tools[tool] || tool : page === 'language' ? t.language : t.pages[page]
  return (
    <div className="app">
      <header>
        <div className="title">
          {sub && <button className="back" aria-label={t.back} onClick={() => setPage(page === 'tool' ? 'home' : 'profile')}><LuArrowLeft /></button>}
          <h1>{title}</h1>
        </div>
        {isHome && <p>{t.welcome}</p>}
        {page === 'language' && <p>{t.chooseLang}</p>}
        {isHome && (
          <label className="search"><LuSearch />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.search} aria-label={t.search} />
          </label>
        )}
      </header>
      <nav>
        {nav.map(([key, Icon]) => (
          <button key={key} className={page === key || (sub && key === (page === 'tool' ? 'home' : 'profile')) ? 'active' : ''} onClick={() => go(key)}>
            <Icon />{t.nav[key]}
          </button>
        ))}
      </nav>
      <main>
        {isHome ? <Dashboard query={query} onPick={open} t={t} />
          : page === 'profile' ? <>
              <Account key={session?.user.id || 'guest'} a={auth[lang]} session={session} recovering={recovering} onRecovered={() => setRecovering(false)} />
              <Settings t={t} lang={lang} go={setPage} />
            </>
          : page === 'tool' ? <PdfTool key={tool} name={tool} p={pdfText[lang]} />
          : page === 'language' ? <Language t={t} lang={lang} setLang={setLang} />
          : page === 'scan' ? null
          : <p className="soon">{t.soon.replace('{n}', phase[page])}</p>}
        {scanned && <div hidden={page !== 'scan'}><Scanner s={scanText[lang]} p={pdfText[lang]} /></div>}
      </main>
      <Sheet item={item} onClose={() => setItem(null)} t={t} />
    </div>
  )
}
