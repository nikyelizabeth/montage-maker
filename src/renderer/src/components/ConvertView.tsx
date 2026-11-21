import { memo, useMemo, useRef, useState } from 'react'
import { ErrorNotice } from '../ui'
import { Dialog } from '../ui/Dialog'
import { HeicDecoderLabel } from './HeicDecoderLabel'
import { AUDIO_CODECS, AUDIO_FILE_FORMATS, audioSummary, type AudioFileFormat } from '../../../shared/audioQuality'
import {
  audioSeconds,
  convertAudio,
  convertOpUnavailable,
  convertSettingsForBuild,
  DEFAULT_CONVERT,
  OPS,
  outputExt,
  planUnit,
  unitBytes,
  type ConvertOp,
  type ConvertSettings,
  type ConvertSource
} from '../../../shared/convert'
import { EMPTY_FILTER, extOf, makeMatcher, type LibraryFilter } from '../../../shared/filter'
import type { ConvertRequestItem } from '../../../shared/jobs'
import { QUALITY_LABELS, X264_CRF, type OutputQuality } from '../../../shared/perf'
import { formatTime } from '../../../shared/timeline'
import { displayTitle, titleTip } from '../../../shared/titles'
import type { AppSettings, AudioTrack, MediaItem, ScanProgress } from '../../../shared/types'
import { useSelection } from '../selection'
import { AudioQualityPicker } from './AudioQualityPicker'
import { FilterBar } from './FilterBar'
import { ScanStatus } from './MediaLibrary'
import { PlainOutputNote } from './ProtectionDialogs'
import { NO_LIBRARY, OutputDestination, libraryChoice, targetProblem, type OutputTarget } from './OutputDestination'
import { useLibrary } from '../store/library'
import { t } from '../store/i18n'
import { Thumb } from './Thumb'
import { VirtualGrid } from './VirtualGrid'

interface Props {
  media: MediaItem[]
  /** The project's music files: inputs for audio conversion. */
  audio: AudioTrack[]
  settings: AppSettings
  scan: ScanProgress | null
  onSettings: (s: AppSettings) => void
  onImport: (paths: string[], recursive?: boolean) => void
  onCancelScan: () => void
  onQueued: (message: string) => void
}

const SAMPLE_SIZE = 5

const mb = (bytes: number): string =>
  bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`

function Num({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  blank,
  title
}: {
  label: string
  value: number | null
  onChange: (v: number | null) => void
  min?: number
  max?: number
  step?: number
  blank?: string
  title?: string
}): React.JSX.Element {
  return (
    <label className="field" title={title}>
      <span>{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        placeholder={blank}
        value={value ?? ''}
        onChange={(e) => {
          if (e.target.value === '') return onChange(blank ? null : (min ?? 0))
          let v = Number(e.target.value)
          if (min != null) v = Math.max(min, v)
          if (max != null) v = Math.min(max, v)
          onChange(v)
        }}
      />
    </label>
  )
}

function OpSettings({ s, set, quick }: { s: ConvertSettings; set: (p: Partial<ConvertSettings>) => void; quick: boolean }): React.JSX.Element {
  const quality = <Num
      label="JPEG quality"
      title="1–100. Higher keeps more detail but makes bigger files; 85–92 suits most photos. Applies to the converted files only."
      value={s.quality}
      min={1}
      max={100} onChange={(v) => set({ quality: v ?? 90 })} />
  const videoQuality = s.videoQuality ?? 'standard'
  const crf = (
    <>
      <label className="field" title="Mapped to matching settings for each encoder. CPU and GPU encoders can produce different quality and file sizes.">
        <span>Video quality</span>
        <select
          value={videoQuality}
          onChange={(e) => {
            const q = e.target.value as OutputQuality
            set({ videoQuality: q, crf: X264_CRF[q] })
          }}
        >
          {(Object.keys(QUALITY_LABELS) as OutputQuality[]).map((q) => (
            <option key={q} value={q}>
              {QUALITY_LABELS[q]}
            </option>
          ))}
        </select>
      </label>
      <Num
        label="CPU fine-tune (CRF)"
        title="12–35. Only used when the CPU (x264) encodes. Lower is better quality and bigger files; 18–23 looks great, 28 is small."
        value={s.crf}
        min={12}
        max={35}
        onChange={(v) => set({ crf: v ?? X264_CRF[videoQuality] })}
      />
      <p className="hint small">CPU and GPU encoders can produce different quality and file sizes.</p>
    </>
  )
  const size = (
    <>
      <Num
        label="Max width"
        title="Pixels, 16 or more. Results are scaled down to fit, keeping their shape. Leave blank for no width limit."
        value={s.maxWidth}
        min={16}
        blank="any" onChange={(v) => set({ maxWidth: v })} />
      <Num
        label="Max height"
        title="Pixels, 16 or more. Results are scaled down to fit, keeping their shape. Leave blank for no height limit."
        value={s.maxHeight}
        min={16}
        blank="any" onChange={(v) => set({ maxHeight: v })} />
      <label className="check" title="Off: files already smaller than the limits keep their size. On: they are scaled up to fit, which can look soft.">
        <input type="checkbox" checked={s.allowUpscale} onChange={(e) => set({ allowUpscale: e.target.checked })} />
        Enlarge smaller files to fit
      </label>
    </>
  )
  switch (s.op) {
    case 'heicToJpeg':
      return quality
    case 'imageFormat':
      return (
        <>
          <label className="field" title="File format of the converted pictures">
            <span>Save as</span>
            <select value={s.imageFormat} onChange={(e) => set({ imageFormat: e.target.value as 'jpeg' | 'png' })}>
              <option value="jpeg">JPEG (smaller; transparent areas become white)</option>
              <option value="png">PNG (keeps transparency)</option>
            </select>
          </label>
          {s.imageFormat === 'jpeg' && quality}
        </>
      )
    case 'imageConvert':
      return (
        <>
          <label className="field" title="File format of the converted pictures">
            <span>Save as</span>
            <select value={s.imageFormat} onChange={(e) => set({ imageFormat: e.target.value as ConvertSettings['imageFormat'] })}>
              <option value="png">PNG (keeps transparency)</option>
              <option value="jpeg">JPEG (smaller; transparent areas become white)</option>
              <option value="webp">WebP (small; keeps transparency)</option>
            </select>
          </label>
          {s.imageFormat !== 'png' && quality}
          {size}
        </>
      )
    case 'videoToMp4':
    case 'gifToMp4':
    case 'videoToMov':
      return crf
    case 'videoToWebm':
      return (
        <label className="field" title="WebM (VP9) is always encoded by the CPU, so this is the only quality setting.">
          <span>Video quality</span>
          <select value={videoQuality} onChange={(e) => set({ videoQuality: e.target.value as OutputQuality, crf: X264_CRF[e.target.value as OutputQuality] })}>
            {(Object.keys(QUALITY_LABELS) as OutputQuality[]).map((q) => (
              <option key={q} value={q}>
                {QUALITY_LABELS[q]}
              </option>
            ))}
          </select>
        </label>
      )
    case 'videoToGif':
      return (
        <>
          <Num
            label="Width (px)"
            title="GIF width in pixels, 32–1920; height follows the clip's shape. Wider GIFs are much bigger files."
            value={s.gifWidth}
            min={32}
            max={1920} onChange={(v) => set({ gifWidth: v ?? 480 })} />
          <Num
            label="Frames per second"
            title="1–50. More frames move more smoothly but make bigger files; 10–15 is typical for GIFs."
            value={s.gifFps}
            min={1}
            max={50} onChange={(v) => set({ gifFps: v ?? 12 })} />
          <Num
            label="Longest clip (s)"
            title="Seconds, 1–600. Longer videos are skipped unless you set a trim length"
            value={s.gifMaxDuration}
            min={1}
            max={600}
            onChange={(v) => set({ gifMaxDuration: v ?? 10 })}
          />
          <Num
            label="Start at (s)"
            title="Seconds into each clip where the GIF starts (0 or more, in 0.5 s steps). Used with Length below."
            value={s.trimStart}
            min={0}
            step={0.5} onChange={(v) => set({ trimStart: v ?? 0 })} />
          <Num
            label="Length (s)"
            title="Seconds of each clip to turn into a GIF (0.5 or more). Leave blank to use the whole clip"
            value={s.trimDuration}
            min={0.5}
            step={0.5}
            blank="whole clip"
            onChange={(v) => set({ trimDuration: v })}
          />
          <label className="check" title="Off: clips narrower than the width keep their own size. On: they are scaled up, which can look soft.">
            <input type="checkbox" checked={s.allowUpscale} onChange={(e) => set({ allowUpscale: e.target.checked })} />
            Enlarge clips narrower than the width
          </label>
        </>
      )
    case 'resizeImage':
      return (
        <>
          {size}
          <label className="field" title="File format of the resized pictures. “Same format” keeps each file's type, except HEIC, which becomes JPEG.">
            <span>Save as</span>
            <select value={s.resizeFormat} onChange={(e) => set({ resizeFormat: e.target.value as ConvertSettings['resizeFormat'] })}>
              <option value="keep">Same format (HEIC becomes JPEG)</option>
              <option value="jpeg">JPEG</option>
              <option value="png">PNG</option>
            </select>
          </label>
          {s.resizeFormat !== 'png' && quality}
        </>
      )
    case 'resizeVideo':
      return (
        <>
          {size}
          {crf}
        </>
      )
    case 'extractAudio': {
      const q = convertAudio(s)
      const name = AUDIO_CODECS[q.codec].label.replace(/ \(.*\)$/, '')
      return (
        <>
          <label className="field" title="File type of the extracted sound. The quality choices below depend on it.">
            <span>Audio format</span>
            <select value={s.audioFormat} onChange={(e) => set({ audioFormat: e.target.value as AudioFileFormat })}>
              {AUDIO_FILE_FORMATS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
          <AudioQualityPicker container={s.audioFormat} value={q} quick={quick} source="files" onChange={(next) => set({ audioQuality: next })} />
          {q.codec !== 'pcm' && (
            <label className="check small" title="Fastest and loses nothing, but the bitrate above doesn't apply to those files">
              <input type="checkbox" checked={s.audioCopy !== false} onChange={(e) => set({ audioCopy: e.target.checked })} />
              Copy the sound unchanged when it is already {name}
            </label>
          )}
        </>
      )
    }
  }
}

function describe(s: ConvertSettings): string {
  switch (s.op) {
    case 'heicToJpeg':
      return `JPEG quality ${s.quality}, rotated upright`
    case 'imageFormat':
      return s.imageFormat === 'png' ? 'PNG with transparency' : `JPEG quality ${s.quality}`
    case 'imageConvert':
      return `${s.imageFormat.toUpperCase()}${s.imageFormat === 'png' ? '' : ` quality ${s.quality}`}${s.maxWidth || s.maxHeight ? `, fit inside ${s.maxWidth ?? 'any'}×${s.maxHeight ?? 'any'}` : ''}`
    case 'videoToWebm':
      return `WebM (VP9), ${QUALITY_LABELS[s.videoQuality ?? 'standard']} quality`
    case 'videoToMov':
      return `H.264 MOV, ${QUALITY_LABELS[s.videoQuality ?? 'standard']} quality (CPU CRF ${s.crf})`
    case 'videoToMp4':
    case 'gifToMp4':
      return `H.264 MP4, ${QUALITY_LABELS[s.videoQuality ?? 'standard']} quality (CPU CRF ${s.crf})`
    case 'videoToGif':
      return `${s.gifWidth}px wide, ${s.gifFps} fps, clips up to ${s.gifMaxDuration}s${s.trimDuration ? `, ${s.trimDuration}s from ${s.trimStart}s` : ''}${s.allowUpscale ? '' : ', never enlarged'}`
    case 'resizeImage':
    case 'resizeVideo':
      return `fit inside ${s.maxWidth ?? 'any'}×${s.maxHeight ?? 'any'}${s.allowUpscale ? '' : ', never enlarged'}`
    case 'extractAudio':
      return `${s.audioFormat.toUpperCase()} · ${audioSummary(convertAudio(s))}${convertAudio(s).codec !== 'pcm' && s.audioCopy !== false ? ' (copied when already in that codec)' : ''}`
  }
}

interface Plan {
  ok: ConvertSource[]
  skipped: Map<string, ConvertSource[]>
  bytes: number
  seconds: number
  /** Rough processing time, for audio conversions (other conversions depend too much on the pictures). */
  work: number
}

function makePlan(items: ConvertSource[], s: ConvertSettings): Plan {
  const ok: ConvertSource[] = []
  const skipped = new Map<string, ConvertSource[]>()
  let bytes = 0
  let seconds = 0
  let work = 0
  for (const m of items) {
    const p = planUnit(m, s)
    if (p.ok) {
      ok.push(m)
      bytes += unitBytes(m, s)
      seconds += p.length ?? m.naturalDuration ?? 0
      if (s.op === 'extractAudio') work += audioSeconds(s, m.naturalDuration ?? 0)
    } else {
      const list = skipped.get(p.reason) ?? []
      list.push(m)
      skipped.set(p.reason, list)
    }
  }
  return { ok, skipped, bytes, seconds, work }
}

const audioSource = (t: AudioTrack): ConvertSource => ({
  id: `audio:${t.id}`,
  path: t.path,
  name: t.name,
  title: t.title,
  missing: t.missing,
  kind: 'audio',
  naturalDuration: t.duration,
  hasAudio: true,
  size: t.size,
  width: 0,
  height: 0
})

const toRequest = (m: ConvertSource): ConvertRequestItem => ({
  path: m.path,
  root: m.root,
  kind: m.kind,
  naturalDuration: m.naturalDuration,
  hasAudio: m.hasAudio,
  size: m.size,
  width: m.width,
  height: m.height
})

/**
 * The conversion list. Ops the build can't run (GIF in public-safe) stay listed but disabled with the reason, so the
 * user learns why instead of meeting an error when the job runs. `notice` reports a saved op that was swapped out.
 */
export function ConvertOpPicker({ op, notice, onChange }: { op: ConvertOp; notice: string | null; onChange: (op: ConvertOp) => void }): React.JSX.Element {
  return (
    <>
      <label className="field" title="What to do with the selected files. Changing it updates which files are eligible and the settings below.">
        <span>Conversion</span>
        <select value={op} onChange={(e) => onChange(e.target.value as ConvertOp)}>
          {(Object.keys(OPS) as ConvertOp[]).map((o) => {
            const unavailable = convertOpUnavailable(o)
            return (
              <option key={o} value={o} disabled={!!unavailable} title={unavailable ?? undefined}>
                {unavailable ? `${OPS[o].label} (not in this build)` : OPS[o].label}
              </option>
            )
          })}
        </select>
      </label>
      <p className="muted small">{OPS[op].description}</p>
      {op === 'heicToJpeg' && (
        <div className="row" style={{ alignItems: 'center', gap: 8, marginTop: 4 }}>
          <span className="muted small">{t('colour.heic.decoder')}</span>
          <HeicDecoderLabel />
        </div>
      )}
      {notice && (
        <p className="muted small" role="status" data-testid="convert-op-fallback">
          {notice}
        </p>
      )}
    </>
  )
}

export function ConvertView({ media, audio, settings, scan, onSettings, onImport, onCancelScan, onQueued }: Props): React.JSX.Element {
  // Saved settings may name an op this build can't run (GIF in public-safe): use the fallback and say so.
  const fit = useMemo(() => convertSettingsForBuild(settings.convert), [settings.convert])
  const s = fit.settings
  const set = (patch: Partial<ConvertSettings>): void => onSettings({ ...settings, convert: { ...s, ...patch } })
  const [filter, setFilter] = useState<LibraryFilter>(EMPTY_FILTER)
  const [onlyEligible, setOnlyEligible] = useState(true)
  const [recursive, setRecursive] = useState(true)
  const [confirm, setConfirm] = useState<{ sample: boolean } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [presetName, setPresetName] = useState('')
  const [target, setTarget] = useState<OutputTarget>(NO_LIBRARY)
  const lib = useLibrary()
  const targetIssue = targetProblem(target, lib, false)

  const items = useMemo<ConvertSource[]>(() => (audio.length ? [...media, ...audio.map(audioSource)] : media), [media, audio])
  const visible = useMemo(() => {
    const match = makeMatcher<ConvertSource>(filter)
    const accepts = OPS[s.op].accepts
    return items.filter((m) => match(m) && (!onlyEligible || accepts(m)))
  }, [items, filter, onlyEligible, s.op])

  const selection = useSelection(visible)
  const live = useRef(selection)
  live.current = selection
  const onCardClick = useMemo(() => (e: React.MouseEvent, id: string) => live.current.click(e, id), [])

  const selectedItems = useMemo(() => {
    const ids = new Set(selection.ids())
    return ids.size ? visible.filter((m) => ids.has(m.id)) : []
  }, [selection.ids, visible])

  const plan = useMemo(() => makePlan(selectedItems, s), [selectedItems, s])
  const destination = s.destination ?? `${settings.folders?.convert ?? `${settings.outputDir}\\Converted`}\\${OPS[s.op].short}_<date and time>`

  const start = async (sample: boolean): Promise<void> => {
    setError(null)
    const items = (sample ? plan.ok.slice(0, SAMPLE_SIZE) : plan.ok).map(toRequest)
    const res = await window.api.jobs.addConvert(items, s, sample ? SAMPLE_SIZE : null, libraryChoice(target))
    setConfirm(null)
    if (!res.ok) setError(res.error ?? 'Could not start the conversion.')
    else onQueued(`${sample ? 'Sample' : 'Conversion'} of ${res.count!.toLocaleString()} files added to Jobs.`)
  }

  const savePreset = (): void => {
    const name = presetName.trim()
    if (!name) return
    const others = settings.convertPresets.filter((p) => p.name !== name)
    onSettings({ ...settings, convertPresets: [...others, { name, settings: { ...s } }] })
    setPresetName('')
  }

  return (
    <div className="convert-view">
      <section className="panel convert-files">
        <div className="panel-header">
          <h2>
            Files to convert <span className="muted">from your library of {media.length.toLocaleString()}</span>
          </h2>
          <div className="row">
            <button title="Choose pictures and videos to add to the library so they can be converted" onClick={async () => onImport(await window.api.pickFiles('media'))}>
              Add files
            </button>
            <button
              title="Add every picture and video in a folder to the library (and its subfolders when “subfolders” is ticked)"
              onClick={async () => onImport(await window.api.pickFolder(), recursive)}
            >
              Add folder
            </button>
            <label className="check small" title="Also add files inside subfolders">
              <input type="checkbox" checked={recursive} onChange={(e) => setRecursive(e.target.checked)} />
              subfolders
            </label>
          </div>
        </div>
        {scan && <ScanStatus scan={scan} onCancel={onCancelScan} />}
        <FilterBar media={media} filter={filter} onChange={setFilter} matching={visible.length} />
        <div className="library-bar">
          <label className="check small" title="Hide files this conversion can't use. Untick to see everything; unusable selected files are skipped and listed before you start.">
            <input type="checkbox" checked={onlyEligible} onChange={(e) => setOnlyEligible(e.target.checked)} />
            only show {OPS[s.op].acceptsLabel}
          </label>
          <div className="row">
            <span className="muted small">
              {selection.count ? `${selection.count.toLocaleString()} selected` : 'Click, Ctrl+click or Shift+click to select'}
            </span>
            <button
              className="link"
              title={visible.length ? 'Select every file shown by the current filters, including ones scrolled out of view' : 'Nothing to select: no files match the current filters'}
              onClick={selection.selectAllMatching}
            >
              select all matching ({visible.length.toLocaleString()})
            </button>
            {selection.count > 0 && (
              <button className="link" title="Deselect all files" onClick={selection.clear}>
                clear
              </button>
            )}
          </div>
        </div>
        {visible.length === 0 ? (
          <div className="empty">
            {media.length === 0
              ? 'Add files or folders to the library to convert them.'
              : `No ${OPS[s.op].acceptsLabel} match the current filters.`}
          </div>
        ) : (
          <VirtualGrid
            items={visible}
            minCardWidth={140}
            cardHeight={150}
            getKey={(m) => m.id}
            renderCard={(m) => <ConvertCard item={m} selected={selection.has(m.id)} onClick={onCardClick} />}
          />
        )}
      </section>

      <aside className="panel convert-side">
        <h2>Convert</h2>
        <ConvertOpPicker op={s.op} notice={fit.notice} onChange={(op) => set({ op })} />
        <div className="convert-settings">
          <OpSettings s={s} set={set} quick={settings.ui.mode === 'quick'} />
        </div>

        <h3>Save to</h3>
        <p className="small path" title={destination}>
          {destination}
        </p>
        <div className="row">
          <button
            title="Pick the folder the converted files are saved in. By default each run gets a new dated folder."
            onClick={async () => {
              const dir = await window.api.jobs.chooseDestination()
              if (dir) set({ destination: dir })
            }}
          >
            Choose folder…
          </button>
          {s.destination && (
            <button className="link" title="Go back to a new dated folder inside the default Converted folder" onClick={() => set({ destination: null })}>
              use default
            </button>
          )}
        </div>
        <label className="check small" title="Recreate each file's subfolders (relative to the folder it was added from) inside the output folder, instead of putting everything in one folder.">
          <input type="checkbox" checked={s.keepFolders} onChange={(e) => set({ keepFolders: e.target.checked })} />
          Keep the original subfolder structure
        </label>
        <OutputDestination value={target} onChange={setTarget} fileLabel="that folder" />
        <p className="muted small">Originals are never changed or deleted. Name clashes get “ (2)”, “ (3)”… added.</p>

        <h3>Presets</h3>
        <div className="row wrap">
          {settings.convertPresets.map((p) => (
            <span key={p.name} className="preset">
              <button onClick={() => onSettings({ ...settings, convert: { ...DEFAULT_CONVERT, ...p.settings } })} title={`Load this preset's conversion settings: ${describe(p.settings)}`}>
                {p.name}
              </button>
              <button
                className="link"
                title={`Delete the preset “${p.name}” (doesn't affect any files)`}
                aria-label={`Delete preset ${p.name}`}
                onClick={() => onSettings({ ...settings, convertPresets: settings.convertPresets.filter((x) => x.name !== p.name) })}
              >
                ✕
              </button>
            </span>
          ))}
          {settings.convertPresets.length === 0 && <span className="muted small">None saved yet.</span>}
        </div>
        <div className="row">
          <input
            placeholder="Preset name"
            aria-label="Preset name"
            title="Name for saving the current conversion and its settings as a preset. Using an existing name replaces that preset."
            value={presetName} onChange={(e) => setPresetName(e.target.value)} />
          <button
            disabled={!presetName.trim()}
            title={presetName.trim() ? 'Save the current conversion and settings under this name' : 'Type a preset name first'}
            onClick={savePreset}
          >
            Save current
          </button>
        </div>

        <div className="convert-summary">
          <h3>Before you start</h3>
          {selection.count === 0 ? (
            <p className="muted small">Select files on the left (or “select all matching”).</p>
          ) : (
            <>
              <p>
                <strong>{plan.ok.length.toLocaleString()}</strong> of {selection.count.toLocaleString()} selected will be converted
                {plan.bytes > 0 ? <span className="muted"> · ~{mb(plan.bytes)} of output</span> : null}
                {plan.work > 0 ? <span className="muted"> · about {formatTime(Math.max(1, plan.work))} of work</span> : null}
              </p>
              {plan.skipped.size > 0 && (
                <ul className="skip-reasons small">
                  {[...plan.skipped].map(([reason, list]) => (
                    <li key={reason}>
                      {list.length.toLocaleString()} skipped: {reason}
                    </li>
                  ))}
                </ul>
              )}
              <p className="muted small">{describe(s)}</p>
              {target.keepFile && <PlainOutputNote paths={plan.ok.map((m) => m.path)} />}
            </>
          )}
          {error && <ErrorNotice error={error} />}
          <div className="row">
            <button
              disabled={!plan.ok.length || !!targetIssue}
              onClick={() => setConfirm({ sample: true })}
              title={
                !plan.ok.length
                  ? 'Select files this conversion can use first'
                  : targetIssue
                    ? `Unavailable: ${targetIssue}`
                    : `Converts the first ${SAMPLE_SIZE} so you can check the result`
              }
            >
              Try a sample ({Math.min(SAMPLE_SIZE, plan.ok.length)})
            </button>
            <button
              className="primary"
              disabled={!plan.ok.length || !!targetIssue}
              title={
                !plan.ok.length
                  ? 'Select files this conversion can use first'
                  : targetIssue
                    ? `Unavailable: ${targetIssue}`
                    : 'Review a summary, then add the conversion to Jobs. Originals are not changed.'
              }
              onClick={() => setConfirm({ sample: false })}
            >
              Convert {plan.ok.length.toLocaleString()}
            </button>
          </div>
        </div>
      </aside>

      {confirm && (
        <Dialog
          title={confirm.sample ? 'Convert a sample?' : `Convert ${plan.ok.length.toLocaleString()} files?`}
          onClose={() => setConfirm(null)}
          actions={
            <>
              <button onClick={() => setConfirm(null)}>Back</button>
              <button className="primary" onClick={() => void start(confirm.sample)}>
                Start
              </button>
            </>
          }
        >
          <>
            <table className="summary-table">
              <tbody>
                <tr>
                  <th>Conversion</th>
                  <td>{OPS[s.op].label}</td>
                </tr>
                <tr>
                  <th>Settings</th>
                  <td>{describe(s)}</td>
                </tr>
                <tr>
                  <th>Files</th>
                  <td>
                    {(confirm.sample ? Math.min(SAMPLE_SIZE, plan.ok.length) : plan.ok.length).toLocaleString()} will be converted
                    {plan.seconds > 0 && !confirm.sample ? ` (${formatTime(plan.seconds)} of ${s.op === 'extractAudio' ? 'sound' : 'video'})` : ''}
                  </td>
                </tr>
                <tr>
                  <th>Skipped</th>
                  <td>
                    {plan.skipped.size === 0
                      ? 'none'
                      : [...plan.skipped].map(([reason, list]) => (
                          <div key={reason}>
                            {list.length.toLocaleString()} — {reason}
                            <span className="muted">
                              {' '}
                              (e.g. {list.slice(0, 3).map((m) => m.name).join(', ')}
                              {list.length > 3 ? '…' : ''})
                            </span>
                          </div>
                        ))}
                  </td>
                </tr>
                <tr>
                  <th>Saved to</th>
                  <td className="path">
                    {target.keepFile && (
                      <>
                        {destination}
                        {confirm.sample ? '_sample' : ''}
                        {s.keepFolders ? ' (keeping subfolders)' : ''}
                      </>
                    )}
                    {target.library && <div>{target.keepFile ? 'and the Library' : 'The Library only'}</div>}
                  </td>
                </tr>
                <tr>
                  <th>Example</th>
                  <td className="path">
                    {plan.ok[0]?.name} → {plan.ok[0] ? plan.ok[0].name.replace(/\.[^.]+$/, '') + outputExt(s, plan.ok[0].path) : ''}
                  </td>
                </tr>
              </tbody>
            </table>
            <p className="muted small">Originals stay exactly as they are. You can pause or cancel from the Jobs tab.</p>
          </>
        </Dialog>
      )}
    </div>
  )
}

const ConvertCard = memo(function ConvertCard({
  item,
  selected,
  onClick
}: {
  item: ConvertSource
  selected: boolean
  onClick: (e: React.MouseEvent, id: string) => void
}) {
  const info = [
    extOf(item.path).slice(1).toUpperCase(),
    item.width && item.height ? `${item.width}×${item.height}` : '',
    item.naturalDuration != null && item.kind !== 'image' ? formatTime(item.naturalDuration) : '',
    item.size ? mb(item.size) : ''
  ].filter(Boolean)
  return (
    <div className={`card compact ${selected ? 'selected' : ''} ${item.missing ? 'is-missing' : ''}`} onClick={(e) => onClick(e, item.id)}>
      <div className="thumb">
        {item.kind === 'audio' ? (
          <span className="audio-thumb" aria-label="Audio file">
            ♪
          </span>
        ) : (
          <Thumb file={item.path} kind={item.kind} missing={item.missing} preview duration={item.naturalDuration ?? undefined} />
        )}
      </div>
      <div className="card-body">
        <div className="name" title={titleTip(item)}>
          {displayTitle(item)}
        </div>
        <div className="muted small">{info.join(' · ')}</div>
      </div>
    </div>
  )
})
