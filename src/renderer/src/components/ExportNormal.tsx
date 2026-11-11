import { Button, ChoiceCards, Popover, SegmentedControl } from '../ui'
import { ExportSummary } from './ExportSummary'
import {
  GOAL_QUALITIES,
  GOAL_QUALITY_LABEL,
  encoderPlaceOf,
  normalCards,
  normalSizes,
  pickVideoGoal,
  recognizeVideoGoal,
  retestable,
  sameSettings,
  settingsSnapshot,
  settingsSummary,
  videoRecipePatch,
  videoSummary,
  whyThis,
  type ExportGoalId,
  type ExportStudio,
  type GoalCapabilities,
  type GoalQuality,
  type GoalSelection,
  type ProjectShape,
  type VideoGoalId
} from '../../../shared/exportGoals'
import { exportFormat, resolveExportFormatId } from '../../../shared/exportFormats'
import type { ExportPreset, RenderSettings, Resolution } from '../../../shared/types'

/** Icons for the goal cards (decorative). */
const GOAL_ICON: Record<ExportGoalId, string> = { share: '⇪', play: '▶', editor: '✂', best: '◆', archive: '▣', audio: '♪', stems: '≡', mix: '◎' }

/** The user's last Normal pick, kept for this app session so two goals with the same recipe don't flip. */
let lastSelection: GoalSelection | null = null

export const UNDO_LABEL = 'Export settings'

/**
 * Normal export view (3511c, spec planning/design/EXPORT-DIALOG.md §2): start from the goal. Writes the SAME
 * project.render fields as Advanced, through videoRecipePatch() as one undo step; settings no recipe makes show
 * "Custom settings" and are never overwritten until the user picks a goal or resets.
 */
export function ExportNormal(p: {
  studio: ExportStudio
  settings: RenderSettings
  /** "Same as project": the size and fps the project had when the window opened. */
  project: ProjectShape
  /** The size picked in Normal for destinations that follow the project (starts as `project`). */
  shape: ProjectShape
  onShape: (s: ProjectShape) => void
  /** The settings when the window opened (the last export's): "Same as last time". */
  opening: RenderSettings
  caps: GoalCapabilities
  presets: ExportPreset[]
  onRender: (patch: Partial<RenderSettings>, label?: string) => void
  onPreset: (p: ExportPreset) => void
  /** Runs this PC's test exports again (the window's owner calls the perf service). */
  onRetest: () => void
  /** Music Video: sound-only goals are made by the Music engine's mix export. */
  onAudioGoal?: () => void
}): React.JSX.Element {
  const s = p.settings
  const { cards, notOffered } = normalCards(p.studio, p.shape, p.caps)
  const selection = recognizeVideoGoal(s, p.studio, p.shape, p.caps, lastSelection)
  const custom = selection === null
  const recipe = selection ? pickVideoGoal(selection.goal, p.shape, p.caps, selection.where, selection.quality) : null
  const r = recipe?.ok ? recipe.recipe : null

  const apply = (goal: VideoGoalId, where: string | null, quality: GoalQuality | null, shape: ProjectShape = p.shape): void => {
    const res = pickVideoGoal(goal, shape, p.caps, where, quality)
    if (!res.ok) return
    lastSelection = { goal, where: res.recipe.where, quality: res.recipe.quality }
    p.onRender(videoRecipePatch(res.recipe), UNDO_LABEL)
  }
  const pick = (id: ExportGoalId): void => {
    const card = cards.find((c) => c.id === id)
    if (!card || card.waiting) return
    if (id === 'audio' || id === 'stems' || id === 'mix') return p.onAudioGoal?.()
    apply(id as VideoGoalId, null, null)
  }
  const reset = (): void => {
    const first = cards.find((c) => !c.waiting && c.id !== 'audio' && c.id !== 'stems' && c.id !== 'mix')
    if (first) apply((lastSelection?.goal ?? first.id) as VideoGoalId, lastSelection?.where ?? null, null)
  }

  const goal = selection?.goal ?? null
  const whereChoices = goal ? (cards.find((c) => c.id === goal)?.where.filter((w) => w.available) ?? []) : []
  const sizes = selection && r ? normalSizes(selection.goal, selection.where, p.project.resolution) : []
  const sameAsLast = sameSettings(s, p.opening)
  const fmt = exportFormat(resolveExportFormatId(s.format).id)
  const capOf = p.caps.formats[fmt.id]

  return (
    <div className="export-normal">
      <section>
        <div className="export-normal-head">
          <h3 id="export-goal-title">What’s it for?</h3>
          <div className="row">
            {custom && (
              <>
                <span className="export-custom-chip" role="status">
                  ● Custom settings
                </span>
                <Button kind="ghost" onClick={reset} title="Goes back to the recommended settings for the last goal you picked">
                  Reset to recommended
                </Button>
              </>
            )}
            <Button
              kind="secondary"
              disabled={sameAsLast}
              title={sameAsLast ? 'These are already the settings of the last export' : 'Puts back the settings this export had when you opened this window (the last export’s)'}
              onClick={() => p.onRender(settingsSnapshot(p.opening), UNDO_LABEL)}
            >
              ↺ Same as last time
            </Button>
            <Popover label="My presets" trigger="My presets ▾">
              {p.presets.length ? (
                <div className="export-preset-list" role="list">
                  {p.presets.map((x) => (
                    <div role="listitem" key={x.id}>
                      <Button kind="ghost" onClick={() => p.onPreset(x)}>
                        {x.name}
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="muted small">No saved presets yet. Save one in Advanced › Presets.</p>
              )}
            </Popover>
          </div>
        </div>
        <ChoiceCards<ExportGoalId>
          label="What’s it for?"
          className={`export-goals n${cards.length}`}
          value={goal}
          onChange={pick}
          items={cards.map((c) => ({ id: c.id, label: c.label, detail: c.waiting ? 'Checking this PC…' : c.blurb, waiting: c.waiting, icon: GOAL_ICON[c.id], testId: `export-goal-${c.id}` }))}
        />
        {notOffered.length > 0 && (
          <p className="export-not-offered small" data-testid="export-not-offered">
            Not offered here:{' '}
            {notOffered.map((g, i) => (
              <span key={g.id}>
                {i > 0 && ' · '}
                <b>{g.label}</b>: {g.reason}
                {retestable(g.reason) && (
                  <>
                    {' '}
                    <Button kind="ghost" className="export-inline-link" onClick={p.onRetest}>
                      Run the test again
                    </Button>
                  </>
                )}
              </span>
            ))}
          </p>
        )}
      </section>

      <section className="export-normal-controls">
        <label className="field">
          <span>Where</span>
          <select
            aria-label="Where"
            disabled={!selection}
            value={selection?.where ?? ''}
            onChange={(e) => selection && apply(selection.goal, e.target.value, null)}
          >
            {!selection && <option value="">Custom</option>}
            {whereChoices.map((w) => (
              <option key={w.id} value={w.id}>
                {w.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Size</span>
          <select
            aria-label="Size"
            disabled={!selection || sizes.length < 2}
            value={selection ? s.resolution : ''}
            onChange={(e) => {
              if (!selection) return
              const shape = { ...p.shape, resolution: e.target.value as Resolution }
              p.onShape(shape)
              apply(selection.goal, selection.where, selection.quality, shape)
            }}
          >
            {!selection && <option value="">{s.resolution.replace('x', '×')} (custom)</option>}
            {sizes.map((x) => (
              <option key={x.id} value={x.id}>
                {x.label}
              </option>
            ))}
          </select>
        </label>
        <div className="field">
          <span id="export-quality-label">Quality</span>
          <SegmentedControl<GoalQuality>
            label="Quality"
            value={selection?.quality ?? null}
            onChange={(q) => selection && apply(selection.goal, selection.where, q)}
            items={GOAL_QUALITIES.map((q) => ({ id: q, label: GOAL_QUALITY_LABEL[q], disabled: !selection }))}
          />
        </div>
      </section>

      {r ? (
        <ExportSummary
          custom={false}
          line={videoSummary(r)}
          recommendedFor={whereChoices.find((w) => w.id === r.where)?.label ?? cards.find((c) => c.id === r.goal)?.label}
          tested={r.tested}
          lufs={r.lufs}
          why={whyThis(r)}
        />
      ) : (
        <ExportSummary custom line={settingsSummary(s, encoderPlaceOf(s, p.caps))} tested={!!capOf?.verified} />
      )}
    </div>
  )
}
