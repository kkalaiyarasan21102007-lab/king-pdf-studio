import { useEffect, useRef } from 'react'

// Android back button (browser back) இந்தத் திரையை மட்டும் மூடும். UI-லிருந்து மூட history.back()
export function useBack(active, close) {
  const latest = useRef(close)
  latest.current = close
  useEffect(() => {
    if (!active) return
    if (!window.history.state?.overlay) window.history.pushState({ overlay: true }, '')
    const onPop = () => latest.current()
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [active])
}
