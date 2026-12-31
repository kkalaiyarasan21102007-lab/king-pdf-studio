import ToolGrid from '../components/ToolGrid.jsx'
import { freeTools, premiumTools } from '../data/tools.js'
export default function Dashboard({ query, onPick, t }) {
  const q = query.trim().toLowerCase()
  const match = (list) => list.filter(([, n]) => `${n} ${t.tools[n] || ''}`.toLowerCase().includes(q))
  const free = match(freeTools), paid = match(premiumTools)
  return (
    <>
      <ToolGrid title={t.free} tools={free} onPick={onPick} t={t} />
      <ToolGrid title={t.editor} tools={paid} premium onPick={onPick} t={t} />
      {!free.length && !paid.length && <p>{t.none}</p>}
    </>
  )
}
