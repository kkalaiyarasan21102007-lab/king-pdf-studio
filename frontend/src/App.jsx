import { useEffect, useState } from 'react'
import { LuHouse, LuCamera, LuFolder, LuUser, LuCrown, LuSearch, LuArrowLeft, LuCircleCheck } from 'react-icons/lu'
import Dashboard from './pages/Dashboard.jsx'
import Reminder from './pages/Reminder.jsx'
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
import Editor from './pages/Editor.jsx'
import Notepad from './pages/Notepad.jsx'
import { editText } from './i18n/edit.js'
import EditTool from './pages/EditTool.jsx'
import { premiumUntil } from './services/premium.js'
import Premium from './components/Premium.jsx'
import AmazonPremium from './components/AmazonPremium.jsx'
import Redeem from './components/Redeem.jsx'
import { restore } from './services/amazon.js'
import Files from './pages/Files.jsx'
import { STORE_BUILD } from './data/tools.js'
import { accountText } from './i18n/account.js'
import ToolGrid from './components/ToolGrid.jsx'
import { premiumTools } from './data/tools.js'
import { askNotifications, remindExpiry } from './services/notify.js'

const nav = [['home', LuHouse], ['premium', LuCrown], ['scan', LuCamera], ['files', LuFolder], ['profile', LuUser]]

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
  const [ready, setReady] = useState(!supabase) // login நிலை தெரியும் வரை காத்திரு
  const [skipped, setSkipped] = useState(() => { try { return localStorage.getItem('skipLogin') === '1' } catch { return false } })
  const skip = (value) => { setSkipped(value); try { localStorage.setItem('skipLogin', value ? '1' : '0') } catch { /* storage இல்லை */ } }
  useEffect(() => { askNotifications() }, [])
  const t = strings[lang]
  const [dark, setDark] = useState(() => { try { return localStorage.getItem('theme') === 'dark' } catch { return false } })
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    try { localStorage.setItem('theme', dark ? 'dark' : 'light') } catch { /* storage இல்லை */ }
  }, [dark])
  const [scanned, setScanned] = useState(false) // ஒருமுறை திறந்த scan வேலை அழியாமல் இருக்க
  const [premium, setPremium] = useState(null)
  const uid = session?.user.id
  useEffect(() => {
    let live = true
    setPremium(null)
    const read = () => premiumUntil(uid).then((until) => { if (live) setPremium(until) }).catch(() => {})
    read()
    // Amazon subscription புதுப்பிப்பை app திறக்கும்போது சரிபார்த்தல்
    if (STORE_BUILD && uid) restore().then(read).catch(() => {})
    return () => { live = false }
  }, [uid])
  const refreshPremium = async () => setPremium(await premiumUntil(uid))
  const [from, setFrom] = useState('premium') // editor-லிருந்து திரும்ப வேண்டிய tab
  const active = Boolean(premium) && new Date(premium) > new Date()
  // Android back: ஒவ்வொரு திரையும் browser history-ல் பதிவாகும்; back முந்தைய திரைக்குப் போகும்
  const go = (next) => {
    const state = window.history.state
    // editor / முழுத்திரை பதிவுகள் மேலே இருந்தால் முதலில் அவற்றை நீக்கு
    if (state?.edit || state?.overlay) {
      window.addEventListener('popstate', () => go(next), { once: true })
      return window.history.go(-(state.edit || 1))
    }
    const depth = state?.app ? state.depth : 0
    if (next === 'scan') setScanned(true)
    if (next === 'home') { if (depth) return window.history.go(-depth) }
    else if (!depth || (state.app === 'profile' && next !== 'profile' && ['language', 'editor', 'notepad', 'reminder'].includes(next))) window.history.pushState({ app: next, depth: depth + 1 }, '')
    else window.history.replaceState({ app: next, depth }, '')
    setPage(next)
  }
  useEffect(() => {
    const onPop = (ev) => { if (!ev.state?.edit && !ev.state?.overlay) setPage(ev.state?.app || 'home') }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  const open = (picked) => {
    if (picked.name === 'Scanner' || picked.name === 'OCR') { go('scan'); window.scrollTo(0, 0) }
    else if (picked.premium && active) { setFrom(page === 'premium' ? 'premium' : 'home'); setTool(picked.name); setPage('edit'); window.scrollTo(0, 0) }
    else if (!picked.premium && pdfTools[picked.name]) { setTool(picked.name); go('tool'); window.scrollTo(0, 0) }
    else setItem(picked)
  }
  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next)
      setReady(true)
      if (event === 'PASSWORD_RECOVERY') { setRecovering(true); setPage('profile') }
      if (event === 'SIGNED_OUT') { setRecovering(false); skip(false) }
    })
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    document.documentElement.lang = lang
    try { localStorage.setItem('lang', lang) } catch { /* storage இல்லையென்றால் விட்டுவிடு */ }
  }, [lang])

  const sub = ['language', 'editor', 'notepad', 'reminder', 'tool', 'edit'].includes(page)
  useEffect(() => { remindExpiry(premium, accountText[lang]) }, [premium, lang])
  const isHome = page === 'home'
  const title = isHome ? 'King PDF Studio' : page === 'tool' || page === 'edit' ? t.tools[tool] || tool : page === 'language' ? t.language : t.pages[page]
  if (!ready) return null
  if (supabase && !session && !skipped) return (
    <div className="app gate">
      <header>
        <h1>King PDF Studio</h1>
        <p>{accountText[lang].gate}</p>
      </header>
      <main>
        <Account a={auth[lang]} session={null} recovering={false} onRecovered={() => {}} />
        <button className="link" onClick={() => skip(true)}>{accountText[lang].skip}</button>
        <button className="link" onClick={() => setLang(lang === 'en' ? 'ta' : 'en')}>{lang === 'en' ? 'தமிழ்' : 'English'}</button>
      </main>
    </div>
  )
  return (
    <div className="app">
      <header>
        <div className="title">
          {sub && <button className="back" aria-label={t.back} onClick={() => window.history.back()}><LuArrowLeft /></button>}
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
          <button key={key} className={page === key || (sub && key === (page === 'edit' ? from : page === 'tool' ? 'home' : 'profile')) ? 'active' : ''} onClick={() => go(key)}>
            <Icon />{t.nav[key]}
          </button>
        ))}
      </nav>
      <main>
        {isHome ? <Dashboard query={query} onPick={open} unlocked={active} owner={uid || ''} p={pdfText[lang]} t={t} />
          : page === 'profile' ? <>
              <Account key={session?.user.id || 'guest'} a={auth[lang]} session={session} recovering={recovering} onRecovered={() => setRecovering(false)} />
              
              <Settings t={t} lang={lang} go={go} />
              <label className="row check"><input type="checkbox" checked={dark} onChange={(ev) => setDark(ev.target.checked)} /> {editText[lang].dark}</label>
            </>
          : page === 'tool' ? <PdfTool key={tool} name={tool} p={pdfText[lang]} e={editText[lang]} />
          : page === 'reminder' ? <Reminder p={pdfText[lang]} />
          : page === 'editor' ? <Editor e={editText[lang]} p={pdfText[lang]} />
          : page === 'notepad' ? <Notepad key={session?.user.id || 'guest'} e={editText[lang]} uid={session?.user.id} />
          : page === 'edit' ? <EditTool key={tool} name={tool} e={editText[lang]} p={pdfText[lang]} onExit={() => setPage(from)} />
          : page === 'language' ? <Language t={t} lang={lang} setLang={setLang} />
          : page === 'scan' ? null
          : page === 'files' ? <Files a={accountText[lang]} uid={uid} p={pdfText[lang]} />
          : null}
        {scanned && <div hidden={page !== 'scan'}><Scanner s={scanText[lang]} p={pdfText[lang]} onExit={() => go('home')} /></div>}
        {page === 'premium' && (
          <>
            {active && <p className="note premium-on" role="status"><LuCircleCheck /> {accountText[lang].premiumOn.replace('{d}', new Date(premium).toLocaleString(lang === 'ta' ? 'ta-IN' : 'en-IN', { dateStyle: 'medium', timeStyle: 'short' }))}</p>}
            {active && <ToolGrid key="tools" title={t.editor} tools={premiumTools} premium unlocked={active} onPick={open} t={t} />}
            {session && !recovering && (STORE_BUILD
                ? <AmazonPremium key={'p' + uid} a={accountText[lang]} lang={lang} until={premium} onPaid={refreshPremium} />
                : <Premium key={'p' + uid} a={accountText[lang]} lang={lang} email={session.user.email} until={premium} onPaid={refreshPremium} />)}
            {session && !recovering && <Redeem key={'r' + uid} a={accountText[lang]} lang={lang} onDone={refreshPremium} />}
            {!session && <div className="auth"><span>{accountText[lang].loginFirst}</span><button className="primary" onClick={() => { skip(false) }}>{auth[lang].login}</button></div>}
            {!active && <ToolGrid key="tools" title={t.editor} tools={premiumTools} premium unlocked={active} onPick={open} t={t} />}
          </>
        )}
      </main>
      <Sheet item={item} onClose={() => setItem(null)} t={t} a={accountText[lang]} signedIn={Boolean(session)} onUpgrade={() => { setItem(null); go('premium'); window.scrollTo(0, 0) }} />
    </div>
  )
}
