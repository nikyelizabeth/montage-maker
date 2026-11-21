import { useEffect, useState } from 'react'

/** The dev-only `liveStudio` flag as main reports it (flags:get). Dark (false) until main says otherwise; views never call window.api. */
let cached: boolean | null = null

export function useLiveStudioFlag(): boolean {
  const [on, setOn] = useState<boolean>(cached === true)
  useEffect(() => {
    if (cached !== null) return
    let alive = true
    void window.api.flags().then((f) => {
      cached = f.liveStudio === true
      if (alive) setOn(cached)
    }).catch(() => { cached = false })
    return () => { alive = false }
  }, [])
  return on
}
