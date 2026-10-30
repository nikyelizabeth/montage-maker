import { useEffect, useState } from 'react'
import type { JobSummary } from '../../../shared/jobs'
import type { PerfStatus } from '../../../shared/perf'

/** Measured usage while a job runs. Anything that can't be measured reliably says so instead of guessing. */
export function PerfStrip({ job }: { job: JobSummary | null }): React.JSX.Element | null {
  const [s, setS] = useState<PerfStatus | null>(null)
  const running = job?.status === 'running'

  useEffect(() => {
    if (!running) return
    let alive = true
    const tick = (): void => {
      void window.api.perf.status().then((v) => alive && setS(v))
    }
    tick()
    const id = setInterval(tick, 2000)
    return () => {
      alive = false
      clearInterval(id)
    }
  }, [running])

  if (!job) return null
  return (
    <div className="perf-strip small">
      {job.stages && <div>{job.stages}</div>}
      {job.fallback && <div className="warn-text">{job.fallback}</div>}
      {running && s && (
        <>
          <div>
            {s.running.length ? s.running.map((r) => `${r.label}: ${r.count}`).join(' · ') : 'Waiting for resources'} · {s.processes} FFmpeg process
            {s.processes === 1 ? '' : 'es'} · {s.threadsInUse}/{s.threadBudget} processor threads reserved
          </div>
          <div className="muted">
            Whole computer CPU {s.cpuPercent == null ? '…' : `${s.cpuPercent}%`} · app memory {s.appMemoryMB.toLocaleString()} MB (FFmpeg
            memory not measured)
            {s.gpu
              ? ` · ${s.gpu.name}: GPU ${s.gpu.utilization ?? '?'}%, encoder ${s.gpu.encoder ?? '?'}%, ${s.gpu.sessions ?? '?'} encode session${s.gpu.sessions === 1 ? '' : 's'}, ${s.gpu.memoryUsedMB?.toLocaleString() ?? '?'} MB video memory used`
              : s.gpuNote
                ? ` · ${s.gpuNote}`
                : ''}
          </div>
          {s.blocked.map((b) => (
            <div key={b.id} className="warn-text">
              {b.label} is switched off for this session: {b.reason}
            </div>
          ))}
        </>
      )}
    </div>
  )
}
