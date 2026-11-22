import { useEffect, useState } from 'react'

/** The dev-only `imageStudio` flag as main reports it (flags:get). Dark (false) until main says otherwise; views never call window.api for it. */
let cached: boolean | null = null

export function useImageStudioFlag(): boolean {
  const [on, setOn] = useState<boolean>(cached === true)
  useEffect(() => {
    // Strict Mode remount: a prior fetch may have filled `cached` while this instance was unmounted.
    // Always sync local state from cache; never return early without setOn (that left Image page dark).
    if (cached !== null) {
      setOn(cached === true)
      return
    }
    let alive = true
    void window.api
      .flags()
      .then((f) => {
        cached = f.imageStudio === true
        if (alive) setOn(cached)
      })
      .catch(() => {
        cached = false
        if (alive) setOn(false)
      })
    return () => {
      alive = false
    }
  }, [])
  return on
}
