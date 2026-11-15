import { useEffect, useRef, useState } from 'react'
import { InfoTip } from './InfoTip'
import { formatBytes } from './StorageDialog'
import { formatTime } from '../../../shared/timeline'
import { BASIS_LABELS, CRITICAL_FREE, estimateSizesText, ROLE_LABELS, SPACE_LABELS, type ExportEstimate, type ExportStrategy, type Range, type SpaceStatus, type VolumeNeed } from '../../../shared/estimate'
import type { ExportRequest } from '../../../shared/exportFormats'
import { shortEncoderLabel } from '../../../shared/perf'
import type { Project, StorageInfo, StorageKind } from '../../../shared/types'
import { publishEstimate, useSharedEstimate } from '../store/exportRequest'

interface Props {
  project: Project
  request: ExportRequest | null
  /** Changes whenever anything that affects the export changes. */
  inputKey: string
  quick: boolean
  onStatus: (status: SpaceStatus | null) => void
  onChooseOutputDir: () => void
  /** Opened from the toolbar estimate: scroll the (expanded) details into view once. */
  openDetails?: boolean
  /**
   * Details shown (toggled by "Estimate details" in the footer, 3511c1a). Collapsed, the panel shows only what needs the
   * user (disk-space advice and its buttons); the one-line estimate is in the footer (ExportEstimateFoot).
   */
  expanded: boolean
}

/** Short label per export strategy (3514nab); the reason sentence comes from `exportStrategy` and sits in the "i" popover. */
export const STRATEGY_LABELS: Record<ExportStrategy, string> = {
  copy: 'Joined from rendered scenes',
  remux: 'Reused picture',
  shared: 'Made together',
  full: 'Rendered'
}

/** One entry per output that carries a strategy; empty for an older reply without one (then nothing is shown). */
export function strategyItems(est: ExportEstimate): Array<{ file: string; label: string; reason: string }> {
  const items = est.batches.flatMap((b) =>
    b.strategy && STRATEGY_LABELS[b.strategy] ? [{ file: b.label, label: STRATEGY_LABELS[b.strategy], reason: b.reason ?? '' }] : []
  )
  // Same label+reason on every row → one shared line ("All N files: Made together").
  if (items.length > 1 && items.every((it) => it.label === items[0].label && it.reason === items[0].reason)) {
    return [{ file: `All ${items.length} files`, label: items[0].label, reason: items[0].reason }]
  }
  return items
}

/** The estimate's "How it's made" value: a short label per output, the plain reason behind "i". */
export function EstimateStrategy({ est }: { est: ExportEstimate }): React.JSX.Element | null {
  const items = strategyItems(est)
  if (items.length === 0) return null
  const many = items.length > 1 || (est.batches.length > 1 && items[0]?.file.startsWith('All '))
  const shared = items.length === 1 && est.batches.length > 1 && items[0].file.startsWith('All ')
  return (
    <span className="estimate-strategy" data-testid="export-estimate-strategy">
      {items.map((it, i) => (
        <span key={i} className="estimate-strategy-item">
          {i > 0 && <span className="muted"> · </span>}
          {(many || shared) && <span className="muted">{it.file}: </span>}
          {it.label}{' '}
          {it.reason && (
            <InfoTip topic={shared || items.length === 1 ? 'how this export is made' : `how ${it.file} is made`}>{it.reason}</InfoTip>
          )}
        </span>
      ))}
    </span>
  )
}

/**
 * "≈ 2.7 MB" ("≈ 3.1 MB for 3 files" when it is the total of several), "up to 3 s", "51 GB free" for the summary line
 * and the footer, and the estimate's encoder ("CPU (x264)"), which the summary line names too (3514nbb1a: one label).
 */
export function estimateParts(est: ExportEstimate): { size: string; time: string; free: string | null; encoder: string } {
  const out = est.volumes.find((v) => v.roles.includes('output'))
  const files = est.durations.length
  return {
    encoder: shortEncoderLabel(est.encoderLabel),
    size: `≈ ${formatBytes(est.size.mid)}${files > 1 ? ` for ${files.toLocaleString()} files` : ''}`,
    time: timeRange(est.time),
    free: out && out.free !== null ? `${formatBytes(Math.max(0, out.free - out.reserved))} free` : null
  }
}

/** The footer's one estimate line: "≈ 2.7 MB · up to 3 s · 51 GB free". */
export function estimateFootLine(est: ExportEstimate): string {
  const p = estimateParts(est)
  return [p.size, p.time, p.free].filter(Boolean).join(' · ')
}

/** Footer: the one-line estimate and the "Estimate details" disclosure (board 01/02). */
export function ExportEstimateFoot({ expanded, onExpanded }: { expanded: boolean; onExpanded: (v: boolean) => void }): React.JSX.Element {
  const { est, error, busy } = useSharedEstimate()
  return (
    <span className="export-foot-summary export-foot-estimate muted" data-testid="export-foot-estimate" aria-live="polite">
      <span className={busy ? 'updating' : undefined}>{est ? estimateFootLine(est) : error ? 'Couldn’t estimate this export' : 'Estimating…'}</span>{' '}
      <button
        type="button"
        className="link"
        aria-expanded={expanded}
        data-testid="export-estimate-details"
        title={expanded ? 'Hide the breakdown' : 'Show time, size and disk space in detail, for each file and drive'}
        onClick={() => onExpanded(!expanded)}
      >
        {expanded ? '▾' : '▸'} Estimate details
      </button>
    </span>
  )
}

const DEBOUNCE_MS = 450
/** Free space changes while the dialog is open; checked again this often. */
const REFRESH_MS = 30_000

/** "40 s", "3 min", "1 h 20 min". */
export function shortDuration(sec: number): string {
  if (sec < 1) return 'under 1 s'
  if (sec < 60) return `${Math.round(sec)} s`
  if (sec < 3600) {
    const m = sec / 60
    return `${m < 10 ? Math.round(m * 2) / 2 : Math.round(m)} min`
  }
  const h = Math.floor(sec / 3600)
  const m = Math.round((sec - h * 3600) / 60)
  return m ? `${h} h ${m} min` : `${h} h`
}

export function timeRange(r: Range): string {
  const lo = shortDuration(r.low)
  const hi = shortDuration(r.high)
  if (r.high < 1) return lo
  if (r.low < 1) return `up to ${hi}`
  if (lo === hi) return `about ${lo}`
  // "2–4 min" rather than "2 min–4 min" when the units match.
  const unit = (s: string): string => s.replace(/^[\d.]+\s*/, '')
  if (unit(lo) === unit(hi) && !lo.includes('h ')) return `${lo.replace(/\s*\D+$/, '')}–${hi}`
  return `${lo} – ${hi}`
}

export function bytesRange(r: Range, fixed = false): string {
  const lo = formatBytes(r.low)
  const hi = formatBytes(r.high)
  if (lo === hi || (fixed && r.high < r.low * 1.25)) return `about ${formatBytes(r.mid)}`
  return `${lo} – ${hi}`
}

const STATUS_CLASS: Record<SpaceStatus, string> = { ready: 'ok', low: 'warn', insufficient: 'bad', unknown: 'warn' }

function volumeLine(v: VolumeNeed): string {
  if (v.free === null) return `${v.name} free space can't be read`
  const reserved = v.reserved > 0 ? ` (${formatBytes(v.reserved)} of it is needed by exports queued ahead)` : ''
  return `${v.name} ${formatBytes(v.free)} free${reserved}`
}

/** What needs to happen for this drive, in plain words. */
function volumeAdvice(v: VolumeNeed): string | null {
  const free = v.free === null ? null : Math.max(0, v.free - v.reserved)
  if (v.status === 'insufficient' && free !== null) {
    return `${v.name} needs at least ${formatBytes(v.need.low + CRITICAL_FREE - free)} more free space: at least ${formatBytes(v.need.low)} is needed, ${formatBytes(CRITICAL_FREE)} has to stay free while it renders, and ${formatBytes(free)} is free.`
  }
  if (v.status === 'low' && free !== null) {
    return `${v.name} may run short: up to ${formatBytes(v.need.high)} may be needed, plus a ${formatBytes(v.margin)} safety margin, and ${formatBytes(free)} is free.`
  }
  if (v.status === 'unknown') return `The free space on ${v.name} can't be checked. Make sure it has at least ${formatBytes(v.need.high + v.margin)} free.`
  return null
}

const REVIEW_ROWS: { kind: StorageKind; label: string; help: string }[] = [
  { kind: 'renderCache', label: 'Prepared clips (render cache)', help: 'Made again when needed, but this export then has to prepare them again (slower, and it needs that space back while it runs).' },
  { kind: 'proxies', label: 'Preview copies', help: 'Small copies the live preview plays; made again when needed.' },
  { kind: 'thumbnails', label: 'Thumbnails', help: 'Library previews; made again when needed.' }
]

/** App-made files that are safe to remove (never originals, exports, backups or recovery data). */
function CacheReview({ onChanged }: { onChanged: () => void }): React.JSX.Element {
  const [info, setInfo] = useState<StorageInfo | null>(null)
  const [busy, setBusy] = useState<StorageKind | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const refresh = (): void => void window.api.storage.info().then(setInfo)
  useEffect(refresh, [])
  return (
    <div className="cache-review">
      <p className="small">
        These are files the app made and can make again. Originals, finished exports, project backups and recovery data are never offered here, and nothing is removed
        without you choosing it.
      </p>
      {!info ? (
        <p className="muted small">Measuring…</p>
      ) : (
        <ul>
          {REVIEW_ROWS.map((r) => {
            const u = info.usage[r.kind]
            return (
              <li key={r.kind} className="row">
                <span>
                  <strong>{r.label}</strong> · {formatBytes(u.bytes)}
                  <div className="hint">{r.help}</div>
                </span>
                <button
                  disabled={!u.files || busy !== null}
                  title={
                    !u.files
                      ? 'Nothing to remove here'
                      : busy !== null
                        ? 'Wait for the current removal to finish'
                        : `Delete these app-made files to free about ${formatBytes(u.bytes)}. The app makes them again when needed.`
                  }
                  onClick={async () => {
                    setBusy(r.kind)
                    setMessage(null)
                    const res = await window.api.storage.clear(r.kind)
                    setBusy(null)
                    if (!res.ok) setMessage(res.error ?? 'Could not remove it.')
                    refresh()
                    onChanged()
                  }}
                >
                  {busy === r.kind ? 'Removing…' : 'Remove'}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {message && <p className="warn-text small">{message}</p>}
    </div>
  )
}

/**
 * Time, size and disk space for the export as it is set up now. Recalculated (debounced, in the main
 * process) when the settings change; a newer request makes older answers stale, and they are dropped.
 */
export function ExportEstimatePanel({ project, request, inputKey, quick, onStatus, onChooseOutputDir, openDetails, expanded }: Props): React.JSX.Element | null {
  const [est, setEst] = useState<ExportEstimate | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const detailsRef = useRef<HTMLElement>(null)
  const [review, setReview] = useState(false)
  const [tick, setTick] = useState(0)
  const [sampling, setSampling] = useState<{ step: string; fraction: number } | null>(null)
  const [sampleMsg, setSampleMsg] = useState<string | null>(null)
  const token = useRef(0)
  const latest = useRef({ project, request })
  latest.current = { project, request }

  useEffect(() => {
    const mine = ++token.current
    setBusy(true)
    publishEstimate({ busy: true })
    const t = window.setTimeout(() => {
      const { project: p, request: r } = latest.current
      void window.api.estimateExport(p, r, mine).then((reply) => {
        if (reply.token !== token.current || 'stale' in reply) return
        setBusy(false)
        if ('error' in reply) {
          setError(reply.error)
          setEst(null)
          onStatus(null)
          publishEstimate({ busy: false, est: null, error: reply.error })
        } else {
          setError(null)
          setEst(reply.estimate)
          onStatus(reply.estimate.status)
          publishEstimate({ busy: false, est: reply.estimate, error: null })
        }
      })
    }, tick ? 0 : DEBOUNCE_MS)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputKey, tick])

  useEffect(() => {
    const t = window.setInterval(() => setTick((n) => n + 1), REFRESH_MS)
    return () => window.clearInterval(t)
  }, [])

  const shownDetails = useRef(false)
  useEffect(() => {
    if (!openDetails || !est || shownDetails.current) return
    shownDetails.current = true
    detailsRef.current?.scrollIntoView({ block: 'start' })
  }, [openDetails, est])

  useEffect(() => window.api.onSampleProgress((p) => setSampling((s) => (s ? p : s))), [])
  // Closing the dialog stops a sample that is still running.
  useEffect(() => () => void window.api.cancelSample(), [])

  const runSample = async (): Promise<void> => {
    setSampling({ step: 'Starting', fraction: 0 })
    setSampleMsg(null)
    const { project: p, request: r } = latest.current
    const reply = await window.api.sampleExport(p, r)
    setSampling(null)
    if ('error' in reply) setSampleMsg(`Couldn’t measure a sample: ${reply.error}`)
    else if ('cancelled' in reply) setSampleMsg('Sample cancelled.')
    else {
      const { seconds, tookMs } = reply.sample
      setSampleMsg(`Measured a ${Math.round(seconds * 10) / 10} s sample of the video (it took ${shortDuration(tookMs / 1000)}); the estimate now uses it.`)
      setTick((n) => n + 1)
    }
  }

  if (!est) {
    if (!expanded) return null
    return (
      <section className="export-estimate" aria-live="polite">
        <h3>Estimate</h3>
        {error ? <p className="warn-text small">Couldn’t estimate this export: {error}</p> : <p className="muted small">Estimating…</p>}
      </section>
    )
  }

  const count = est.durations.length
  const sameLength = est.durations.every((d) => Math.abs(d - est.durations[0]) < 0.05)
  const length = sameLength ? formatTime(est.durations[0]) : est.durations.map((d) => formatTime(d)).join(', ')
  const bad = est.volumes.filter((v) => v.status !== 'ready')
  const outputVolume = est.volumes.find((v) => v.roles.includes('output'))
  const finishAt = new Date(Date.now() + ((est.waiting?.mid ?? 0) + est.time.mid) * 1000)

  // Disk-space advice needs the user, so it stays in the body when the details are collapsed.
  const space = (
    <>
      {bad.map((v) => {
        const advice = volumeAdvice(v)
        return advice ? (
          <p key={v.id} className={v.status === 'insufficient' ? 'error small' : 'warn-text small'}>
            {advice}
          </p>
        ) : null
      })}
      {bad.length > 0 && (
        <div className="row estimate-actions">
          {bad.some((v) => v.id === outputVolume?.id) && (
            <button title="Pick an output folder on a drive with more free space" onClick={onChooseOutputDir}>
              Choose another output folder…
            </button>
          )}
          <button
            title={review ? 'Hide the list of removable app files' : 'See files the app made and can make again (such as the render cache) and free space by removing them'}
            onClick={() => setReview(!review)}
          >{review ? 'Hide removable app files' : 'Review removable app files…'}</button>
          {bad.some((v) => v.roles.includes('work') || v.roles.includes('cache')) && (
            <span className="muted small">The temporary and cache folders can’t be moved in this version.</span>
          )}
        </div>
      )}
      {review && <CacheReview onChanged={() => setTick((n) => n + 1)} />}
    </>
  )

  if (!expanded) {
    return bad.length > 0 ? (
      <section className="export-estimate" data-testid="export-estimate-space">
        {space}
      </section>
    ) : null
  }

  return (
    <section ref={detailsRef} className={`export-estimate${busy ? ' updating' : ''}`} aria-busy={busy} data-testid="export-estimate-panel">
      <h3>
        Estimate{' '}
        <InfoTip topic="how exact the estimate is">
          Times come from this computer’s own measurements when there are any (earlier exports, the benchmark, or a sample), otherwise from built-in rough rates. The
          range shows how far off it could reasonably be. File size depends on what is in the pictures for most formats, so it is a range too. Disk space includes
          every temporary file the export makes, at its largest moment.
        </InfoTip>
        <span className={`pill basis basis-${est.basis}`}>{BASIS_LABELS[est.basis]}</span>
      </h3>
      <dl className="estimate-summary">
        <dt>
          Video length{' '}
          <InfoTip topic="video length">How long the finished video plays. This is not how long exporting takes.</InfoTip>
        </dt>
        <dd>
          {count > 1 ? `${count} videos · ${sameLength ? `${length} each` : length}` : length}
          <span className="muted small">
            {' '}
            · {estimateSizesText(est)} · {est.fps} fps · {est.formatLabel} · {est.encoderLabel}
          </span>
        </dd>
        <dt>
          Export time{' '}
          <InfoTip topic="export time">
            How long this computer will probably take to make the {count > 1 ? 'videos' : 'video'}: preparing clips, composing, encoding and checking the result.
          </InfoTip>
        </dt>
        <dd>
          <strong>{timeRange(est.time)}</strong>
          {est.waiting && <span className="muted small"> · starts after the exports queued ahead ({timeRange(est.waiting)})</span>}
          <span className="muted small"> · done around {finishAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
        </dd>
        {strategyItems(est).length > 0 && (
          <>
            <dt>How it’s made</dt>
            <dd>
              <EstimateStrategy est={est} />
            </dd>
          </>
        )}
        <dt>
          File size{' '}
          <InfoTip topic="file size">
            {est.size.kind === 'fixed'
              ? 'This format writes at a steady rate, so the size is predictable.'
              : 'This format keeps the quality steady, so busy, detailed pictures make bigger files than calm ones. The real size depends on the content.'}
          </InfoTip>
        </dt>
        <dd>
          {bytesRange(est.size, est.size.kind === 'fixed')}
          {count > 1 ? ' in total' : ''}
        </dd>
        <dt>
          Temporary and cache{' '}
          <InfoTip topic="temporary and cache space">
            Extra space for prepared clips (kept in the render cache for next time) and temporary work files (removed when each video is finished). Files already in the
            cache are reused and not counted again.
          </InfoTip>
        </dt>
        <dd>{bytesRange(est.extra)}</dd>
        <dt>
          Peak extra space{' '}
          <InfoTip topic="peak extra space">The most extra disk space the export uses at any moment, including the finished file{count > 1 ? 's' : ''}.</InfoTip>
        </dt>
        <dd>
          {est.volumes
            .filter((v) => v.need.high > 0)
            .map((v) => `${bytesRange(v.need)} on ${v.name}`)
            .join(' · ') || 'none'}
        </dd>
        <dt>Free space</dt>
        <dd>{est.volumes.map(volumeLine).join(' · ')}</dd>
        <dt>Disk space</dt>
        <dd>
          <span className={`pill status-${STATUS_CLASS[est.status]}`}>{SPACE_LABELS[est.status]}</span>
        </dd>
      </dl>

      {space}

      {(est.needsSample || sampling || sampleMsg) && (
        <div className="estimate-sample">
          {est.needsSample && (
            <p className="muted small">
              There isn’t enough data from this computer yet for a reliable time estimate, so this one uses built-in rough rates. It gets better after each export, or
              you can measure a short sample now.
            </p>
          )}
          {sampling ? (
            <div className="row">
              <progress value={sampling.fraction} max={1} aria-label="Sample progress" />
              <span className="small">{sampling.step}…</span>
              <button title="Stop measuring; the estimate keeps using the rough rates" onClick={() => void window.api.cancelSample()}>
                Cancel
              </button>
            </div>
          ) : (
            est.needsSample && (
              <div className="row">
                <button title="Times a few seconds of this export on this computer (usually under a minute) to make the time estimate more reliable" onClick={() => void runSample()}>
                  Measure a short sample
                </button>
                <InfoTip topic="the sample">
                  Prepares the clips behind the first few seconds of the first scene and composes them with this export’s encoder and quality, usually in under a minute.
                  Your project and media files aren’t changed; the temporary files are removed afterwards, and the clips it prepares are reused by the export.
                </InfoTip>
              </div>
            )
          )}
          {sampleMsg && <p className="small">{sampleMsg}</p>}
        </div>
      )}

      <EstimateDetails est={est} quick={quick} />
    </section>
  )
}

function EstimateDetails({ est, quick }: { est: ExportEstimate; quick: boolean }): React.JSX.Element {
  const many = est.batches.length > 1
  const first = est.batches[0]
  return (
    <div className="estimate-details">
      {many && (
        <table className="estimate-table">
          <caption>Each file</caption>
          <thead>
            <tr>
              <th>File</th>
              <th>Time</th>
              <th>Size</th>
              <th>Clips reused</th>
            </tr>
          </thead>
          <tbody>
            {est.batches.map((b, i) => (
              <tr key={i}>
                <td title={est.outputs[i]}>{b.label}</td>
                <td>{timeRange(b.time)}</td>
                <td>{bytesRange(b.size, b.size.kind === 'fixed')}</td>
                <td>
                  {(b.segments.cached + b.segments.shared).toLocaleString()} of {b.segments.total.toLocaleString()}
                </td>
              </tr>
            ))}
            <tr className="total">
              <td>All</td>
              <td>{timeRange(est.time)}</td>
              <td>{bytesRange(est.size, est.size.kind === 'fixed')}</td>
              <td />
            </tr>
          </tbody>
        </table>
      )}
      {!quick || !many ? (
        <table className="estimate-table">
          <caption>{many ? `Stages of ${first.label}` : 'Stages'}</caption>
          <tbody>
            {first.stages
              .filter((s) => s.high > 0.05)
              .map((s) => (
                <tr key={s.stage}>
                  <td>{s.label}</td>
                  <td className="nowrap">{timeRange(s)}</td>
                  <td className="hint">
                    {s.detail}
                    {s.split && s.split.bound === 'gpu' ? '. The graphics card’s encoder sets the pace.' : ''}
                    {s.split && s.split.bound === 'filter' ? '. Laying out the picture (on the CPU) sets the pace.' : ''}
                    {s.basis !== est.basis && s.high >= 1 ? ` (${BASIS_LABELS[s.basis].toLowerCase()})` : ''}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      ) : null}
      <p className="hint">
        Stages run one after another. Within preparation several clips are made at the same time, and when composing, the encoder works while the picture is laid out,
        so those parts overlap rather than add up.
        {first.segments.total > 0 &&
          ` ${first.segments.cached.toLocaleString()} of ${first.segments.total.toLocaleString()} clip segments are already prepared${first.segments.shared ? `, ${first.segments.shared.toLocaleString()} are made by an earlier file or an export queued ahead` : ''}.`}
        {first.composites.total > 1 && ` ${first.composites.cached} of ${first.composites.total} scenes are already composed.`}
      </p>
      <table className="estimate-table">
        <caption>Disk space by drive</caption>
        <tbody>
          {est.volumes.map((v) => (
            <tr key={v.id}>
              <td>
                <strong>{v.name}</strong>
                <div className="hint">{v.roles.map((r) => ROLE_LABELS[r]).join(', ')}</div>
              </td>
              <td>
                {v.items.map((it) => (
                  <div key={it.label}>
                    {it.label}: {bytesRange(it.bytes)}
                  </div>
                ))}
                <div>
                  <strong>Peak: {bytesRange(v.need)}</strong> · safety margin {formatBytes(v.margin)}
                </div>
                <div className="hint">{volumeLine(v)}</div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="hint">
        Paths on the same drive share its free space and are counted together. Files already in the render cache take no new space. A drive counts as Ready when it has
        room for the largest likely amount plus a safety margin (10%, at least 1 GB) for estimate error and other programs; it is Insufficient only when even the
        smallest likely amount doesn’t fit with {formatBytes(CRITICAL_FREE)} left over. Space is checked again before each video starts and every few seconds while it
        renders; if a drive drops below {formatBytes(CRITICAL_FREE)} free, the export pauses or stops safely, keeping finished work.
      </p>
      {est.notes.map((n) => (
        <p key={n} className="hint">
          {n}
        </p>
      ))}
      <p className="hint">Worked out in {est.tookMs} ms from the export’s own plan, without reading the media files.</p>
    </div>
  )
}
