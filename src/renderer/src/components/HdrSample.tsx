import { useState } from 'react'
import { hdrOf, hdrRefusal, formatOf } from '../../../shared/exportFormats'
import type { Project } from '../../../shared/types'
import { withoutFiles } from '../../../shared/montage/generate'
import * as store from '../store/project'

/** HDR export note under the preview: it shows SDR; "Export an HDR sample" renders 5 s from the playhead with the project's settings. */
export function HdrSample({ project, time }: { project: Project; time: number }): React.JSX.Element | null {
  const hdr = hdrOf(project.render)
  const [state, setState] = useState<'idle' | 'busy' | 'queued' | string>('idle')
  if (!hdr) return null
  const refusal = hdrRefusal(formatOf(project.render), hdr)
  const total = project.arrangement.duration
  const start = Math.max(0, Math.min(time, Math.max(0, total - 0.1)))
  const end = Math.min(total, start + 5)
  const run = async (): Promise<void> => {
    setState('busy')
    try {
      const { protection, filePath } = store.getState()
      const request = { scope: 'range' as const, range: { start, end }, name: 'HDR sample', collision: 'number' as const }
      await window.api.addRenderJob(withoutFiles(project, new Set()), [], request, protection?.id ?? null, filePath, null)
      setState('queued')
    } catch (err) {
      setState(err instanceof Error ? err.message : 'Could not start the sample')
    }
  }
  return (
    <div className="hdr-sample muted small" role="note">
      <span>Preview shows SDR. HDR is in the exported file.</span>{' '}
      <button disabled={!!refusal || state === 'busy' || total <= 0} title={refusal ?? 'Exports 5 seconds from the playhead with this project’s export settings; open it from the Jobs list'} onClick={() => void run()}>
        Export an HDR sample (5 s)
      </button>
      {state === 'queued' && <span> Queued: find it in Jobs.</span>}
      {state !== 'idle' && state !== 'busy' && state !== 'queued' && <span className="warn-text"> {state}</span>}
    </div>
  )
}
