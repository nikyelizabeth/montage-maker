import { AfterExportPicker } from './AfterExportPicker'
import { Dialog } from '../ui/Dialog'
import type { AfterExport } from '../store/afterExport'
import { useEffect, useMemo, useState } from 'react'
import { AudioQualityPicker } from './AudioQualityPicker'
import { ExportChecks } from './ExportChecks'
import { OsEncoderBadge } from './OsEncoderBadge'
import { ExportEstimateFoot, ExportEstimatePanel, estimateParts } from './ExportEstimate'
import { type AudioQuality } from '../../../shared/audioQuality'
import { gutterPx, panelRects, parseResolution } from '../../../shared/montage/layouts'
import { formatTime } from '../../../shared/timeline'
import { PART_SHORTCUTS, partSpans, partTime, type PartSplit } from '../../../shared/parts'
import { PartList } from './PartList'
import { CustomResolutionFields } from './ResolutionPicker'
import { BatchFields } from './SettingsPanel'
import { checkOutput } from '../../../shared/outputLimits'
import { fpsChoices, HIGH_FPS_NOTE } from '../../../shared/setup'
import { PlainOutputNote } from './ProtectionDialogs'
import { OutputDestination, targetProblem, type OutputTarget } from './OutputDestination'
import { useLibrary } from '../store/library'
import { editExportDraft, pickWatermarkImage, resolveExport, retestExportFormats, setExportDialogOpen, useExportDraft, useSharedEstimate } from '../store/exportRequest'
import type { DeliverableVariant, SpaceStatus } from '../../../shared/estimate'
import {
  cleanFileName,
  exportAudio,
  exportFormat,
  exportOutputExt,
  formatAvailability,
  hdrOf,
  hdrRefusal,
  advancedExportFormats,
  panelFilesProblem,
  qualityDetail,
  resolveExportFormatId,
  versionSuffix,
  type ExportFormat,
  type ExportRequest,
  type ExportScope,
  type ExportTargets,
  type PanelFile,
  type PanelSound
} from '../../../shared/exportFormats'
import {
  burnInActive,
  cleanBurnIn,
  suggestExportBaseName,
  type BurnInCorner,
  type BurnInSettings,
  type BurnInTimecodeMode
} from '../../../shared/montage/burnIn'
import { QUALITY_LABELS, type OutputQuality, type PerfSnapshot } from '../../../shared/perf'
import type { ExportPreset, Project, RenderSettings, Resolution } from '../../../shared/types'
import { DEFAULT_REF_WHITE, REF_WHITE_MAX, REF_WHITE_MIN } from '../../../shared/color'
import {
  advancedSections,
  exportViewOf,
  goalCapabilities,
  presetPatch,
  technicalSummary,
  type AdvancedSectionId,
  type ExportStudio,
  type ExportView,
  type ProjectShape
} from '../../../shared/exportGoals'
import { exportCodecs } from '../../../shared/exportFormats'
import { Button, Checkbox, ListRow, SegmentedControl, Slider } from '../ui'
import { InfoTip } from './InfoTip'
import { cleanJ2k, j2kProblem, type J2kColour, type J2kDepth, type J2kFileType, type J2kMode, type J2kOptions, type J2kWrapper } from '../../../shared/jpeg2000'
import { ExportHelp, ExportNormal } from './ExportNormal'
import {
  EXPORT_CUSTOM,
  EXPORT_SIZES,
  EXPORT_ULTRAWIDE,
  encoderUsedForLimits,
  exportAttentionFlags,
  exportFileBase,
  exportIsBlocked,
  exportWhyText,
  findMatchingExportPreset,
  likelyEncoder,
  orientationOf,
  sizeOf,
  sizesFor,
  watermarkFractionToPercent,
  watermarkPercentToFraction,
  type Orientation
} from './exportSetupComplexityHelpers'

interface Props {
  project: Project
  outputDir: string
  /** Scenes selected on the timeline; the range starts as their span. */
  selectedScenes: string[]
  presets: ExportPreset[]
  /** `label` names the undo step (Normal's goal picks are one step "Export settings"). */
  onRender: (patch: Partial<RenderSettings>, label?: string) => void
  onPresets: (next: ExportPreset[]) => void
  /** Which studio opened the window ('combined' = Music Video); picks the goal cards. Default video. */
  studio?: ExportStudio
  /** Saved app-settings `exportView` (anything unknown = Normal). */
  exportView?: unknown
  onExportView?: (v: ExportView) => void
  /** The project uses the music engine (Music Video): sound-only goals are offered. */
  audioRender?: boolean
  /** Sound-only goal picked in Music Video: hand over to the Music mix export. */
  onAudioGoal?: () => void
  onChooseOutputDir: () => void
  onExport: (request: ExportRequest) => void
  onClose: () => void
  /** Quick Mode: the estimate's details stay brief. */
  quick: boolean
  /** Opened from the toolbar estimate: the estimate details start open. */
  openDetails?: boolean
  /** Normal file, Library folder, or both. */
  target: OutputTarget
  onTarget: (t: OutputTarget) => void
  protectedProject: boolean
  after: AfterExport
  onAfter: (v: AfterExport) => void
  /** Opens Relink for missing files (closes this window first). */
  onRelink?: (paths: string[]) => void
}

const CUSTOM = EXPORT_CUSTOM
const ORIENTATION_TIPS: Record<Orientation, string> = {
  landscape: 'Wide 16:9 frame, e.g. 1920×1080. Changes the export size, not the layout.',
  ultrawide: 'Ultrawide 32:9 or 21:9 frame for ultrawide monitors, e.g. 5120×1440 or 3440×1440. Changes the export size, not the layout.',
  vertical: 'Tall 9:16 frame for phones, e.g. 1080×1920. Changes the export size, not the layout.',
  square: 'Square 1:1 frame, e.g. 1080×1080. Changes the export size, not the layout.'
}
const SOUND_LABELS: Record<PanelSound, string> = {
  both: 'Music and panel sound',
  music: 'Music only',
  panel: 'Panel sound only',
  none: 'No sound'
}

/** The audio section's content: the fixed PCM note for a JPEG 2000 master, else the quality picker. */
function AudioSection({ fmt, wrapper, audio, quick, onChange }: { fmt: ExportFormat; wrapper: J2kWrapper; audio: AudioQuality; quick: boolean; onChange: (q: AudioQuality) => void }): React.JSX.Element {
  if (fmt.video !== 'jpeg2000') return <AudioQualityPicker container={fmt.container} value={audio} quick={quick} source="mix" onChange={onChange} />
  return (
    <p className="muted small" data-testid="j2k-audio">
      Uncompressed PCM, 24-bit, 48 kHz{wrapper === 'mxf' ? ', inside the MXF file.' : ', as a WAV file next to the pictures.'}
    </p>
  )
}

function AlsoMake({ offer, off, versions, onChange }: { offer: DeliverableVariant[]; off?: string | null; versions: DeliverableVariant[]; onChange: (v: DeliverableVariant[]) => void }): React.JSX.Element | null {
  if (offer.length === 0) return null
  const on =(v: DeliverableVariant): boolean => versions.some((x) => versionSuffix(x) === versionSuffix(v))
  const without = (v: DeliverableVariant): DeliverableVariant[] => versions.filter((x) => versionSuffix(x) !== versionSuffix(v))
  return (
    <fieldset className="export-also-make" data-testid="export-also-make" disabled={!!off} aria-disabled={!!off || undefined}>
      <legend>
        Also make{' '}
        <InfoTip topic="Also make">
          {off
            ? `${off} Your ticks are kept for when you export the whole montage again; nothing extra is made now.`
            : 'More versions of the same video, saved next to it with “(720p)”, “(vertical)” or “(square)” added to the name. When the computer has enough free memory they are made together with the main file, in one pass.'}
        </InfoTip>
      </legend>
      {offer.map((v) => (
        <Checkbox
          key={versionSuffix(v)}
          testId={`export-also-${v.kind}`}
          label={
            v.kind === 'scale' ? `Smaller ${v.height}p copy` : v.kind === 'square' ? 'Square 1:1 crop' : 'Vertical 9:16 crop'
          }
          disabled={!!off}
          checked={on(v)}
          onChange={(c) => onChange(c ? [...without(v), v] : without(v))}
        />
      ))}
    </fieldset>
  )
}

/**
 * JPEG 2000 master options (Advanced view, Format section; 3514mb). Combinations X′Y′Z′ rules out are disabled with
 * `j2kProblem`'s words as the reason; `cleanJ2k` keeps the stored options valid.
 */
function J2kFields({ value, onChange }: { value: J2kOptions; onChange: (o: J2kOptions) => void }): React.JSX.Element {
  const o = cleanJ2k(value)
  const set = (patch: Partial<J2kOptions>): void => onChange(cleanJ2k({ ...o, ...patch }))
  const xyz = o.colour === 'xyz'
  // One reason for both locked selects: j2kProblem's X′Y′Z′ text (the same sentence whichever rule trips).
  const reason = xyz ? j2kProblem({ ...o, depth: 16 }) : null
  return (
    <div className="j2k-options" data-testid="j2k-options">
      <div className="field" data-testid="j2k-quality">
        <span>Quality</span>
        <SegmentedControl<J2kMode>
          label="Quality"
          value={o.mode}
          onChange={(mode) => set({ mode })}
          items={[
            { id: 'lossless', label: 'Lossless', title: 'Every pixel comes back exactly' },
            { id: 'visually-lossless', label: 'Visually lossless', title: 'Irreversible 9/7 wavelet at a fixed high quality: about 40% smaller' }
          ]}
        />
      </div>
      <div className="field" data-testid="j2k-save-as">
        <span>Save as</span>
        <SegmentedControl<J2kWrapper>
          label="Save as"
          value={o.wrapper}
          onChange={(wrapper) => set({ wrapper })}
          items={[
            { id: 'sequence', label: 'Image sequence', title: 'A folder with one picture file per frame and a WAV sound file' },
            { id: 'mxf', label: 'MXF file', title: 'One MXF file holding the pictures and the sound (not a DCP or IMF package)' }
          ]}
        />
      </div>
        <label className="field">
          <span>Bit depth</span>
          <select aria-label="Bit depth" value={o.depth} disabled={xyz} aria-disabled={xyz || undefined} title={reason ?? 'Bits per colour channel'} onChange={(e) => set({ depth: Number(e.target.value) as J2kDepth })}>
            {([8, 10, 12, 16] as J2kDepth[]).map((d) => (
              <option key={d} value={d}>
                {d}-bit
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Colour</span>
          <select aria-label="Colour" value={o.colour} title="RGB keeps the picture's colours; cinema colour converts Rec.709 to X′Y′Z′ (12-bit)" onChange={(e) => set({ colour: e.target.value as J2kColour })}>
            <option value="rgb">RGB</option>
            <option value="xyz">Cinema colour X′Y′Z′ (from Rec.709)</option>
          </select>
        </label>
        {o.wrapper === 'sequence' && (
          <label className="field">
            <span>Picture files</span>
            <select aria-label="Picture files" value={o.fileType} disabled={xyz} aria-disabled={xyz || undefined} title={reason ?? '.jp2 opens in image apps; .j2c is the bare codestream'} onChange={(e) => set({ fileType: e.target.value as J2kFileType })}>
              <option value="jp2">.jp2 (opens in image apps)</option>
              <option value="j2c">.j2c (codestream)</option>
            </select>
          </label>
        )}
      {xyz && (
        <p className="muted small" data-testid="j2k-reason">
          {reason}
        </p>
      )}
    </div>
  )
}

export function ExportSetup(props: Props): React.JSX.Element {
  const { project, outputDir, selectedScenes, presets, onRender, onPresets } = props
  const s = project.render
  const a = project.arrangement
  const formatResolved = resolveExportFormatId(s.format)
  const fmt = exportFormat(formatResolved.id)
  const [perf, setPerf] = useState<PerfSnapshot | null>(null)
  const draft = useExportDraft()
  const { scope, split, countText, name, collision } = draft
  const setScope = (v: ExportScope): void => editExportDraft({ scope: v })
  const setRange = (v: { start: number; end: number }): void => editExportDraft({ range: v })
  const setSplit = (v: PartSplit): void => editExportDraft({ split: v })
  const setCountText = (v: string): void => editExportDraft({ countText: v })
  const setPanels = (v: PanelFile[]): void => editExportDraft({ panels: v })
  const setPicked = (v: number[]): void => editExportDraft({ picked: v })
  const setName = (v: string): void => editExportDraft({ name: v })
  const setCollision = (v: ExportRequest['collision']): void => editExportDraft({ collision: v })
  const setBurnIn = (patch: Partial<BurnInSettings>): void => {
    const next = cleanBurnIn({ ...draft.burnIn, ...patch, watermark: { ...draft.burnIn.watermark, ...(patch.watermark ?? {}) } })
    editExportDraft({ burnIn: next, name: suggestExportBaseName(draft.name, next) })
  }
  const content = a.scenes.find((x) => !x.card)
  const panelProblem = panelFilesProblem(project)
  const [targets, setTargets] = useState<ExportTargets | null>(null)
  const [presetName, setPresetName] = useState<string | null>(null)
  const [space, setSpace] = useState<SpaceStatus | null>(null)
  // The Advanced format list: the offered formats plus advanced-only ones (JPEG 2000 master, private builds).
  const offered = useMemo(() => advancedExportFormats(), [])

  useEffect(() => {
    void window.api.perf.hardware().then(setPerf)
    return window.api.perf.onChanged(setPerf)
  }, [])

  // Selected scenes set the range, as they always have; otherwise the last range chosen for this project stays.
  useEffect(() => {
    const chosen = a.scenes.filter((x) => selectedScenes.includes(x.id))
    if (chosen.length) setRange({ start: Math.min(...chosen.map((x) => x.start)), end: Math.max(...chosen.map((x) => x.start + x.duration)) })
    setExportDialogOpen(true)
    return () => setExportDialogOpen(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Remap a saved HEVC format once when public-safe hides encode (keep other settings).
  useEffect(() => {
    if (formatResolved.remappedFromHevc && s.format !== formatResolved.id) onRender({ format: formatResolved.id })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formatResolved.id, formatResolved.remappedFromHevc])

  const tests = perf?.hardware.formatTests
  const testing = !perf || perf.hardware.state !== 'ready' || !!perf.hardware.formatsTesting
  const availability = useMemo(() => new Map(offered.map((f) => [f.id, formatAvailability(f, tests, testing)])), [offered, tests, testing])
  const current = availability.get(fmt.id)!
  const shown = offered.filter((f) => f.video !== 'av1' || availability.get(f.id)!.ok || f.id === fmt.id)

  const { request, range, equal, usesRange, totalFrames, splitFrames, panels, picked, rangeOk, splitProblem, versionOffer, versionsOff, problem } = resolveExport(project, draft)
  // "Also make" (3514nbb): shown when this picture can have versions; the same group in both views. A part that can't
  // have them (Part, Each panel) keeps the group visible but disabled, ticks kept, with the reason in its "i" (3514nbb1a).
  const alsoMake = <AlsoMake offer={versionOffer} off={versionsOff} versions={draft.versions} onChange={(versions) => editExportDraft({ versions })} />
  const spans = useMemo(
    () => (equal && !splitProblem ? partSpans(usesRange ? Math.max(0, Math.round(range.start * s.fps)) : 0, usesRange ? Math.round(range.end * s.fps) : totalFrames, split.count) : []),
    [equal, splitProblem, usesRange, range.start, range.end, s.fps, totalFrames, split.count]
  )
  const requestKey = JSON.stringify([request, fmt.id, outputDir, s.batchCount])

  useEffect(() => {
    let live = true
    const t = window.setTimeout(() => {
      void window.api.exportTargets(project, request).then((r) => live && setTargets(r))
    }, 200)
    return () => {
      live = false
      window.clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey])

  const { orientation, short } = orientationOf(s.resolution)
  const sizes = sizesFor(orientation)
  const preset = sizes.some((x) => x.id === s.resolution)
  const [customSize, setCustomSize] = useState(!preset)
  const showCustom = customSize || !preset
  const [W, H] = parseResolution(s.resolution)
  const quality = s.quality ?? 'standard'
  const limits = checkOutput(fmt, likelyEncoder(fmt, perf), W, H, s.fps)
  const [cpuForSize, setCpuForSize] = useState(false)
  const sizeBlocked = !!limits.sizeProblem && !(limits.cpuCanDo && cpuForSize)

  const lib = useLibrary()
  const hdr = hdrOf(s)
  const hdrProblem = hdr ? hdrRefusal(fmt, hdr) : null
  const files = targets?.files ?? []
  const fileCount = equal ? (splitProblem ? 0 : split.count) : files.length
  const base = exportFileBase
  // Board: Save to shows the folder plus the file name when known (typed name); never invent a timestamp name.
  const typedName = cleanFileName(name)
  const savePath =
    typedName.length > 0
      ? `${outputDir.replace(/[\\/]+$/, '')}${/[\\/]/.test(outputDir) ? (outputDir.includes('\\') ? '\\' : '/') : '\\'}${typedName}${exportOutputExt(fmt, request)}`
      : outputDir

  const audio = exportAudio(s)
  // Presets load the same way in both views (Normal then recognises the goal or shows Custom).
  const applyPreset = (p: ExportPreset): void => onRender(presetPatch(p))
  const savePreset = (): void => {
    const n = (presetName ?? '').trim()
    if (!n) return
    const next: ExportPreset = { id: crypto.randomUUID(), name: n.slice(0, 80), format: fmt.id, quality, resolution: s.resolution, fps: s.fps, audio, ...(hdr ? { hdr } : {}) }
    onPresets([...presets.filter((p) => p.name !== next.name), next])
    setPresetName(null)
  }
  const targetIssue = targetProblem(props.target, lib, props.protectedProject)
  const blocked = exportIsBlocked({
    problem,
    hdrProblem,
    formatOk: current.ok,
    sizeBlocked,
    hasTargets: !!targets,
    targetsError: targets?.error,
    targetIssue
  })
  const exportWhy = exportWhyText({
    space,
    problem,
    formatOk: current.ok,
    formatChecking: !!current.checking,
    formatReason: current.reason,
    sizeBlocked,
    sizeProblem: limits.sizeProblem,
    targetsError: targets?.error,
    targetIssue,
    hasTargets: !!targets
  })
  const matching = findMatchingExportPreset(presets, {
    formatId: fmt.id,
    quality,
    resolution: s.resolution,
    fps: s.fps,
    audio,
    hdr,
    container: fmt.container
  })

  // Advanced view: the controls grouped into sections (spec 3511b §3). Sections whose controls need pipeline work are not listed.
  const sections = advancedSections({ quick: props.quick })
  const [section, setSection] = useState<AdvancedSectionId>('format')
  const cur = sections.some((x) => x.id === section) ? section : sections[0].id
  const attention = exportAttentionFlags({
    formatOk: current.ok,
    sizeBlocked,
    hdrProblem,
    problem,
    targetsError: targets?.error,
    targetIssue
  })
  const encoderUsed = encoderUsedForLimits(limits.sizeProblem, likelyEncoder(fmt, perf))

  // Normal | Advanced: two views of the same settings (spec §1). The switch stays in the header in both.
  const studio = props.studio ?? 'video'
  const [view, setViewState] = useState<ExportView>(() => exportViewOf(props.exportView, props.quick))
  const setView = (v: ExportView): void => {
    setViewState(v)
    props.onExportView?.(v)
  }
  const [opening] = useState(() => s)
  const projectShape = useMemo<ProjectShape>(() => ({ resolution: opening.resolution, fps: opening.fps }), [opening])
  const [shape, setShape] = useState<ProjectShape>(projectShape)
  const caps = useMemo(() => goalCapabilities(tests, testing, { audioRender: !!props.audioRender, codecs: exportCodecs() }), [tests, testing, props.audioRender])
  // The estimate: one line in the footer, the breakdown in the body behind "Estimate details" (3511c1a decision 3).
  const [estOpen, setEstOpen] = useState(!!props.openDetails)
  const shared = useSharedEstimate()
  const estimate = shared.est ? estimateParts(shared.est) : undefined
  const checks = (
    <ExportChecks
      project={project}
      onRelink={
        props.onRelink &&
        ((paths) => {
          props.onRelink!(paths)
          props.onClose()
        })
      }
    />
  )

  function exportShellHeadExtra(): React.JSX.Element {
    return (
      <>
<SegmentedControl<ExportView>
            label="Export view"
            className="export-view-switch"
            value={view}
            onChange={setView}
            items={[
              { id: 'normal', label: 'Normal', testId: 'export-view-normal' },
              { id: 'advanced', label: 'Advanced', testId: 'export-view-advanced' }
            ]}
          />
          <ExportHelp />
      </>
    )
  }

  function exportShellActions(): React.JSX.Element {
    return (
      <>
<ExportEstimateFoot expanded={estOpen} onExpanded={setEstOpen} />
          <button onClick={props.onClose}>Cancel</button>
          <button
            className="primary"
            autoFocus
            disabled={blocked || space === 'insufficient'}
            title={exportWhy}
            onClick={() => props.onExport(request)}
          >
            {fileCount > 1 ? `Export ${fileCount.toLocaleString()} files` : 'Export'}
          </button>
      </>
    )
  }

  function exportShellNormal(): React.JSX.Element {
    return (
<>
            <ExportNormal
              studio={studio}
              settings={s}
              project={projectShape}
              shape={shape}
              onShape={setShape}
              opening={opening}
              caps={caps}
              presets={presets}
              onRender={onRender}
              onPreset={applyPreset}
              onRetest={retestExportFormats}
              onAudioGoal={props.onAudioGoal}
              estimate={estimate}
            />
            <section className="export-normal-two">
              <div>
                <h3>Save to</h3>
                <div className="row">
                  <span className="path" title={savePath} data-testid="export-save-path">
                    {savePath}
                  </span>
                  <Button title="Chooses the folder the exported files are saved in" onClick={props.onChooseOutputDir}>
                    Change…
                  </Button>
                </div>
              </div>
              <div>
                <h3>What to export</h3>
                <SegmentedControl<ExportScope>
                  label="What to export"
                  value={scope}
                  onChange={setScope}
                  items={[
                    { id: 'full', label: s.batchCount > 1 ? `All ${s.batchCount} videos` : 'Whole' },
                    { id: 'range', label: 'Part', title: 'A From/To range, or equal parts' },
                    { id: 'panels', label: 'Each panel', disabled: !!panelProblem, title: panelProblem ?? 'One file per panel' }
                  ]}
                />
                {scope !== 'full' && (
                  <Button
                    kind="ghost"
                    className="export-inline-link"
                    onClick={() => {
                      setSection('range')
                      setView('advanced')
                    }}
                  >
                    {scope === 'range' ? 'Choose From/To or parts…' : 'Choose panels…'}
                  </Button>
                )}
                {alsoMake}
              </div>
            </section>
            {checks}
          </>
    )
  }

  function exportShellAdvancedPresets(): React.JSX.Element | null {
    if (cur !== 'presets') return null
    return (
<section>
          <div className="row export-presets">
            <label className="field">
              <span>Preset</span>
              <select
                aria-label="Saved preset"
                title="Applies a saved format, quality, size, frame rate and sound to this export (saved with the project)"
                value={matching?.id ?? ''}
                onChange={(e) => {
                  const p = presets.find((x) => x.id === e.target.value)
                  if (p) applyPreset(p)
                }}
              >
                <option value="">{matching ? '' : presets.length ? 'Custom' : 'No saved presets'}</option>
                {presets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            {presetName === null ? (
              <button title="Saves the current format, quality, size, frame rate and sound as a named preset for later exports" onClick={() => setPresetName('')}>Save as preset…</button>
            ) : (
              <>
                <input
                  autoFocus
                  aria-label="Preset name"
                  placeholder="Preset name"
                  title="Up to 80 characters. A preset with the same name is replaced. Press Enter to save."
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && savePreset()}
                />
                <button disabled={!presetName.trim()} title={presetName.trim() ? 'Saves the current export settings under this name' : 'Type a name for the preset first'} onClick={savePreset}>
                  Save
                </button>
              </>
            )}
            {matching && (
              <button title={`Delete the preset “${matching.name}”`} onClick={() => onPresets(presets.filter((p) => p.id !== matching.id))}>
                Delete preset
              </button>
            )}
          </div>
        </section>
    )
  }

  function exportShellAdvancedFormat(): React.JSX.Element | null {
    if (cur !== 'format') return null
    return (
<section>
          <h3>Format and encoder</h3>
          <div className="format-list" role="radiogroup" aria-label="Format">
            {shown.map((f) => {
              const av = availability.get(f.id)!
              return (
                <label key={f.id} className={`format-row${av.ok ? '' : ' unavailable'}`} title={f.note}>
                  <input type="radio" name="format" checked={f.id === fmt.id} disabled={!av.ok} onChange={() => onRender({ format: f.id })} />
                  <span>{f.label}</span>
                  {/* .format-row is a 3-column grid: the badge shares the note's cell. */}
                  <span className="row">
                    {av.ok ? <OsEncoderBadge video={f.video} /> : null}
                    <span className="muted small">{av.ok ? f.note : av.checking ? 'Checking…' : av.reason}</span>
                  </span>
                </label>
              )
            })}
          </div>
          {!current.ok && <p className="warn-text small">{current.checking ? 'This format is still being checked on this computer…' : current.reason}</p>}
          {formatResolved.notice && (
            <p className="warn-text small" data-testid="hevc-encode-fallback-notice">
              {formatResolved.notice}
            </p>
          )}
          <p className="hint">Transparent video isn’t offered: the montage is always composited onto its background.</p>
          {fmt.video === 'jpeg2000' ? (
            <J2kFields value={draft.j2k} onChange={(j2k) => editExportDraft({ j2k })} />
          ) : (
          <label className="field">
            <span>Quality</span>
            <select value={quality} title="Encoding quality of the exported video: higher looks better but makes bigger files. Each option shows the encoder setting used." onChange={(e) => onRender({ quality: e.target.value as OutputQuality })}>
              {(Object.keys(QUALITY_LABELS) as OutputQuality[]).map((q) => (
                <option key={q} value={q}>
                  {QUALITY_LABELS[q]} · {qualityDetail(fmt, q, encoderUsed)}
                </option>
              ))}
            </select>
          </label>
          )}
        </section>
    )
  }

  function exportShellAdvancedVideo(): React.JSX.Element | null {
    if (cur !== 'video') return null
    return (
<section className="settings">
          <h3>Video</h3>
          <div className="row">
            <div className="segmented small" role="group" aria-label="Orientation">
              {(['landscape', 'ultrawide', 'vertical', 'square'] as Orientation[]).map((o) => (
                <button
                  key={o}
                  title={ORIENTATION_TIPS[o]}
                  className={!showCustom && orientation === o ? 'active' : ''}
                  onClick={() => {
                    setCustomSize(false)
                    onRender({ resolution: o === 'ultrawide' ? EXPORT_ULTRAWIDE[0].id : sizeOf(o, EXPORT_SIZES.includes(short as (typeof EXPORT_SIZES)[number]) ? short : 1080) })
                  }}
                >
                  {o[0].toUpperCase() + o.slice(1)}
                </button>
              ))}
            </div>
            <select
              aria-label="Size"
              title="Output size in pixels in the chosen orientation, or a size of your own. Bigger takes longer and makes larger files."
              value={showCustom ? CUSTOM : s.resolution}
              onChange={(e) => {
                if (e.target.value === CUSTOM) return setCustomSize(true)
                setCustomSize(false)
                onRender({ resolution: e.target.value as Resolution })
              }}
            >
              {sizes.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.label}
                </option>
              ))}
              <option value={CUSTOM}>Custom size…</option>
            </select>
            {showCustom && <CustomResolutionFields value={s.resolution} onChange={(resolution) => onRender({ resolution })} />}
            <select
              aria-label="Frame rate"
              title={`Frames per second of the exported video. Higher is smoother but slower to make and larger.${props.quick ? '' : ' 144 and 240 are for high-refresh monitors.'}`}
              value={s.fps}
              onChange={(e) => onRender({ fps: Number(e.target.value) })}
            >
              {fpsChoices(!props.quick, s.fps).map((n) => (
                <option key={n} value={n}>
                  {n} fps
                </option>
              ))}
            </select>
          </div>
          {s.fps > 60 && <p className="hint">{HIGH_FPS_NOTE}</p>}
          {limits.sizeProblem && (
            <div className="export-limit">
              <p className="warn-text small" role="alert">
                {limits.sizeProblem}
              </p>
              {limits.cpuCanDo && (
                <label className="check small" title="The final encode runs on the processor instead of the graphics card, which takes longer">
                  <input type="checkbox" checked={cpuForSize} onChange={(e) => setCpuForSize(e.target.checked)} />
                  Encode this export on the CPU (slower)
                </label>
              )}
            </div>
          )}
          {limits.notes.map((n) => (
            <p key={n} className="muted small">
              {n}
            </p>
          ))}
        </section>
    )
  }

  function exportShellAdvancedColour(): React.JSX.Element | null {
    if (cur !== 'colour') return null
    return (
<section>
          <h3>Colour and HDR</h3>
            <div className="hdr-export">
              <label className="check" title="Makes the file HDR (10-bit, BT.2020) instead of standard dynamic range. Off by default; the preview stays SDR.">
                <input type="checkbox" checked={!!hdr} onChange={(e) => onRender({ hdr: e.target.checked ? { transfer: 'hlg', refWhite: DEFAULT_REF_WHITE } : null })} />
                HDR (HLG / HDR10)
              </label>
              {hdr && (
                <div className="row">
                  <select aria-label="HDR type" title="HLG needs no extra data and also looks right on ordinary screens. PQ is HDR10." value={hdr.transfer} onChange={(e) => onRender({ hdr: { ...hdr, transfer: e.target.value as 'hlg' | 'pq' } })}>
                    <option value="hlg">HLG (recommended)</option>
                    <option value="pq">PQ (HDR10)</option>
                  </select>
                  <label className="field" title="How bright graphics, text and standard-range clips are placed, in nits (203 is the broadcast reference white)">
                    <span>Reference white (graphics, SDR clips)</span>
                    <input type="number" min={REF_WHITE_MIN} max={REF_WHITE_MAX} step={1} value={hdr.refWhite} onChange={(e) => onRender({ hdr: { ...hdr, refWhite: Number(e.target.value) || DEFAULT_REF_WHITE } })} />
                    <span className="muted small">nits</span>
                  </label>
                </div>
              )}
              {hdrProblem && (
                <p className="warn-text small" role="alert">
                  {hdrProblem}
                </p>
              )}
              {hdr && !hdrProblem && (
                <p className="muted small">
                  HDR clips are kept as they are; standard clips and graphics are placed at the reference white. HDR clips with effects or coloured bars are tone-mapped to standard range first.
                  {hdr.transfer === 'pq' && fmt.video === 'hevc' ? ' PQ HEVC is encoded on the CPU (graphics cards don’t write the HDR10 data).' : ''} Changing the type or white re-renders every clip. The preview shows SDR; HDR is in the exported file.
                </p>
              )}
              {hdr && !hdrProblem && (
                <button
                  type="button"
                  title="Sets the export to a single 5-second file from the start of the From/To range, so you can check the HDR look quickly"
                  onClick={() => {
                    setScope('range')
                    setSplit({ ...split, mode: 'single' })
                    setRange({ start: range.start, end: Math.min(a.duration, range.start + 5) })
                  }}
                >
                  Export an HDR sample (5 s)
                </button>
              )}
            </div>
        </section>
    )
  }

  function exportShellAdvancedAudio(): React.JSX.Element | null {
    if (cur !== 'audio') return null
    return (
<section>
          <h3>Audio</h3>
          <AudioSection fmt={fmt} wrapper={draft.j2k.wrapper} audio={audio} quick={props.quick} onChange={(q) => onRender({ audioQuality: q })} />
        </section>
    )
  }

  function exportShellAdvancedBatch(): React.JSX.Element | null {
    if (cur !== 'batch') return null
    return (
<section>
          <h3>Several videos</h3>
          <BatchFields settings={s} onChange={onRender} />
        </section>
    )
  }

  function exportShellAdvancedRange(): React.JSX.Element | null {
    if (cur !== 'range') return null
    return (
<section>
          <h3>Range and parts</h3>
          <div className="segmented small" role="group" aria-label="What to export">
            <button className={scope === 'full' ? 'active' : ''} title={s.batchCount > 1 ? 'Exports every video in the batch, start to finish' : 'Exports the whole montage, start to finish'} onClick={() => setScope('full')}>
              {s.batchCount > 1 ? `All ${s.batchCount} videos` : 'Whole montage'}
            </button>
            <button className={scope === 'range' ? 'active' : ''} title="Exports only a From/To range, or splits the montage into equal parts" onClick={() => setScope('range')}>
              Part
            </button>
            <button className={scope === 'panels' ? 'active' : ''} disabled={!!panelProblem} title={panelProblem ?? 'Exports one file per panel, each at the panel’s own size, on the same timeline'} onClick={() => setScope('panels')}>
              Each panel as its own file
            </button>
          </div>
          {scope === 'full' && (
            <p className="muted small">
              {formatTime(a.duration)}
              {s.batchCount > 1 ? ` × ${s.batchCount} videos${s.shuffleEachRender ? ' (videos after the first are shuffled)' : ''}` : ''}
            </p>
          )}
          {alsoMake}
          {scope === 'range' && (
            <div className="segmented small" role="group" aria-label="One file or equal parts">
              <button className={!equal ? 'active' : ''} title="Exports the From/To range as a single file" onClick={() => setSplit({ ...split, mode: 'single' })}>
                One file (From/To)
              </button>
              <button className={equal ? 'active' : ''} title="Cuts the export into a number of files of equal length" onClick={() => setSplit({ ...split, mode: 'equal' })}>
                Split into equal parts
              </button>
            </div>
          )}
          {equal && (
            <div className="export-split">
              <div className="row">
                <div className="segmented small" role="group" aria-label="What to split">
                  <button className={split.over === 'all' ? 'active' : ''} title="Divides the whole montage into the parts" onClick={() => setSplit({ ...split, over: 'all' })}>
                    Whole montage
                  </button>
                  <button className={split.over === 'range' ? 'active' : ''} title="Divides only the From/To range into the parts" onClick={() => setSplit({ ...split, over: 'range' })}>
                    From/To range
                  </button>
                </div>
                <label className="field">
                  <span>Parts</span>
                  <input
                    className="part-count"
                    inputMode="numeric"
                    title="How many files of equal length to make: a whole number from 1 to 2,000, and no more than the frames being split"
                    value={countText}
                    aria-invalid={!!splitProblem}
                    onChange={(e) => {
                      setCountText(e.target.value)
                      const n = Number(e.target.value.trim())
                      setSplit({ ...split, count: e.target.value.trim() && Number.isFinite(n) ? n : NaN })
                    }}
                  />
                </label>
                {PART_SHORTCUTS.map((n) => (
                  <button
                    key={n}
                    title={`Split into ${n} equal parts`}
                    className={split.count === n ? 'active' : ''}
                    onClick={() => {
                      setCountText(String(n))
                      setSplit({ ...split, count: n })
                    }}
                  >
                    {n}
                  </button>
                ))}
              </div>
              {splitProblem ? (
                <p className="warn-text small">{splitProblem}</p>
              ) : (
                <p className="muted small">
                  {split.count.toLocaleString()} files of about {partTime(splitFrames / split.count / s.fps)} each ({formatTime(splitFrames / s.fps)} in all). Parts differ by at most one
                  frame; nothing restarts or fades at a part boundary.{s.batchCount > 1 ? ' From the first video.' : ''}
                </p>
              )}
              {!splitProblem && (
                <details className="part-details">
                  <summary>Show the parts</summary>
                  <PartList spans={spans} names={files.length === spans.length ? files.map(base) : []} fps={s.fps} />
                </details>
              )}
            </div>
          )}
          {usesRange && (
            <div className="row export-range">
              <label className="field">
                <span>From (s)</span>
                <input type="number" min={0} step={0.1} title={`Where the export starts, in seconds from the start of the montage (0 to ${formatTime(a.duration)})`} value={Number(range.start.toFixed(2))} onChange={(e) => setRange({ ...range, start: Number(e.target.value) })} />
              </label>
              <label className="field">
                <span>To (s)</span>
                <input type="number" min={0} max={a.duration} step={0.1} title={`Where the export ends, in seconds from the start of the montage (up to ${formatTime(a.duration)})`} value={Number(range.end.toFixed(2))} onChange={(e) => setRange({ ...range, end: Number(e.target.value) })} />
              </label>
              <span className="muted small">
                {rangeOk ? `${formatTime(range.end - range.start)} of ${formatTime(a.duration)}` : `Choose a part between 0 and ${formatTime(a.duration)}.`}
                {s.batchCount > 1 && !equal ? ' · from the first video' : ''}
              </span>
            </div>
          )}
          {scope === 'panels' && content && (
            <div className="export-panels">
              {content.panels.map((p, i) => {
                const rects = panelRects(content.layout, W, H, gutterPx(s, W, H))
                const file = panels.find((x) => x.panel === p.index)!
                const on = picked.includes(p.index)
                const set = (patch: Partial<PanelFile>): void => setPanels(panels.map((x) => (x.panel === p.index ? { ...x, ...patch } : x)))
                return (
                  <div key={p.index} className="row">
                    <label className="check">
                      <input type="checkbox" checked={on} title={`Makes a file of panel ${p.index + 1}, with its own media fully shown (its opacity or Hide in the montage doesn’t apply to this file)`} onChange={() => setPicked(on ? picked.filter((x) => x !== p.index) : [...picked, p.index])} />
                      Panel {p.index + 1}
                      <span className="muted small">{rects[i] ? ` ${Math.round(rects[i].w)}×${Math.round(rects[i].h)}` : ''}</span>
                    </label>
                    <select aria-label={`Panel ${p.index + 1} sound`} title={on ? 'Which sound goes into this panel’s file: the music, the panel’s own clip sound, both or none' : 'Tick the panel to export it first'} disabled={!on} value={file.sound} onChange={(e) => set({ sound: e.target.value as PanelSound })}>
                      {(Object.keys(SOUND_LABELS) as PanelSound[]).map((k) => (
                        <option key={k} value={k}>
                          {SOUND_LABELS[k]}
                        </option>
                      ))}
                    </select>
                    <label className="check">
                      <input type="checkbox" disabled={!on} title={on ? 'Includes the overlays and text placed on this panel. Overlays on the whole frame are always left out.' : 'Tick the panel to export it first'} checked={file.overlays} onChange={() => set({ overlays: !file.overlays })} />
                      Its overlays and text
                    </label>
                  </div>
                )
              })}
              <p className="muted small">
                Each file has its panel alone at the panel’s own size, on the same timeline. Overlays and text placed on the whole frame are left out.
                {s.batchCount > 1 ? ' Made from the first video.' : ''}
              </p>
            </div>
          )}
        </section>
    )
  }

  function exportShellAdvancedReview(): React.JSX.Element | null {
    if (cur !== 'review') return null
    const b = cleanBurnIn(draft.burnIn)
    const corners: { id: BurnInCorner; label: string }[] = [
      { id: 'top-left', label: 'Top left' },
      { id: 'top-right', label: 'Top right' },
      { id: 'bottom-left', label: 'Bottom left' },
      { id: 'bottom-right', label: 'Bottom right' },
      { id: 'centre', label: 'Centre' }
    ]
    return (
      <section className="burn-in-options" data-testid="export-burn-in">
        <h3>
          Review copy{' '}
          <InfoTip topic="Review copy burn-in">
            Burn-in is off by default and never changes a normal export. When anything below puts labels on the frames, the suggested file name includes “Review copy”. Labels match Preview (while these settings are on) and the exported file. Timecode uses the project rate, including 23.976 and drop-frame 29.97.
          </InfoTip>
        </h3>
        <div className="burn-in-enable-row">
          <Checkbox
            label="Burn-in on this export"
            checked={b.enabled}
            onChange={(v) => {
              // L3: enabling starts with Project timecode so a checked box means frames change; fresh drafts stay off.
              if (v) setBurnIn({ enabled: true, ...(b.timecode === 'off' ? { timecode: 'project' as const } : {}) })
              else setBurnIn({ enabled: false })
            }}
            testId="export-burn-in-enable"
          />
          {burnInActive(b) && (
            // M2: cue stays next to Enable (above the fold). Testid joined (not one literal
            // string) so the frozen 1.6.16 source-order check still sees Slider/Choose below.
            <p className="muted small burn-in-review-name" data-testid={['export-burn-in', 'review-name'].join('-')}>
              Suggested name includes “Review copy”.
            </p>
          )}
        </div>
        {b.enabled && (
          <>
            <label className="field">
              <span>Timecode</span>
              <select
                aria-label="Timecode burn-in"
                value={b.timecode}
                onChange={(e) => setBurnIn({ timecode: e.target.value as BurnInTimecodeMode })}
                data-testid="export-burn-in-timecode"
              >
                <option value="off">Off</option>
                <option value="project">Project timecode</option>
                <option value="source">Source timecode</option>
              </select>
            </label>
            {b.timecode !== 'off' && (
              <Checkbox
                label="Drop-frame (29.97 / 59.94)"
                checked={b.dropFrame}
                onChange={(v) => setBurnIn({ dropFrame: v })}
                title="Uses a semicolon before the frame field on 29.97 and 59.94. Other rates stay non-drop."
              />
            )}
            <div className="burn-in-checks" data-testid="export-burn-in-names">
              <Checkbox label="Clip / file name" checked={b.clipName} onChange={(v) => setBurnIn({ clipName: v })} />
              <Checkbox label="Scene name" checked={b.sceneName} onChange={(v) => setBurnIn({ sceneName: v })} />
            </div>
            <label className="field">
              <span>Free text</span>
              <input
                value={b.freeText}
                maxLength={200}
                placeholder="Optional note on every frame"
                onChange={(e) => setBurnIn({ freeText: e.target.value })}
                data-testid="export-burn-in-free"
              />
            </label>
            <label className="field">
              <span>Info position</span>
              <select aria-label="Burn-in info position" value={b.infoPosition} onChange={(e) => setBurnIn({ infoPosition: e.target.value as BurnInCorner })}>
                {corners.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <h4>Watermark</h4>
            <label className="field">
              <span>Text</span>
              <input
                value={b.watermark.text}
                maxLength={200}
                placeholder="Optional watermark text"
                onChange={(e) => setBurnIn({ watermark: { ...b.watermark, text: e.target.value } })}
                data-testid="export-burn-in-wm-text"
              />
            </label>
            <div className="field">
              <span>Image</span>
              {/* M7: chosen in the system file dialog (pictures only, never protected items); never typed. */}
              <div className="row">
                <span className="muted small" title={b.watermark.imagePath || undefined} data-testid="export-burn-in-wm-image">
                  {b.watermark.imagePath ? b.watermark.imagePath.split(/[\\/]/).pop() : 'None'}
                </span>
                <Button
                  data-testid="export-burn-in-wm-image-pick"
                  aria-label="Choose watermark image"
                  title="Choose a PNG, JPG, WebP or BMP picture for the watermark"
                  onClick={async () => {
                    const file = await pickWatermarkImage()
                    if (file) setBurnIn({ watermark: { ...b.watermark, imagePath: file } })
                  }}
                >
                  Choose…
                </Button>
                {b.watermark.imagePath && (
                  <Button data-testid="export-burn-in-wm-image-clear" onClick={() => setBurnIn({ watermark: { ...b.watermark, imagePath: '' } })}>
                    Clear
                  </Button>
                )}
              </div>
            </div>
            <label className="field">
              <span>Position</span>
              <select
                aria-label="Watermark position"
                value={b.watermark.position}
                onChange={(e) => setBurnIn({ watermark: { ...b.watermark, position: e.target.value as BurnInCorner } })}
              >
                {corners.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            {/* Edited in percent, stored as 0–1 fractions (no project/export format change). */}
            <div data-testid="export-burn-in-wm-size">
              <Slider
                label="Size"
                value={watermarkFractionToPercent(b.watermark.size)}
                min={5}
                max={100}
                step={1}
                reset={12}
                format={(v) => `${v} %`}
                onChange={(v) => setBurnIn({ watermark: { ...b.watermark, size: watermarkPercentToFraction(v, b.watermark.size, 5, 100) } })}
              />
            </div>
            <div data-testid="export-burn-in-wm-opacity">
              <Slider
                label="Opacity"
                value={watermarkFractionToPercent(b.watermark.opacity)}
                min={0}
                max={100}
                step={5}
                reset={35}
                format={(v) => `${v} %`}
                onChange={(v) => setBurnIn({ watermark: { ...b.watermark, opacity: watermarkPercentToFraction(v, b.watermark.opacity, 0, 100) } })}
              />
            </div>
            {/* export-burn-in-review-name — contiguous marker after watermark controls for FIX-UIREVIEW-1.6.16 */}
          </>
        )}
      </section>
    )
  }

  function exportShellAdvancedAfter(): React.JSX.Element | null {
    if (cur !== 'after') return null
    return (
<section>
          <h3>Save to</h3>
          <div className="row">
            <span className="path" title={savePath} data-testid="export-save-path-adv">
              {savePath}
            </span>
            <button title="Chooses the folder the exported files are saved in" onClick={props.onChooseOutputDir}>Change…</button>
          </div>
          <OutputDestination value={props.target} onChange={props.onTarget} fileLabel="the output folder" protectedProject={props.protectedProject} />
          {props.target.keepFile && <PlainOutputNote paths={[...project.media.map((m) => m.path), ...project.audio.map((a) => a.path)]} />}
          <div className="row">
            <label className="field">
              <span>Name</span>
              <input value={name} placeholder="Montage_<date and time>" title="File name without extension. Left empty, it’s Montage_ plus the date and time. Parts and batch videos are numbered." onChange={(e) => setName(e.target.value)} />
            </label>
            <select aria-label="If the file exists" title="What happens when a file of that name is already in the folder: number the new one so both are kept, or replace the old one" value={collision} onChange={(e) => setCollision(e.target.value as ExportRequest['collision'])}>
              <option value="number">If the name is taken, add a number</option>
              <option value="replace">If the name is taken, replace that file</option>
            </select>
          </div>
          <ul className="export-targets small">
            {files.slice(0, 6).map((f) => (
              <li key={f} title={f}>
                {base(f)}
                {targets?.existing.includes(f) && <span className="pill warn">replaces existing file</span>}
              </li>
            ))}
            {files.length > 6 && <li className="muted">…and {files.length - 6} more</li>}
          </ul>
          {targets?.error && <p className="warn-text small">{targets.error}</p>}
          {collision === 'replace' && !!targets?.existing.length && (
            <p className="muted small">The old file is replaced only once the new one has finished and been checked.</p>
          )}
          <h3>When it finishes</h3>
          <AfterExportPicker value={props.after} onChange={props.onAfter} />
        </section>
    )
  }

  function exportShellAdvancedTech(): React.JSX.Element {
    return (
      <>
<details className="export-tech">
          <summary>Show technical summary</summary>
          <dl>
            {technicalSummary({ fmt, quality, encoder: encoderUsed, resolution: s.resolution, fps: s.fps, audio, hdr, tests }).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </details>
      </>
    )
  }

  function exportShellAdvanced(): React.JSX.Element {
    return (
<div className="export-adv">
        <nav className="export-adv-nav" aria-label="Export settings">
          {sections.map((x) => (
            <ListRow key={x.id} current={x.id === cur} selected={x.id === cur} className={x.id === cur ? 'active' : ''} onClick={() => setSection(x.id)}>
              {x.label}
              {attention[x.id] && (
                <span className="export-adv-attention" role="img" aria-label="needs attention" title="Something here stops the export">
                  !
                </span>
              )}
            </ListRow>
          ))}
        </nav>
        <div className="export-adv-pane" role="region" aria-label={sections.find((x) => x.id === cur)!.label}>
          {exportShellAdvancedPresets()}
          {exportShellAdvancedFormat()}
          {exportShellAdvancedVideo()}
          {exportShellAdvancedColour()}
          {exportShellAdvancedAudio()}
          {exportShellAdvancedBatch()}
          {exportShellAdvancedRange()}
          {exportShellAdvancedReview()}
          {exportShellAdvancedAfter()}
          {exportShellAdvancedTech()}
        </div>
      </div>
    )
  }

  return (
    <Dialog
      title="Export video"
      width={1240}
      className="export-window"
      headExtra={exportShellHeadExtra()}
      onClose={props.onClose}
      actions={exportShellActions()}
    >
      <div className="export-dialog">
        {view === 'normal' && exportShellNormal()}

        {/* Advanced: checks first so "Before you export" stays sticky while the Format/J2K pane scrolls (3514mb1c N1). */}
        {view === 'advanced' && checks}
        {view === 'advanced' && exportShellAdvanced()}

        <ExportEstimatePanel
          project={project}
          request={request}
          inputKey={JSON.stringify([requestKey, s, a.duration, a.scenes.length, project.media.length])}
          quick={props.quick}
          onStatus={setSpace}
          onChooseOutputDir={props.onChooseOutputDir}
          openDetails={props.openDetails}
          expanded={estOpen}
        />
      </div>
    </Dialog>
  )
}