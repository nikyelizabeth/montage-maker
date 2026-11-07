import { useEffect, useState } from 'react'
import { Dialog } from '../ui/Dialog'
import {
  DEFAULT_PERFORMANCE,
  encoderLabel,
  MODE_LABELS,
  QUALITY_LABELS,
  stageLabel,
  UNTESTED_ENCODERS,
  verifiedEncoders,
  type BenchmarkResult,
  type BenchProgress,
  type Budget,
  type CodecTest,
  type GpuInfo,
  type HwEncoderKind,
  type OutputQuality,
  type PerfMode,
  type PerformanceSettings,
  type PerfSnapshot
} from '../../../shared/perf'

interface Props {
  settings: PerformanceSettings
  /** Jobs that are running, waiting or paused: they keep the settings they were queued with. */
  activeJobs: number
  quality: OutputQuality
  onChange: (p: PerformanceSettings) => void
  onClose: () => void
}

const GB = 2 ** 30
const gb = (b: number): string => `${(b / GB).toFixed(b >= 10 * GB ? 0 : 1)} GB`

function gpuLine(g: GpuInfo): string {
  const parts = [g.integrated ? 'integrated' : g.memoryBytes ? `${gb(g.memoryBytes)} video memory` : null, g.driverVersion ? `driver ${g.driverVersion}` : null]
  return parts.filter(Boolean).join(' · ')
}

function TestRow({ t }: { t: CodecTest }): React.JSX.Element {
  const untuned = t.ok && t.role === 'encode' && UNTESTED_ENCODERS.includes(t.kind as HwEncoderKind)
  return (
    <li className={t.ok ? 'ok' : 'unavailable'}>
      <span className={`pill ${t.ok ? 'done' : ''}`}>{t.ok ? 'works' : 'not available'}</span> {t.label}
      {!t.ok && t.reason && <span className="muted"> — {t.reason}</span>}
      {t.note && <span className="muted"> — {t.note}</span>}
      {untuned && <span className="muted"> — quality settings for this encoder weren't tuned on real hardware during development.</span>}
    </li>
  )
}

function Hardware({ snap, onRetest }: { snap: PerfSnapshot; onRetest: () => void }): React.JSX.Element {
  const hw = snap.hardware
  const byGpu = new Map<number | null, CodecTest[]>()
  for (const t of hw.tests) byGpu.set(t.gpu, [...(byGpu.get(t.gpu) ?? []), t])
  const busy = hw.state !== 'ready'
  return (
    <section>
      <h3>This computer</h3>
      <p className="small">
        {hw.cpuModel} · {hw.logicalCores} threads · {gb(hw.totalRamBytes)} memory ({gb(hw.freeRamBytes)} free)
      </p>
      {hw.testMode && <p className="small warn-text">{hw.testMode}</p>}
      {hw.gpuQueryError && <p className="small warn-text">{hw.gpuQueryError} Everything still works on the CPU.</p>}
      {hw.gpus.length === 0 && !busy && <p className="small muted">No graphics adapters were reported. Video is encoded on the CPU.</p>}
      {hw.gpus.map((g) => (
        <div key={g.index} className="gpu-box">
          <div>
            <strong>{g.name}</strong> <span className="muted small">{gpuLine(g)}</span>
            {g.status !== 'ok' && <span className="pill warn">{g.status === 'no-driver' ? 'no driver' : 'problem'}</span>}
          </div>
          {g.statusText && <p className="small muted">{g.statusText}</p>}
          <ul className="test-list">
            {(byGpu.get(g.index) ?? []).map((t) => (
              <TestRow key={t.id} t={t} />
            ))}
          </ul>
        </div>
      ))}
      {(byGpu.get(null) ?? []).length > 0 && (
        <div className="gpu-box">
          <strong>Other checks</strong>
          <ul className="test-list">
            {byGpu.get(null)!.map((t) => (
              <TestRow key={t.id} t={t} />
            ))}
          </ul>
        </div>
      )}
      <div className="row">
        <span className="muted small">
          {hw.state === 'detecting'
            ? 'Looking for graphics hardware…'
            : hw.state === 'testing'
              ? 'Testing each encoder with a 1-second sample… (the CPU is used until this finishes)'
              : hw.testedAt
                ? `Encoders tested ${new Date(hw.testedAt).toLocaleString()}${hw.fromCache ? ' (re-tested automatically after a driver, GPU or app change)' : ''}.`
                : ''}
        </span>
        <button
          disabled={busy}
          title={busy ? 'The hardware check is already running' : 'Checks the graphics hardware again and re-tests each encoder with a 1-second sample'}
          onClick={onRetest}
        >
          Test again
        </button>
      </div>
    </section>
  )
}

function NumberField({
  label,
  hint,
  value,
  min,
  max,
  step = 1,
  onChange
}: {
  label: string
  hint: string
  value: number
  min: number
  max: number
  step?: number
  onChange: (n: number) => void
}): React.JSX.Element {
  return (
    <label className="perf-field">
      <span>{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        title={`Whole number from ${min.toLocaleString()} to ${max.toLocaleString()}${step > 1 ? ` (arrows step by ${step})` : ''}. Applies to work started from now on.`}
        onChange={(e) => {
          const n = Number(e.target.value)
          if (Number.isFinite(n)) onChange(Math.max(min, Math.min(max, Math.round(n))))
        }}
      />
      <small className="muted">{hint}</small>
    </label>
  )
}

function BudgetSummary({ b }: { b: Budget }): React.JSX.Element {
  return (
    <div className="budget-box small">
      <div>
        Up to <strong>{b.workers}</strong> file{b.workers === 1 ? '' : 's'} converted at once · <strong>{b.segmentWorkers}</strong> montage clips
        prepared at once
      </div>
      <div>
        <strong>{b.threads}</strong> processor threads and about <strong>{gb(b.memoryMB * 1048576)}</strong> of memory for background work ·{' '}
        <strong>{b.scan}</strong> files read at once while browsing
      </div>
      <div>Montage: {stageLabel(b, 'render')}</div>
      <div>Conversions: {stageLabel(b, 'convert').replace(/^Video encoding: /, '')}</div>
      {b.notes.map((n) => (
        <div key={n} className="muted">
          {n}
        </div>
      ))}
    </div>
  )
}

export function Benchmark({ hwReady, quality }: { hwReady: boolean; quality: OutputQuality }): React.JSX.Element {
  const [last, setLast] = useState<BenchmarkResult | null>(null)
  const [progress, setProgress] = useState<BenchProgress>({ running: false, step: '', fraction: 0 })
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState<OutputQuality>(quality)

  useEffect(() => {
    void window.api.perf.lastBenchmark().then(setLast)
    void window.api.perf.benchmarkProgress().then(setProgress)
    return window.api.perf.onBenchmarkProgress(setProgress)
  }, [])

  const run = async (): Promise<void> => {
    setError(null)
    try {
      setLast(await window.api.perf.runBenchmark(q))
    } catch (err) {
      const msg = (err as Error).message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')
      setError(/cancelled/.test(msg) ? 'Benchmark cancelled. Nothing was saved.' : msg)
    }
  }

  return (
    <section>
      <h3>Benchmark (optional)</h3>
      <p className="small muted">
        Generates test media in a temporary folder (deleted afterwards) and times clip preparation, composition and encoding on the CPU and on each
        working hardware encoder. Takes about 1–3 minutes; queued jobs wait meanwhile. Auto doesn't need it — it only uses the result to decide
        whether montage clips are worth preparing on the hardware encoder.
      </p>
      {progress.running ? (
        <>
          <div className="progress-label">
            <span>{progress.step}</span>
            <span>{Math.floor(progress.fraction * 100)}%</span>
          </div>
          <div className="progress">
            <div style={{ width: `${progress.fraction * 100}%` }} />
          </div>
          <div className="row">
            <button className="danger" title="Stops the benchmark and deletes its test media. No result is saved." onClick={() => void window.api.perf.cancelBenchmark()}>
              Cancel benchmark
            </button>
          </div>
        </>
      ) : (
        <div className="row">
          <label className="small">
            Quality{' '}
            <select value={q} title="The export quality level the benchmark measures. It doesn’t change your export settings." onChange={(e) => setQ(e.target.value as OutputQuality)}>
              {(Object.keys(QUALITY_LABELS) as OutputQuality[]).map((k) => (
                <option key={k} value={k}>
                  {QUALITY_LABELS[k]}
                </option>
              ))}
            </select>
          </label>
          <button disabled={!hwReady} title={hwReady ? 'Times the CPU and each working hardware encoder on generated test media (about 1–3 minutes)' : 'Waiting for the encoder tests to finish'} onClick={() => void run()}>
            Run benchmark
          </button>
        </div>
      )}
      {error && <p className="error">{error}</p>}
      {last && !progress.running && (
        <div className="bench-result">
          <p className="small muted">
            Last run {new Date(last.at).toLocaleString()} · {QUALITY_LABELS[last.quality]} quality · {last.workload}
          </p>
          <table className="summary-table bench-table">
            <thead>
              <tr>
                <th>Encoder</th>
                <th title="Encoding the short clip segments">Clips</th>
                <th title="Joining segments per panel and preparing audio">Joining</th>
                <th title="Laying out the panels with the frames discarded: no encoding">Composition only</th>
                <th title="Composition plus encoding of the finished video">Finished video</th>
                <th>Size</th>
                <th title="Similarity to a lossless reference; 1.000 is identical">SSIM</th>
                <th title="Short 1080p video conversion">Conversion</th>
              </tr>
            </thead>
            <tbody>
              {last.runs.map((r) => (
                <tr key={r.encoder.testId ?? 'cpu'}>
                  <td>{encoderLabel(r.encoder)}</td>
                  {r.ok && r.montage ? (
                    <>
                      <td>{(r.montage.segmentsMs / 1000).toFixed(1)} s</td>
                      <td>{(r.montage.stitchMs / 1000).toFixed(1)} s</td>
                      <td>{(r.montage.composeOnlyMs / 1000).toFixed(1)} s</td>
                      <td>
                        {(r.montage.finalMs / 1000).toFixed(1)} s ({Math.round(r.montage.frames / (r.montage.finalMs / 1000))} fps)
                      </td>
                      <td>{(r.montage.sizeBytes / 1048576).toFixed(1)} MB</td>
                      <td>{r.montage.ssim?.toFixed(3) ?? '—'}</td>
                      <td>
                        {r.conversion ? (
                          <>
                            {(r.conversion.ms / 1000).toFixed(1)} s · {Math.round(r.conversion.frames / (r.conversion.ms / 1000))} fps
                            <br />
                            {(r.conversion.sizeBytes / 1048576).toFixed(1)} MB · SSIM {r.conversion.ssim?.toFixed(3) ?? '—'}
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                    </>
                  ) : (
                    <td colSpan={7} className="muted">
                      Didn't finish: {r.error}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="small bench-summary">
            {last.summary.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
          <p className="small muted">Measured on: {last.machine}</p>
        </div>
      )}
    </section>
  )
}

export function PerformanceDialog({ settings, activeJobs, quality, onChange, onClose }: Props): React.JSX.Element {
  const [snap, setSnap] = useState<PerfSnapshot | null>(null)
  const [preview, setPreview] = useState<Budget | null>(null)

  useEffect(() => {
    void window.api.perf.hardware().then(setSnap)
    return window.api.perf.onChanged(setSnap)
  }, [])
  useEffect(() => {
    void window.api.perf.preview(settings).then(setPreview)
  }, [settings, snap])

  const set = (patch: Partial<PerformanceSettings>): void => onChange({ ...settings, ...patch })
  const hw = snap?.hardware
  const cores = hw?.logicalCores ?? 4
  const ramMB = Math.round((hw?.totalRamBytes ?? 8 * GB) / 1048576)
  const verified = hw ? verifiedEncoders(hw) : []
  const custom = settings.mode === 'custom'

  return (
    <Dialog
      title="Performance"
      size="L"
      onClose={onClose}
      actions={
        <>
          <button
            disabled={settings.mode === 'auto' && JSON.stringify(settings) === JSON.stringify(DEFAULT_PERFORMANCE)}
            title={
              settings.mode === 'auto' && JSON.stringify(settings) === JSON.stringify(DEFAULT_PERFORMANCE)
                ? 'Already using the Auto settings'
                : 'Returns every performance setting to Auto. Jobs already queued keep their settings.'
            }
            onClick={() => onChange({ ...DEFAULT_PERFORMANCE })}>
            Reset to Auto
          </button>
          <button className="primary" onClick={onClose}>
            Done
          </button>
        </>
      }
    >
      <div className="perf-dialog">
        {snap ? <Hardware snap={snap} onRetest={() => void window.api.perf.retest()} /> : <p className="muted">Reading hardware…</p>}

        <section>
          <h3>Mode</h3>
          {(Object.keys(MODE_LABELS) as PerfMode[]).map((m) => (
            <label
              key={m}
              className="mode-option"
              title={
                m === 'custom'
                  ? 'Set the encoder, files at a time, threads and memory yourself. Starts from what the current mode uses.'
                  : 'Sets how much of this computer background work may use. Applies to new jobs; never changes export quality.'
              }
            >
              <input
                type="radio"
                name="perf-mode"
                checked={settings.mode === m}
                onChange={() => {
                  if (m !== 'custom' || custom) return set({ mode: m })
                  // Custom starts from what the current mode resolves to, so nothing changes until the user edits it.
                  set({
                    mode: 'custom',
                    maxJobs: preview?.workers ?? settings.maxJobs,
                    cpuThreads: preview?.threads ?? settings.cpuThreads,
                    scanConcurrency: preview?.scan ?? settings.scanConcurrency,
                    memoryMB: preview?.memoryMB ?? settings.memoryMB
                  })
                }}
              />
              <span>
                <strong>{MODE_LABELS[m].label}</strong>
                <small className="muted">{MODE_LABELS[m].hint}</small>
              </span>
            </label>
          ))}

          {custom && (
            <div className="custom-box">
              <label className="perf-field">
                <span>Video encoder</span>
                <select
                  value={settings.encoder}
                  title="Which encoder makes exported and converted video. Hardware encoders are usually faster; quality and file size can differ from the CPU."
                  onChange={(e) => set({ encoder: e.target.value })}
                >
                  <option value="auto">Best working encoder (automatic)</option>
                  <option value="cpu">CPU (x264) only</option>
                  {verified.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <small className="muted">Only encoders that passed a test on this computer are listed.</small>
              </label>
              <label className="check small">
                <input
                  type="checkbox"
                  checked={settings.hardwareSegments}
                  disabled={settings.encoder === 'cpu'}
                  title={settings.encoder === 'cpu' ? 'Not available while the encoder is set to CPU only' : 'Uses the hardware encoder for the short clips prepared before the final encode too'}
                  onChange={(e) => set({ hardwareSegments: e.target.checked })}
                />
                Also prepare montage clips on the hardware encoder
                <small className="muted">
                  {' '}
                  — many short encodes each pay a start-up cost, so this isn't always faster. The benchmark shows whether it helps here.
                </small>
              </label>
              <NumberField
                label="Files at a time"
                hint="Conversions (or montage clips) worked on simultaneously. More can be faster but uses more memory."
                value={settings.maxJobs}
                min={1}
                max={16}
                onChange={(n) => set({ maxJobs: n })}
              />
              <NumberField
                label="Processor threads"
                hint={`How much of the processor (${cores} threads) background work may use. Lower keeps other programs smooth.`}
                value={Math.min(settings.cpuThreads, cores)}
                min={1}
                max={cores}
                onChange={(n) => set({ cpuThreads: n })}
              />
              <NumberField
                label="Files read while browsing"
                hint="How many files are read at once when adding folders and drawing thumbnails."
                value={settings.scanConcurrency}
                min={1}
                max={16}
                onChange={(n) => set({ scanConcurrency: n })}
              />
              <NumberField
                label="Memory (MB)"
                hint="Upper limit for decoding and encoding in the background; work waits rather than going over it."
                value={settings.memoryMB}
                min={256}
                max={Math.round(ramMB * 0.9)}
                step={256}
                onChange={(n) => set({ memoryMB: n })}
              />
            </div>
          )}

          <h3>What this means on this computer</h3>
          {preview ? <BudgetSummary b={preview} /> : <p className="muted small">Working it out…</p>}
          <p className="small muted">
            Performance modes never change resolution, frame rate or quality, and never touch overclocking, drivers or Windows power settings. CPU and
            GPU encoders can produce different quality and file sizes.
          </p>
          {activeJobs > 0 && (
            <p className="small warn-text">
              Changes apply to new jobs. The {activeJobs} job{activeJobs === 1 ? '' : 's'} already in the queue keep{activeJobs === 1 ? 's' : ''} the
              settings {activeJobs === 1 ? 'it was' : 'they were'} queued with.
            </p>
          )}
        </section>

        <Benchmark hwReady={hw?.state === 'ready'} quality={quality} />
      </div>
    </Dialog>
  )
}
