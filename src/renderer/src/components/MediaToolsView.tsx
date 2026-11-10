/**
 * Media tools: MediaToolsV2 board — Files | Cut | Output | Queue composition.
 * Reuses ConvertView (Output details) and SplitView (Cut workspace); encoders unchanged.
 */
import { useMemo, useRef, useState } from 'react'
import {
  alsoMakeCatalog,
  applyRecipeConvert,
  cleanMediaToolsRecipes,
  decideLossless,
  emptyMediaToolsRecipe,
  initialStepForEntry,
  MEDIA_TOOLS_STEPS,
  mediaToolsGapControls,
  mediaToolsPartRows,
  mediaToolsSmartSuggestions,
  nextStep,
  prevStep,
  upsertSavedRecipe,
  type MediaToolsAlsoMake,
  type MediaToolsEntry,
  type MediaToolsRecipe,
  type MediaToolsStep
} from '../../../shared/mediaTools'
import type { ConvertSettings } from '../../../shared/convert'
import type { ConvertRequestItem } from '../../../shared/jobs'
import { jobPercent, type JobSummary } from '../../../shared/jobs'
import { SPACE_LABELS } from '../../../shared/estimate'
import { formatDuration } from '../../../shared/i18n'
import { formatBytes } from '../../../shared/split'
import type { AppSettings, AudioTrack, MediaItem, ScanProgress } from '../../../shared/types'
import { Button, Checkbox, Combobox, Popover, ProgressBar, SegmentedControl } from '../ui'
import { openSplitFile, useSplit } from '../store/split'
import { ConvertView } from './ConvertView'
import { timeRange } from './ExportEstimate'
import { SplitView } from './SplitView'

export interface MediaToolsViewProps {
  entry: MediaToolsEntry
  media: MediaItem[]
  audio: AudioTrack[]
  settings: AppSettings
  scan: ScanProgress | null
  jobs: JobSummary[]
  onSettings: (s: AppSettings) => void
  onImport: (paths: string[], recursive?: boolean) => void
  onCancelScan: () => void
  onQueued: (message: string) => void
  onOpenJobs: () => void
  onFromLibrary?: () => void
  defaultSplitDir?: string | null
  /** Queues a convert job for the given paths (IPC stays in App / jobs service). */
  onBatchConvert: (
    items: ConvertRequestItem[],
    convert: ConvertSettings
  ) => Promise<{ ok: boolean; count?: number; error?: string }>
}

function stepDone(step: MediaToolsStep, current: MediaToolsStep, recipe: MediaToolsRecipe): boolean {
  const order = MEDIA_TOOLS_STEPS.map((s) => s.id)
  const ci = order.indexOf(current)
  const si = order.indexOf(step)
  if (si < ci) return true
  if (step === 'files') return recipe.files.length > 0 || ci > 0
  return false
}

function kindOf(path: string, media: MediaItem[], audio: AudioTrack[]): ConvertRequestItem['kind'] {
  const m = media.find((x) => x.path === path)
  if (m) return m.kind
  if (audio.some((a) => a.path === path)) return 'audio'
  if (/\.(png|jpe?g|webp|gif|heic|heif|avif)$/i.test(path)) return 'image'
  if (/\.(wav|mp3|flac|ogg|m4a|aac)$/i.test(path)) return 'audio'
  return 'video'
}

function toRequest(path: string, media: MediaItem[], audio: AudioTrack[]): ConvertRequestItem {
  const m = media.find((x) => x.path === path)
  if (m) {
    return {
      path: m.path,
      root: m.root,
      kind: m.kind,
      naturalDuration: m.naturalDuration,
      hasAudio: m.hasAudio,
      size: m.size,
      width: m.width,
      height: m.height
    }
  }
  const a = audio.find((x) => x.path === path)
  if (a) {
    return {
      path: a.path,
      kind: 'audio',
      naturalDuration: a.duration,
      hasAudio: true,
      size: a.size,
      width: 0,
      height: 0
    }
  }
  return { path, kind: kindOf(path, media, audio), naturalDuration: null, width: 0, height: 0 }
}

function fileLabel(path: string): string {
  return path.split(/[/\\]/).pop() || path
}

export function MediaToolsView({
  entry,
  media,
  audio,
  settings,
  scan,
  jobs,
  onSettings,
  onImport,
  onCancelScan,
  onQueued,
  onOpenJobs,
  onFromLibrary,
  defaultSplitDir = null,
  onBatchConvert
}: MediaToolsViewProps): React.JSX.Element {
  const [step, setStep] = useState<MediaToolsStep>(() => initialStepForEntry(entry))
  const [recipe, setRecipe] = useState<MediaToolsRecipe>(() => emptyMediaToolsRecipe('Media tools'))
  const [selected, setSelected] = useState<string | null>(null)
  const [batchError, setBatchError] = useState<string | null>(null)
  const [batchBusy, setBatchBusy] = useState(false)
  const [alsoNote, setAlsoNote] = useState<string | null>(null)

  const filesRef = useRef<HTMLElement | null>(null)
  const cutRef = useRef<HTMLElement | null>(null)
  const outputRef = useRef<HTMLElement | null>(null)
  const queueRef = useRef<HTMLElement | null>(null)

  const split = useSplit()
  const savedRecipes = useMemo(() => cleanMediaToolsRecipes(settings.ui.mediaToolsRecipes), [settings.ui.mediaToolsRecipes])
  const gaps = useMemo(() => mediaToolsGapControls(), [])
  const smart = useMemo(() => mediaToolsSmartSuggestions(), [])
  const alsoCatalog = useMemo(
    () => alsoMakeCatalog(applyRecipeConvert(settings.convert, recipe)),
    [settings.convert, recipe]
  )

  const toolJobs = useMemo(
    () => jobs.filter((j) => j.type === 'convert' || j.type === 'split').slice(0, 12),
    [jobs]
  )

  const lossless = useMemo(
    () =>
      decideLossless({
        wantKeepFormat: recipe.output.mode === 'keep',
        cutTimesSec: [recipe.cut.inSec, ...(recipe.cut.outSec != null ? [recipe.cut.outSec] : []), ...recipe.cut.pointsSec],
        keyframeTimesSec: recipe.cut.pointsSec.length ? recipe.cut.pointsSec : []
      }),
    [recipe]
  )

  const partBudget = useMemo(() => {
    const est = split.result?.estimate
    if (!est) return null
    return {
      files: est.files,
      time: timeRange(est.time),
      size: formatBytes(est.size.mid),
      disk: SPACE_LABELS[est.space]
    }
  }, [split.result])

  const partRows = useMemo(
    () =>
      mediaToolsPartRows(split.result?.plan.planned ?? [], split.result?.estimate ?? null, formatBytes, (s) =>
        formatDuration(s)
      ),
    [split.result]
  )

  const persistRecipes = (list: MediaToolsRecipe[]): void => {
    onSettings({ ...settings, ui: { ...settings.ui, mediaToolsRecipes: list } })
  }

  const focusStep = (id: MediaToolsStep): void => {
    setStep(id)
    const el =
      id === 'files' ? filesRef.current : id === 'cut' ? cutRef.current : id === 'output' ? outputRef.current : queueRef.current
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }

  const selectFile = (path: string): void => {
    setSelected(path)
    setRecipe((r) => (r.files.includes(path) ? r : { ...r, files: [...r.files, path] }))
    void openSplitFile(path)
  }

  const onDropFiles = (paths: string[]): void => {
    if (!paths.length) return
    setBatchError(null)
    setRecipe((r) => ({ ...r, files: [...r.files, ...paths.filter((p) => !r.files.includes(p))] }))
    onImport(paths)
    selectFile(paths[0]!)
    if (step === 'files') setStep('cut')
  }

  const saveRecipe = (): void => {
    const named = { ...recipe, name: recipe.name.trim() || 'Saved recipe' }
    persistRecipes(upsertSavedRecipe(savedRecipes, named))
  }

  const applyRecipe = (id: string): void => {
    const found = savedRecipes.find((r) => r.id === id)
    if (!found) return
    setRecipe({ ...found, files: [...found.files] })
    const nextConvert = applyRecipeConvert(settings.convert, found)
    onSettings({ ...settings, convert: nextConvert })
    if (found.files[0]) void openSplitFile(found.files[0])
  }

  const queued = (message: string): void => {
    setStep('queue')
    onQueued(message)
  }

  const queueAlsoMake = async (paths: string[]): Promise<number> => {
    const items = paths.map((p) => toRequest(p, media, audio))
    let queuedCount = 0
    const notes: string[] = []
    for (const chip of alsoCatalog) {
      if (!recipe.output.alsoMake.includes(chip.id)) continue
      if (!chip.settings) {
        notes.push(`${chip.label}: ${chip.reason ?? 'unavailable'}`)
        continue
      }
      const res = await onBatchConvert(items, chip.settings)
      if (res.ok) queuedCount += res.count ?? items.length
      else notes.push(`${chip.label}: ${res.error ?? 'could not queue'}`)
    }
    if (notes.length) setAlsoNote(notes.join(' · '))
    else setAlsoNote(null)
    return queuedCount
  }

  const applyToAll = async (): Promise<void> => {
    setBatchError(null)
    const paths = recipe.files.length
      ? recipe.files
      : [...media.map((m) => m.path), ...audio.map((a) => a.path)].slice(0, 50)
    if (!paths.length) {
      setBatchError('Add at least one file before applying the recipe.')
      return
    }
    const convert = applyRecipeConvert(settings.convert, { ...recipe, files: paths })
    onSettings({ ...settings, convert })
    setBatchBusy(true)
    try {
      const items = paths.map((p) => toRequest(p, media, audio))
      let primary = 0
      if (recipe.output.mode === 'convert') {
        const res = await onBatchConvert(items, convert)
        if (!res.ok) {
          setBatchError(res.error ?? 'Could not queue the batch.')
          return
        }
        primary = res.count ?? items.length
      }
      const also = await queueAlsoMake(paths)
      const parts = [
        recipe.output.mode === 'convert' ? `Convert × ${primary.toLocaleString()}` : 'Keep format (use Cut › Split to queue lossless parts)',
        also ? `Also make × ${also.toLocaleString()}` : null
      ].filter(Boolean)
      queued(`${parts.join(' · ')} added to Jobs.`)
    } finally {
      setBatchBusy(false)
    }
  }

  const toggleAlso = (id: MediaToolsAlsoMake): void => {
    const info = alsoCatalog.find((c) => c.id === id)
    if (!info?.settings) return
    setRecipe((r) => {
      const on = r.output.alsoMake.includes(id)
      return {
        ...r,
        output: {
          ...r.output,
          alsoMake: on ? r.output.alsoMake.filter((x) => x !== id) : [...r.output.alsoMake, id]
        }
      }
    })
  }

  return (
    <div className="media-tools" data-testid="media-tools" data-entry={entry} data-step={step} data-layout="board">
      <header className="media-tools-head">
        <div className="media-tools-title-row">
          <h2 className="media-tools-title">Media tools</h2>
          <div className="media-tools-recipes">
            <Combobox
              label="Recipes"
              value=""
              placeholder={savedRecipes.length ? 'Apply a recipe…' : 'No saved recipes yet'}
              options={savedRecipes.map((r) => ({ value: r.id, label: r.name }))}
              onChange={(id) => {
                if (id) applyRecipe(id)
              }}
            />
          </div>
          <Button kind="primary" type="button" onClick={() => void applyToAll()} title="Queue convert / Also-make for listed files">
            Export all
          </Button>
        </div>
        <nav className="media-tools-steps" aria-label="Media tools steps">
          {MEDIA_TOOLS_STEPS.map((s, i) => {
            const done = stepDone(s.id, step, recipe)
            const current = s.id === step
            return (
              <Button
                key={s.id}
                type="button"
                kind={current ? 'primary' : 'secondary'}
                selected={current}
                className={`media-tools-step${current ? ' current' : ''}${done ? ' done' : ''}`}
                aria-current={current ? 'step' : undefined}
                onClick={() => focusStep(s.id)}
              >
                <span className="media-tools-step-index" aria-hidden>
                  {done && !current ? '✓' : i + 1}
                </span>
                <span className="media-tools-step-text">
                  <strong>{s.label}</strong>
                  <span className="muted small">{s.hint}</span>
                </span>
              </Button>
            )
          })}
        </nav>
      </header>

      <div className="media-tools-board">
        <aside
          ref={(n) => {
            filesRef.current = n
          }}
          className={`media-tools-files${step === 'files' ? ' is-focus' : ''}`}
          aria-label="Files"
          data-testid="media-tools-files"
        >
          <h3 className="media-tools-pane-title">Files</h3>
          <ul className="media-tools-file-list">
            {recipe.files.map((f) => (
              <li key={f}>
                <Button
                  kind={selected === f ? 'primary' : 'ghost'}
                  selected={selected === f}
                  type="button"
                  className="media-tools-file-btn"
                  title={f}
                  onClick={() => selectFile(f)}
                >
                  <code>{fileLabel(f)}</code>
                </Button>
              </li>
            ))}
            {!recipe.files.length && <li className="muted">No files yet — drop media or add from the project.</li>}
          </ul>
          <div
            className="media-tools-drop"
            data-testid="media-tools-drop"
            onDragOver={(e) => {
              e.preventDefault()
              e.dataTransfer.dropEffect = 'copy'
            }}
            onDrop={(e) => {
              e.preventDefault()
              const paths = [...e.dataTransfer.files].map((f) => (f as File & { path?: string }).path).filter((p): p is string => !!p)
              onDropFiles(paths)
            }}
          >
            <p>Drop files here</p>
            <p className="muted small">Or add from Convert details / Cut › From Library.</p>
            {onFromLibrary && (
              <Button kind="secondary" type="button" onClick={onFromLibrary}>
                From Library…
              </Button>
            )}
          </div>
        </aside>

        <section
          ref={(n) => {
            cutRef.current = n
          }}
          className={`media-tools-cut${step === 'cut' ? ' is-focus' : ''}`}
          aria-label="Cut"
          data-testid="media-tools-cut"
        >
          <div className="media-tools-cut-head">
            <h3 className="media-tools-pane-title">Cut (optional)</h3>
            <div className="media-tools-smart" data-testid="media-tools-smart">
              <span className="muted small">Smart split suggestions</span>
              {smart.map((s) => (
                <Button
                  key={s.id}
                  kind="secondary"
                  type="button"
                  disabled={!s.available}
                  title={s.reason}
                  aria-disabled={!s.available}
                >
                  {s.label}
                </Button>
              ))}
            </div>
          </div>
          {partBudget && (
            <p className="media-tools-part-budget muted small" data-testid="media-tools-part-budget" role="status">
              Per-part estimate: {partBudget.files.toLocaleString()} file{partBudget.files === 1 ? '' : 's'} · {partBudget.time} · ~
              {partBudget.size} · disk {partBudget.disk}
            </p>
          )}
          <div className="media-tools-embed">
            <SplitView defaultDir={defaultSplitDir} onQueued={queued} onFromLibrary={onFromLibrary} />
          </div>
        </section>

        <aside
          ref={(n) => {
            outputRef.current = n
          }}
          className={`media-tools-output-side${step === 'output' ? ' is-focus' : ''}`}
          aria-label="Output"
          data-testid="media-tools-output"
        >
          <h3 className="media-tools-pane-title">Output</h3>
          <SegmentedControl
            label="Output mode"
            value={recipe.output.mode}
            onChange={(mode) => setRecipe((r) => ({ ...r, output: { ...r.output, mode } }))}
            items={[
              { id: 'keep', label: 'Keep format' },
              { id: 'convert', label: 'Convert' }
            ]}
          />
          <p className={`media-tools-lossless${lossless.lossless ? ' ok' : ''}`} role="status">
            <strong>{lossless.label}</strong>
            <span className="muted small">{lossless.detail}</span>
          </p>

          <div className="media-tools-also" data-testid="media-tools-also">
            <span className="muted small">Also make</span>
            {alsoCatalog.map((chip) => {
              const on = recipe.output.alsoMake.includes(chip.id)
              const can = !!chip.settings
              return (
                <Button
                  key={chip.id}
                  kind={on ? 'primary' : 'secondary'}
                  type="button"
                  selected={on}
                  disabled={!can}
                  title={chip.reason ?? chip.label}
                  onClick={() => toggleAlso(chip.id)}
                >
                  {chip.label}
                </Button>
              )
            })}
          </div>

          <div className="media-tools-per-parts" data-testid="media-tools-per-parts">
            <h4 className="media-tools-pane-title">Per part</h4>
            {partRows.length === 0 ? (
              <p className="muted small" title="Open a file in Cut so Split can plan parts">
                Open a file in Cut for named part sizes and times.
              </p>
            ) : (
              <ul className="media-tools-per-parts-list">
                {partRows.map((row) => (
                  <li key={row.index}>
                    <span className="media-tools-per-parts-name">{row.label}</span>
                    <span className="muted small">
                      {row.durationLabel} · {row.sizeLabel} · {row.modeLabel}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {partBudget && (
              <p className="media-tools-per-parts-total muted small" role="status">
                Total · {partBudget.files.toLocaleString()} part{partBudget.files === 1 ? '' : 's'} · {partBudget.time} · ~
                {partBudget.size} · disk {partBudget.disk}
              </p>
            )}
          </div>

          <div className="media-tools-gaps" data-testid="media-tools-gaps">
            {gaps
              .filter((g) => g.id !== 'partBudget')
              .map((g) => {
                const field = g.field
                const checked = field ? !!recipe.output[field] : false
                return (
                  <span key={g.id} className="media-tools-gap-row" title={g.reason}>
                    <Checkbox
                      label={g.label}
                      checked={checked}
                      disabled={!g.available}
                      onChange={(v) => {
                        if (!field || !g.available) return
                        setRecipe((r) => ({ ...r, output: { ...r.output, [field]: v } }))
                      }}
                    />
                    {g.reason ? (
                      <Popover label={`About ${g.label}`} trigger="?">
                        <p className="media-tools-gap-help muted small">{g.reason}</p>
                      </Popover>
                    ) : null}
                  </span>
                )
              })}
          </div>

          {batchError && (
            <p className="error" role="alert">
              {batchError}
            </p>
          )}
          {alsoNote && (
            <p className="muted small" role="status">
              {alsoNote}
            </p>
          )}
          <div className="media-tools-side-actions">
            <Button kind="secondary" type="button" onClick={saveRecipe}>
              Save as recipe
            </Button>
            <Button
              kind="secondary"
              type="button"
              loading={batchBusy}
              disabled={batchBusy}
              title="Queues Convert (when selected) and Also-make chips for every listed file"
              onClick={() => void applyToAll()}
            >
              Apply to all {Math.max(1, recipe.files.length || media.length + audio.length)} files
            </Button>
          </div>

          {recipe.output.mode === 'convert' && (
            <div className="media-tools-convert-details" data-testid="media-tools-convert">
              <h4 className="media-tools-pane-title">Convert details</h4>
              <div className="media-tools-embed">
                <ConvertView
                  media={media}
                  audio={audio}
                  settings={settings}
                  scan={scan}
                  onSettings={onSettings}
                  onImport={(paths, recursive) => {
                    onImport(paths, recursive)
                    onDropFiles(paths)
                  }}
                  onCancelScan={onCancelScan}
                  onQueued={queued}
                />
              </div>
            </div>
          )}
        </aside>
      </div>

      <section
        ref={(n) => {
          queueRef.current = n
        }}
        className={`media-tools-queue${step === 'queue' ? ' is-focus' : ''}`}
        aria-label="Queue"
        data-testid="media-tools-queue"
      >
        <div className="media-tools-queue-head">
          <h3 className="media-tools-pane-title">Queue</h3>
          <Button kind="secondary" type="button" onClick={onOpenJobs}>
            Open Jobs
          </Button>
        </div>
        {toolJobs.length === 0 ? (
          <p className="muted">No convert or split jobs yet. Finish Cut or Output to queue work.</p>
        ) : (
          <ul className="media-tools-queue-list">
            {toolJobs.map((j) => {
              const pct = jobPercent(j)
              return (
                <li key={j.id}>
                  <div className="media-tools-queue-row">
                    <span className="media-tools-queue-title">{j.title}</span>
                    <span className="muted small">{j.status}</span>
                  </div>
                  <ProgressBar label={`${j.title} progress`} value={pct == null ? undefined : pct / 100} />
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <footer className="media-tools-foot">
        <Button kind="ghost" type="button" disabled={step === 'files'} onClick={() => focusStep(prevStep(step))}>
          Back
        </Button>
        <span className="muted small" role="status" data-testid="media-tools-session">
          Media tools · {recipe.files.length} file{recipe.files.length === 1 ? '' : 's'}
          {partRows.length ? ` · ${partRows.length} part${partRows.length === 1 ? '' : 's'}` : ''}
          {toolJobs.length ? ` · ${toolJobs.length} job${toolJobs.length === 1 ? '' : 's'}` : ''}
          {' · '}
          {lossless.lossless ? 'lossless where possible' : lossless.label}
        </span>
        <Button kind="secondary" type="button" disabled={step === 'queue'} onClick={() => focusStep(nextStep(step))}>
          Next
        </Button>
      </footer>
    </div>
  )
}
