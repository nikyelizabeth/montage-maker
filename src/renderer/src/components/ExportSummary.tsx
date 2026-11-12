import { Popover } from '../ui'

/**
 * Normal export view summary (3511c): one line of what will be made, who it suits, whether this PC has proven it,
 * and a small "Why this?" popover (no paragraph text in the dialog). Live region, so a goal change is announced.
 */
export function ExportSummary(p: {
  line: string
  /** "Recommended for YouTube." — absent for custom settings. */
  recommendedFor?: string
  /** true = a test export passed on this PC; false = not tested yet (MP4 H.264 only); undefined = not a per-PC test (audio engine). */
  tested?: boolean
  lufs?: number
  /** One or two sentences; absent = no popover (custom settings). */
  why?: string
  custom: boolean
}): React.JSX.Element {
  return (
    <section className="export-summary" aria-live="polite" data-testid="export-summary">
      <div className="export-summary-line">{p.line}</div>
      <div className="export-summary-rec">
        {p.custom ? <span>Custom settings from Advanced.</span> : p.recommendedFor ? <span>Recommended for {p.recommendedFor}.</span> : null}
        {p.tested === true && <span className="ok-text">✓ Tested on this PC.</span>}
        {p.tested === false && <span className="muted">Not tested on this PC yet.</span>}
        {p.lufs !== undefined && <span className="muted">Loudness target {p.lufs.toString().replace('-', '−')} LUFS (advice).</span>}
        {p.why && (
          <Popover label="Why this?" trigger="Why this?">
            <p className="export-why">{p.why}</p>
          </Popover>
        )}
      </div>
    </section>
  )
}
