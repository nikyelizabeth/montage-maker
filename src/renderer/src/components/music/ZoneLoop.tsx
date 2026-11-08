import { useEffect, useState } from 'react'
import { Button } from '../../ui/Button'
import { loopAtFileRate } from '../../../../shared/music/sampleSlices'
import type { ZonePatch } from '../../../../shared/music/samplerEdit'

/**
 * DAW-D13c3 cp2: the loop control of one sampler zone. It shows only when a loop is stored for the zone's Library item (found with
 * "Find loop" in the sample browser). Apply sets the zone's loop points in one edit (the caller's undoable `updateZone`); Clear
 * removes them. The points are stored only: native loop playback is a separate task and nothing here reaches the audio engine.
 */
export function ZoneLoop({ assetId, fileRate, index, start, end, apply, refreshKey }: {
  assetId: string | undefined
  fileRate: number
  index: number
  start: number | undefined
  end: number | undefined
  apply: (patch: ZonePatch) => void
  /** Changes whenever a loop may have been stored (the browser's Find loop). */
  refreshKey: unknown
}): React.JSX.Element | null {
  const [found, setFound] = useState<{ loopStartSample: number; loopEndSample: number } | null>(null)
  useEffect(() => {
    let live = true
    setFound(null)
    if (!assetId) return
    void window.api.library.loopStored(assetId).then((r) => { if (live && r) setFound(loopAtFileRate(r.loop, r.sampleRate, fileRate)) }).catch(() => undefined)
    return () => { live = false }
  }, [assetId, fileRate, refreshKey])
  const has = start !== undefined && end !== undefined
  if (!found && !has) return null
  const secs = (n: number): string => (n / fileRate).toFixed(2)
  return (
    <span data-testid={`sampler-loop-${index}`} className="small">
      {has && <span className="muted" data-testid={`sampler-loop-set-${index}`}> Loop {secs(start)}–{secs(end)} s </span>}
      {found && !(has && start === found.loopStartSample && end === found.loopEndSample) &&
        <Button data-testid={`sampler-loop-apply-${index}`} onClick={() => apply(found)}>Apply found loop</Button>}
      {has && <Button data-testid={`sampler-loop-clear-${index}`} onClick={() => apply({ loopStartSample: undefined, loopEndSample: undefined })}>Clear loop</Button>}
    </span>
  )
}
