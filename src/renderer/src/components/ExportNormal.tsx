import { Button, ChoiceCards, Popover, SegmentedControl } from '../ui'
import { ExportSummary } from './ExportSummary'
import {
  AUDIO_GOALS,
  GOAL_QUALITIES,
  GOAL_QUALITY_LABEL,
  STUDIO_GOALS,
  audioRecipeChoices,
  mixSummary,
  recognizeAudioGoal,
  resolveAudioGoal,
  type AudioGoalId,
  type AudioSelection,
  type MixChoices,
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

/** The export window's "?" (header): how the two views relate, behind a popover (help-text rule 2026-11-08). */
export function ExportHelp(): React.JSX.Element {
  return (
    <span className="export-help">
      <Popover label="About the export window" trigger={<span aria-hidden="true">?</span>}>
        <p className="export-why" data-testid="export-help">
          Normal starts from what the file is for and picks settings this PC has proven. Advanced shows every setting. Both change the same settings; the one you used last opens next time. More in Help: “Export: Normal and Advanced”.
        </p>
      </Popover>
    </span>
  )
}

/** The user's last Music goal pick (this app session), so goals with the same choices don't flip. */
let lastAudioSelection: AudioSelection | null = null

/**
 * Music route of the export window (3511c checkpoint 3): Audio only / Stems / Mix over the SAME choices the Advanced
 * (former "Mix as audio file") controls edit; a pick sets container, bit depth, dither, MP3 rate and stems only.
 */
export function MusicNormal(p: {
  choices: MixChoices
  onChoices: (c: MixChoices) => void
  caps: GoalCapabilities
  /** Why nothing can be rendered (no music, unsupported content): every goal is listed as not offered with it. */
  refusal: string | null
  hasLoop: boolean
}): React.JSX.Element {
  const c = p.choices
  const ids = STUDIO_GOALS.music as readonly AudioGoalId[]
  const sel = p.refusal ? null : recognizeAudioGoal(c, 'music', p.caps, lastAudioSelection)
  const recipe = sel ? resolveAudioGoal(sel.goal, sel.where, sel.quality, p.caps) : null
  const r = recipe?.ok ? recipe.recipe : null
  const apply = (goal: AudioGoalId, where: string | null, quality: GoalQuality | null): void => {
    const w = where ?? AUDIO_GOALS[goal].where[0].id
    const res = resolveAudioGoal(goal, w, quality, p.caps)
    if (!res.ok) return
    lastAudioSelection = { goal, where: w, quality: res.recipe.quality }
    p.onChoices(audioRecipeChoices(res.recipe, c))
  }
  const reset = (): void => apply(lastAudioSelection?.goal ?? 'mix', lastAudioSelection?.where ?? null, null)
  return (
    <div className="export-normal">
      <section>
        <div className="export-normal-head">
          <h3>What’s it for?</h3>
          {!sel && !p.refusal && (
            <div className="row">
              <span className="export-custom-chip" role="status">
                ● Custom settings
              </span>
              <Button kind="ghost" onClick={reset}>
                Reset to recommended
              </Button>
            </div>
          )}
        </div>
        {!p.refusal && (
          <ChoiceCards<AudioGoalId>
            label="What’s it for?"
            className={`export-goals n${ids.length}`}
            value={sel?.goal ?? null}
            onChange={(id) => apply(id, null, null)}
            items={ids.map((id) => ({ id, label: AUDIO_GOALS[id].label, detail: AUDIO_GOALS[id].blurb, icon: GOAL_ICON[id], testId: `export-goal-${id}` }))}
          />
        )}
        {p.refusal && (
          <p className="export-not-offered small" data-testid="export-not-offered">
            Not offered here:{' '}
            {ids.map((id, i) => (
              <span key={id}>
                {i > 0 && ' · '}
                <b>{AUDIO_GOALS[id].label}</b>
              </span>
            ))}
            : {p.refusal}
          </p>
        )}
      </section>
      <section className="export-normal-controls">
        <label className="field">
          <span>Where</span>
          <select aria-label="Where" disabled={!sel} value={sel?.where ?? ''} onChange={(e) => sel && apply(sel.goal, e.target.value, null)}>
            {!sel && <option value="">Custom</option>}
            {sel &&
              AUDIO_GOALS[sel.goal].where.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.label}
                </option>
              ))}
          </select>
        </label>
        <label className="field">
          <span>Length</span>
          <select aria-label="Length" value={c.range} onChange={(e) => p.onChoices({ ...c, range: e.target.value as MixChoices['range'] })}>
            <option value="all">{Number(c.tail) > 0 ? `Whole song + ${Number(c.tail)} s tail` : 'Whole song'}</option>
            <option value="loop" disabled={!p.hasLoop}>
              Loop range{p.hasLoop ? '' : ' (set one first)'}
            </option>
          </select>
        </label>
        <div className="field">
          <span>Quality</span>
          <SegmentedControl<GoalQuality>
            label="Quality"
            value={sel?.quality ?? null}
            onChange={(q) => sel && apply(sel.goal, sel.where, q)}
            items={GOAL_QUALITIES.map((q) => ({ id: q, label: GOAL_QUALITY_LABEL[q], disabled: !sel }))}
          />
        </div>
      </section>
      {r ? (
        <ExportSummary custom={false} line={mixSummary(c)} recommendedFor={AUDIO_GOALS[r.goal].where.find((w) => w.id === r.where)?.label} why={whyThis(r)} />
      ) : (
        <ExportSummary custom={!p.refusal} line={mixSummary(c)} />
      )}
    </div>
  )
}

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
