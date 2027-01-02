import { LuCrown, LuLock } from 'react-icons/lu'
export default function ToolGrid({ title, tools, premium, unlocked, onPick, t }) {
  if (!tools.length) return null
  return (
    <section>
      <h2 className={premium ? 'gold' : ''}>{premium && <LuCrown />} {title}</h2>
      <div className="grid">
        {tools.map(([Icon, name, color, phase]) => (
          <button key={name} className="card" onClick={() => onPick({ name, phase, premium })}>
            <span className="icon" style={{ color, background: color + '1f' }}><Icon /></span>
            <span>{t.tools[name] || name}</span>
            {premium && !unlocked && <LuLock className="lock" aria-label="Premium" />}
          </button>
        ))}
      </div>
    </section>
  )
}
