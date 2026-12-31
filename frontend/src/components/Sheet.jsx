import { LuCrown, LuCheck } from 'react-icons/lu'
export default function Sheet({ item, onClose, t, a, signedIn, onUpgrade }) {
  if (!item) return null
  const name = t.tools[item.name] || item.name
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        {item.premium ? (
          <>
            <h3 className="gold"><LuCrown /> King PDF Premium</h3>
            <p>{t.premiumSub}</p>
            <div className="price"><b>₹5</b><span>{t.perMonth}</span></div>
            <ul>{t.benefits.map((b) => <li key={b}><LuCheck /> {b}</li>)}</ul>
            <p><b>{t.isPremium.replace('{name}', name)}</b> {!signedIn && a.loginFirst}</p>
            <button className="primary" onClick={onUpgrade}>{a.goPremium}</button>
            <button className="link" onClick={onClose}>{t.later}</button>
          </>
        ) : (
          <>
            <h3>{name}</h3>
            <p>{t.soon.replace('{n}', item.phase)}</p>
            <button className="primary" onClick={onClose}>{t.close}</button>
          </>
        )}
      </div>
    </div>
  )
}
