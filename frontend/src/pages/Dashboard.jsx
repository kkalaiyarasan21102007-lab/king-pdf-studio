import Recent from '../components/Recent.jsx'
import ToolGrid from '../components/ToolGrid.jsx'
import { freeTools, premiumTools } from '../data/tools.js'
export default function Dashboard({ query, onPick, unlocked, owner, p, t }) {
  const q = query.trim().toLowerCase()
  const match = (list) => list.filter(([, n]) => `${n} ${t.tools[n] || ''}`.toLowerCase().includes(q))
  const free = match(freeTools), paid = q ? match(premiumTools) : [] // premium-க்குத் தனி tab; தேடும்போது மட்டும் இங்கே
  return (
    <>
      <ToolGrid title={t.free} tools={free} onPick={onPick} t={t} />
      <ToolGrid title={t.editor} tools={paid} premium unlocked={unlocked} onPick={onPick} t={t} />
      {!free.length && !paid.length && <p>{t.none}</p>}
      {!q && <Recent owner={owner} t={t} p={p} />}
    </>
  )
}
