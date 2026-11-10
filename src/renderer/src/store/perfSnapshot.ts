import { useEffect, useState } from 'react'
import type { PerfSnapshot } from '../../../shared/perf'

export function usePerfSnapshot(): PerfSnapshot | null {
  const [snap, setSnap] = useState<PerfSnapshot | null>(null)
  useEffect(() => {
    void window.api.perf.hardware().then(setSnap)
    return window.api.perf.onChanged(setSnap)
  }, [])
  return snap
}
