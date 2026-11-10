import { useEffect, useRef, useState } from 'react'
import { cpuPercent, cpuText, diskLow, diskText, saveText, STRIP_HINTS, type CpuSample, type StripSave } from '../../../shared/statusStrip'

interface Props {
  status: StripSave
  /** Whether the project is autosaved (recovery copy kept while unsaved). */
  autosave?: boolean
  /** The studio-specific line (e.g. "Video Studio · 12 clips"). */
  studioLine: string
  /** Sampling period for CPU and disk; 0 turns the sampling off (tests). */
  pollMs?: number
  /** A studio's own live status (e.g. the Music Video studio's lost-audio notice), shown after the studio line. */
  notice?: React.ReactNode
}

/**
 * The shared status strip (SU-2) at the bottom of every studio: save/autosave, the studio line, CPU + disk, and the
 * Ctrl K / ? hints. One component for all studios; each passes only its own line.
 */
export function StatusStrip({ status, autosave = true, studioLine, pollMs = 3000, notice }: Props): React.JSX.Element {
  const [cpu, setCpu] = useState<number | null>(null)
  const [free, setFree] = useState<number | null>(null)
  const prev = useRef<CpuSample | null>(null)

  useEffect(() => {
    if (pollMs <= 0) return
    let alive = true
    const tick = async (): Promise<void> => {
      try {
        const s = await window.api.system.stats()
        if (!alive) return
        setCpu(cpuPercent(prev.current, s.cpu))
        prev.current = s.cpu
        setFree(s.diskFreeBytes)
      } catch {
        // Locked or unavailable: keep the last readings.
      }
    }
    void tick()
    const id = setInterval(() => void tick(), pollMs)
    return () => {
      alive = false
      clearInterval(id)
    }
  }, [pollMs])

  return (
    <footer className="status-strip" data-status-strip aria-label="Status">
      <span className={`strip-save ${status}`} role="status">
        {saveText(status, autosave)}
      </span>
      <span className="strip-studio">{studioLine}</span>
      {notice}
      <span className="strip-spacer" />
      <span className="strip-cpu" title="Processor load of this computer">
        {cpuText(cpu)}
      </span>
      <span className={`strip-disk${diskLow(free) ? ' low' : ''}`} title="Free space on the drive that holds the app data">
        {diskText(free)}
      </span>
      {STRIP_HINTS.map((h) => (
        <span key={h.keys} className="strip-hint" title={h.label}>
          <kbd>{h.keys}</kbd> {h.label}
        </span>
      ))}
    </footer>
  )
}
