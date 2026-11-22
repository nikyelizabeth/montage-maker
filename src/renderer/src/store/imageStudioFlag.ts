import { useEffect, useState } from 'react'

/** The dev-only `imageStudio` flag as main reports it (flags:get). Dark (false) until main says otherwise; views never call window.api for it. */
let cached: boolean | null = null

export function useImageStudioFlag(): boolean {
  const [on, setOn] = useState<boolean>(cached === true)
  useEffect(() => {
    if (cached !== null) return
    let alive = true
    void window.api.flags().then((f) => {
      cached = f.imageStudio === true
      if (alive) setOn(cached)
    }).catch(() => { cached = false })
    return () => { alive = false }
  }, [])
  return on
}
