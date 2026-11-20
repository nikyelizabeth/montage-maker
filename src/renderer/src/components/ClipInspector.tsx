import { useEffect, useMemo, useRef, useState } from 'react'
import { registerCommands } from '../store/commands'
import { SELECTION_SCOPE_LABEL } from '../../../shared/scopeLabels'
import { locate, type ClipRef, type Located } from '../../../shared/montage/edit'
import { layersOverClip, type LayerOverClip } from '../../../shared/montage/layers'
import type { ClipInstance, Rect } from '../../../shared/montage/model'
import { common as commonValue, effectiveArrangement, effectiveAt, usesPicks, type Effective, type FilterRule, type OverlayRule, type ReshuffleScope, type Scoped, type TransitionRule } from '../../../shared/montage/effects'
import type { Eq, FilterPreset, Flip, MediaItem } from '../../../shared/types'
import { EqEditor } from './EqEditor'
import { renameClips, renameMedia } from '../store/titles'
import { TitleFields } from './TitleEdit'
import { conformChange, conformRefusal, realtimeChange } from '../../../shared/montage/conform'
import { clampSpeed, clipSpeed, MAX_REVERSE_SOURCE, SPEED_MAX, SPEED_MIN, SPEED_PRESETS } from '../../../shared/montage/speed'
import type { SpeedChange } from '../../../shared/montage/edit'
import {
  CLIP_LOUDNESS_TARGETS,
  DEFAULT_CLIP_GATE,
  type ClipGate
} from '../../../shared/montage/clipLoudness'
import { displayTitle } from '../../../shared/titles'
import { Button } from '../ui/Button'
import { Select, TextField } from '../ui/Fields'
import { alternateCount } from '../../../shared/montage/alternates'
import {
  addAlternateToSelected,
  cycleSelectedAlternates,
  pickFinalSelected,
  applyFields,
  applySpeed,
  applySpeedPerRef,
  applyToRefs,
  applyToSource,
  freezeAt,
  normalizeSelectedLoudness,
  otherUses,
  probeSourceRate,
  SCOPE_LABELS,
  scopeRefs,
  setPhotoDurations,
  setSelectedClipGate,
  type Scope
} from '../store/clipEdits'
import { applyProjectOps } from '../store/ops'
import { setSelectedGenerators } from '../store/generators'
import { clearJL, jlStateOf, setJL } from '../store/jlCuts'
import { OPS_VERSION } from '../../../shared/oplayer/types'
import type { ClipGenerator, CreditsSpec } from '../../../shared/montage/generators'
import { CreditsEditor } from './CreditsEditor'
import { reshuffleEffects, useProjectState } from '../store/project'
import { getSelection, useSelection } from '../store/selection'
import { filterRuleText, FilterRuleFields, freshFilter, freshTransition, overlayRuleText, ScopeCard, transitionRuleText, TransitionRuleFields } from './EffectRules'
import { CATEGORY_HELP, CATEGORY_TITLES } from './EffectsPanel'
import { OverlayRuleFields } from './OverlayRuleFields'
import { InspectorGroup } from './InspectorGroup'
import { t } from '../store/i18n'
import { InspectorRow } from '../ui/Layout'
import { AutoKeyToggle, KeyframeDiamond } from './KeyframeControls'
import { kenBurnsRun, setValueAtPlayhead, useKfSubject, valueAt } from '../store/keyframeEdits'
import type { KbMode } from '../../../shared/montage/kenBurns'
import { usePreviewState } from '../preview/active'

/** The effect picks a clip scope covers. */
function reshuffleScope(scope: Scope, clips: ClipInstance[]): ReshuffleScope {
  if (scope === 'all') return { kind: 'project' }
  const focus = (getSelection().anchor ?? [...getSelection().keys][0] ?? '').split('/')
  if (scope === 'scene' && focus[0]) return { kind: 'scene', scene: focus[0] }
  if (scope === 'panel' && focus[1]) return { kind: 'panel', scene: focus[0], panel: focus[1] }
  return { kind: 'clips', clips: clips.map((c) => c.id) }
}

const FLIP_LABELS: Record<Flip, string> = { none: 'None', h: 'Horizontal', v: 'Vertical', hv: 'Both' }
const OVER_KIND: Record<LayerOverClip['kind'], string> = { frame: 'whole frame', panel: 'this panel', clip: 'this clip', rule: 'repeated in panels' }

type ClipCategory = 'filter' | 'transition' | 'overlay'

/** A clip-scope card's values across the clips: their own settings, what applies, and what they inherit. */
function clipCard<T>(located: Located[], render: Parameters<typeof effectiveAt>[0], cat: ClipCategory) {
  const own = commonValue(located.map((l) => l.clip.effects?.[cat] as Scoped<T> | undefined), (v) => JSON.stringify(v ?? null))
  const effective = commonValue(located.map((l) => effectiveAt<T>(render, cat, l.scene, l.panel, l.clip)))
  const inherited = commonValue(located.map((l) => effectiveAt<T>(render, cat, l.scene, l.panel)))
  return {
    own,
    effective: (effective ?? 'mixed') as Effective<Scoped<T>> | 'mixed',
    inherited: inherited as Effective<Scoped<T>> | 'mixed' | undefined
  }
}

// In the Inspector the long clip section folds into groups: Filters, Transition and Masking/sound/crop start open for a clip (UX-video-efficiency-reduce), the rest start folded (UI-7d). A group the user opens or closes stays that way (InspectorGroup remembers it).
const FILTER_OPEN = ['clip']
const NONE_OPEN: string[] = []

const FULL: Rect = { x: 0, y: 0, w: 1, h: 1 }
const MIXED = '__mixed'

/** One value when every clip agrees, otherwise `MIXED`. */
function common<T>(list: T[], key: (v: T) => string): string {
  if (!list.length) return ''
  const first = key(list[0])
  return list.every((v) => key(v) === first) ? first : MIXED
}

/** Bulk changes to timeline clips: the selection, its panel or scene, or the whole montage. */
/** The credits of the selection when it is exactly one credits generator clip, else null. */
function creditsSpecOf(clips: Located['clip'][]): CreditsSpec | null {
  const credits = clips.filter((c) => !c.sourceId && c.generator?.kind === 'credits')
  const gen = credits.length === 1 ? credits[0].generator : undefined
  return gen?.kind === 'credits' ? gen.credits : null
}

function ClipCountRow({ clips, photos }: { clips: number; photos: number }): React.JSX.Element {
  return (
    <InspectorRow label="Clips">
      <span className="muted small" title="Changes are one undo step each. Photo length and Flip change the clips chosen in “Apply to”.">
        <span className="fx-badge scope-label">{SELECTION_SCOPE_LABEL.selected}</span>{' '}
        {clips.toLocaleString()} clip{clips === 1 ? '' : 's'}
        {photos ? ` (${photos.toLocaleString()} photo${photos === 1 ? '' : 's'})` : ''}
      </span>
    </InspectorRow>
  )
}

function PhotoLengthRow({ hasPhotos, photoLen, scope, onFocus, onApply }: { hasPhotos: boolean; photoLen: string; scope: Scope; onFocus: () => void; onApply: (seconds: number) => void }): React.JSX.Element {
  return (
    <InspectorRow label="Photo length (s)">
      <input
        type="number"
        min={0.1}
        step={0.1}
        disabled={!hasPhotos}
        placeholder={photoLen === MIXED ? 'Mixed' : ''}
        key={`${photoLen}:${scope}`}
        defaultValue={photoLen && photoLen !== MIXED ? Number(photoLen) : undefined}
        title={
          hasPhotos
            ? 'Seconds each photo clip stays on screen (more than 0); press Enter or leave the field to apply. Videos and GIFs are trimmed on the timeline instead.'
            : 'No photos in these clips; videos and GIFs are trimmed on the timeline instead'
        }
        onFocus={onFocus}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        onBlur={(e) => {
          const v = Number(e.target.value)
          if (e.target.value !== '' && v > 0 && v.toFixed(2) !== photoLen) onApply(v)
        }}
      />
    </InspectorRow>
  )
}

export function ClipInspector({ saved, onSaved }: { saved: FilterPreset[]; onSaved: (list: FilterPreset[]) => void }): React.JSX.Element {
  const { project } = useProjectState()
  const selection = useSelection()
  const [scope, setScope] = useState<Scope>('selected')
  const kfSubject = useKfSubject()
  const kfNow = usePreviewState()?.time ?? 0
  const [kfNote, setKfNote] = useState<string | null>(null)
  const interaction = useRef(0)
  const touch = (): void => {
    interaction.current++
  }
  const key = (name: string): string => `clip:${name}:${interaction.current}`

  const media = useMemo(() => new Map(project.media.map((m) => [m.id, m])), [project.media])
  // scopeRefs reads the selection store, so the selection is a dependency too.
  const located = useMemo(
    () =>
      scopeRefs(scope, project)
        .map((r) => locate(project.arrangement, r))
        .filter((l): l is Located => !!l),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scope, project.arrangement, selection]
  )
  const clips = useMemo(() => located.map((l) => l.clip), [located])
  const cards = useMemo(
    () => ({
      filter: clipCard<FilterRule>(located, project.render, 'filter'),
      transition: clipCard<TransitionRule>(located, project.render, 'transition'),
      overlay: clipCard<OverlayRule>(located, project.render, 'overlay')
    }),
    [located, project.render]
  )
  const uses = useMemo(() => (scope === 'selected' ? otherUses(project) : 0), [scope, project, selection]) // eslint-disable-line react-hooks/exhaustive-deps
  const photos = clips.filter((c) => c.sourceId && media.get(c.sourceId)?.kind === 'image')

  if (!selection.keys.size && scope !== 'all')
    return (
      <p className="muted small">
        Select clips in the timeline (or click a panel in the preview) to change their length, filter, flip or crop. Ctrl+click adds clips, Shift+click selects a range, and “Select matching” finds similar
        clips anywhere in the montage.
      </p>
    )

  const flip = common(clips, (c) => c.flip ?? 'none')
  const cropKey = common(clips, (c) => JSON.stringify(c.crop ?? FULL))
  const crop: Rect = cropKey && cropKey !== MIXED ? (JSON.parse(cropKey) as Rect) : (clips.find((c) => c.crop)?.crop ?? FULL)
  const photoLen = common(photos, (c) => c.duration.toFixed(2))
  const videos = clips.filter((c) => c.sourceId && media.get(c.sourceId)?.kind === 'video')
  const gain = common(videos, (c) => String(c.gain ?? 0))
  const eqKey = common(videos, (c) => JSON.stringify(c.eq ?? null))
  const videoRefs = (): ClipRef[] =>
    scopeRefs(scope).filter((r) => {
      const id = locate(project.arrangement, r)?.clip.sourceId
      return !!id && media.get(id)?.kind === 'video'
    })
  const setRule =
    (cat: ClipCategory) =>
    (v: Scoped<FilterRule> | Scoped<TransitionRule> | Scoped<OverlayRule> | null, coalesce?: boolean): void => {
      applyFields(scope, { rules: { [cat]: v } }, CATEGORY_TITLES[cat], coalesce ? key(cat) : undefined)
    }
  const mask = common(clips, (c) => String(!!c.overlayMask))
  const sources = [...new Set(clips.map((c) => c.sourceId).filter((id): id is string => !!id))].map((id) => media.get(id)).filter((m): m is MediaItem => !!m)
  const titles = common(clips, (c) => c.title ?? '')
  const useTitle = titles === MIXED ? 'mixed' : titles || undefined
  const effective = clips.length === 1 ? layersOverClip(project, effectiveArrangement(project), clips[0].id) : null

  const setCrop = (patch: Partial<Rect>): void => {
    applyFields(scope, { crop: { ...crop, ...patch } }, 'Crop', key('crop'))
  }
  const pct = (v: number): number => Math.round(v * 100)

  // CE-credits-roll / FIX review: CreditsEditor at the top of the Video tab so it is visible
  // in the short inspector at 1366×768 (not buried under Filters / Masking).
  const creditsSpec = creditsSpecOf(clips)

  return (
    <div className="clip-inspector">
      {creditsSpec && (
        <InspectorGroup title="Credits" hint="Rolling or crawling credit rows for this clip" openFor={FILTER_OPEN}>
          <CreditsEditor
            value={creditsSpec}
            onChange={(c) => {
              setSelectedGenerators({ kind: 'credits', credits: c })
            }}
          />
        </InspectorGroup>
      )}
      <div className="clip-props">
      <InspectorRow label="Apply to">
        <select
          value={scope}
          title="Which clips the settings below change: the selected clips, their panel in this scene, their scene, or every clip"
          onChange={(e) => setScope(e.target.value as Scope)}
        >
          {(Object.keys(SCOPE_LABELS) as Scope[]).map((s) => (
            <option key={s} value={s} disabled={s !== 'all' && !selection.keys.size}>
              {SCOPE_LABELS[s]}
            </option>
          ))}
        </select>
      </InspectorRow>
      <ClipCountRow clips={clips.length} photos={photos.length} />
      <PhotoLengthRow
        hasPhotos={photos.length > 0}
        photoLen={photoLen}
        scope={scope}
        onFocus={touch}
        onApply={(v) => setPhotoDurations(scope, v, key('photo'))}
      />
      <InspectorRow label="Flip">
        <select
          value={flip}
          title="Mirror these clips left to right and/or upside down, in the preview and export"
          onChange={(e) => applyFields(scope, { flip: e.target.value as Flip }, 'Flip')}
        >
          {flip === MIXED && (
            <option value={MIXED} disabled>
              Mixed
            </option>
          )}
          {(Object.keys(FLIP_LABELS) as Flip[]).map((f) => (
            <option key={f} value={f}>
              {FLIP_LABELS[f]}
            </option>
          ))}
        </select>
      </InspectorRow>
      </div>
      {scope === 'selected' && sources.length > 0 && (
        <InspectorGroup title="Titles" hint="The title of this clip and of its file" openFor={NONE_OPEN}>
          <TitleFields
            file={sources.length === 1 ? sources[0].name : `${sources.length.toLocaleString()} different files`}
            sourceTitle={sources.length === 1 ? sources[0].title : null}
            useTitle={useTitle}
            useLabel={clips.length === 1 ? 'clip' : `${clips.length.toLocaleString()} clips`}
            sourceLabel="file"
            onSource={(text) => renameMedia(new Map([[sources[0].id, text]]))}
            onUse={(text) => renameClips(scopeRefs(scope), text)}
          />
        </InspectorGroup>
      )}

      <InspectorGroup title="Filters" hint="Filters on these clips" openFor={FILTER_OPEN}>
      <ScopeCard<FilterRule>
        title={CATEGORY_TITLES.filter}
        help={CATEGORY_HELP.filter}
        level="clip"
        count={clips.length}
        {...cards.filter}
        text={filterRuleText}
        fresh={freshFilter}
        onChange={setRule('filter')}
      >
        {(rule, set) => <FilterRuleFields rule={rule} onChange={set} canAppend saved={saved} onSaved={onSaved} />}
      </ScopeCard>
      </InspectorGroup>

      <InspectorGroup title="Transition" hint="The transition into these clips" openFor={FILTER_OPEN}>
      <ScopeCard<TransitionRule>
        title="Transition into the clip"
        help={CATEGORY_HELP.transition}
        level="clip"
        count={clips.length}
        {...cards.transition}
        text={transitionRuleText}
        fresh={freshTransition}
        offLabel="Hard cut"
        onChange={setRule('transition')}
      >
        {(rule, set) => <TransitionRuleFields rule={rule} onChange={set} />}
      </ScopeCard>
      </InspectorGroup>

      <InspectorGroup title="Overlays" hint="Overlays inside the panels of these clips" openFor={NONE_OPEN}>
      <ScopeCard<OverlayRule>
        title={CATEGORY_TITLES.overlay}
        help={CATEGORY_HELP.overlay}
        level="clip"
        count={clips.length}
        {...cards.overlay}
        text={overlayRuleText}
        fresh={() => ({ pick: 'single', options: [[{ preset: { kind: 'circles' }, blend: 'screen' }]] })}
        onChange={setRule('overlay')}
      >
        {(rule, set) => <OverlayRuleFields value={{ mode: 'override', value: rule }} bare canAppend onChange={(v, c) => v?.mode === 'override' && v.value && set(v.value, c)} />}
      </ScopeCard>
      </InspectorGroup>

      <div className="row wrap">
        <button
          disabled={!usesPicks(project)}
          title={
            usesPicks(project)
              ? 'New random and cycling filter and transition choices for these clips. Clips with their own fixed setting keep it. Undo brings the old choices back.'
              : 'Only needed when a filter or transition setting picks at random or cycles through several choices'
          }
          onClick={() => reshuffleEffects(reshuffleScope(scope, clips), `Reshuffle effects (${SCOPE_LABELS[scope].toLowerCase()})`)}
        >
          Reshuffle effects
        </button>
        {scope === 'selected' && (
          <button
            disabled={!uses}
            title={
              uses
                ? 'Edits change only the selected clips. This copies their filter, transition, overlays, flip and crop to every other clip that shows the same photo or video.'
                : 'No other clip shows the same photo or video'
            }
            onClick={() => applyToSource()}
          >
            Apply to all occurrences of this source{uses ? ` (${uses.toLocaleString()} more)` : ''}
          </button>
        )}
      </div>

      <InspectorGroup title="Masking, sound and crop" hint="Whole-frame overlay masking, the clip's own volume and EQ, and cropping" openFor={FILTER_OPEN}>
      <fieldset className="overlay-fields">
        <legend>Whole-frame overlays</legend>
        <label className="check" title="Whole-frame overlays are drawn once over every panel together; this cuts them away over this clip's panel while the clip shows.">
          <input
            type="checkbox"
            checked={mask === 'true'}
            ref={(el) => {
              if (el) el.indeterminate = mask === MIXED
            }}
            onChange={(e) => applyFields(scope, { overlayMask: e.target.checked }, e.target.checked ? 'Mask whole-frame overlays' : 'Unmask whole-frame overlays')}
          />{' '}
          Mask whole-frame overlays over this clip
        </label>
        {effective && (
          <>
            <p className="muted small">Showing over this clip (top first):</p>
            {effective.length ? (
              <ul className="effective-layers small">
                {effective.map((e) => (
                  <li key={e.id} className={e.masked ? 'muted' : ''}>
                    {e.name} <span className="muted">· {OVER_KIND[e.kind]}</span>
                    {e.masked && <span className="muted"> · masked over this panel</span>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted small">None.</p>
            )}
          </>
        )}
      </fieldset>

      {videos.length > 0 && (
        <label className="field slider">
          <span>Volume</span>
          <input
            data-testid="clip-volume"
            type="range"
            min={-40}
            max={12}
            step={0.5}
            value={gain === MIXED ? 0 : Number(gain)}
            onPointerDown={touch}
            onKeyDown={touch}
            onChange={(e) => applyFields(scope, { gain: Number(e.target.value) }, 'Clip volume', key('gain'))}
            onDoubleClick={() => applyFields(scope, { gain: 0 }, 'Clip volume')}
            title="The video's own sound, −40 to +12 dB, before its panel's level. Double-click for 0 dB."
          />
          <span className="value">{gain === MIXED ? 'Mixed' : `${Number(gain) > 0 ? '+' : ''}${Number(gain).toFixed(1)} dB`}</span>
        </label>
      )}
      {videos.length === 1 && scope === 'selected' && clips.length === 1 && kfSubject?.kind === 'clip' && kfSubject.target.id === clips[0].id && (
        <div className="kf-inspector">
          <div className="field kf-field">
            <span title="Change the volume over time: add keyframes at the playhead; the value between them is smooth">Volume keyframes</span>
            <KeyframeDiamond s={kfSubject} prop="volume" onNote={setKfNote} />
            <AutoKeyToggle />
          </div>
          {kfSubject.kf?.volume?.length ? (
            <label className="field slider">
              <span>Volume change here</span>
              <input
                type="range"
                min={-60}
                max={24}
                step={0.5}
                value={valueAt(kfSubject, 'volume', Math.min(kfSubject.duration, Math.max(0, kfNow - kfSubject.start)))}
                title="Extra dB added to the clip's volume at the playhead (on a keyframe: changes it; between keyframes: adds one if Auto-key is on). Double-click for 0 dB."
                onPointerDown={touch}
                onKeyDown={touch}
                onChange={(e) => setKfNote(setValueAtPlayhead(kfSubject, 'volume', Number(e.target.value), kfNow, key('kfvol')))}
                onDoubleClick={() => setKfNote(setValueAtPlayhead(kfSubject, 'volume', 0, kfNow))}
              />
              <span className="value">{`${valueAt(kfSubject, 'volume', Math.min(kfSubject.duration, Math.max(0, kfNow - kfSubject.start))).toFixed(1)} dB`}</span>
            </label>
          ) : null}
          {kfNote && <p className="muted small">{kfNote}</p>}
        </div>
      )}
      {videos.length > 0 && (
        <div onPointerDown={touch} onKeyDown={touch}>
          <EqEditor
            value={eqKey === MIXED ? null : (JSON.parse(eqKey || 'null') as Eq | null)}
            mixed={eqKey === MIXED}
            target={videos.length === 1 ? 'this clip' : `${videos.length.toLocaleString()} video clips`}
            onChange={(eq, c) => applyToRefs(videoRefs(), { eq }, 'Clip EQ', c ? key(c) : undefined)}
          />
        </div>
      )}
      {videos.length > 0 && <LoudnessGateFields scope={scope} videos={videos} />}

      <fieldset className="crop-fields">
        <legend>
          Crop {cropKey === MIXED && <span className="muted">(mixed; moving a slider sets all of them)</span>}
        </legend>
        {(
          [
            ['x', 'Left', 0, 95],
            ['y', 'Top', 0, 95],
            ['w', 'Width', 5, 100],
            ['h', 'Height', 5, 100]
          ] as const
        ).map(([k, label, min, max]) => (
          <label key={k} className="field slider">
            <span>{label}</span>
            <input
              type="range"
              min={min}
              max={max}
              value={pct(crop[k])}
              title={
                k === 'x'
                  ? 'Left edge of the part of the picture kept, 0–95 % from the left'
                  : k === 'y'
                    ? 'Top edge of the part of the picture kept, 0–95 % from the top'
                    : k === 'w'
                      ? 'Width of the part of the picture kept, 5–100 %'
                      : 'Height of the part of the picture kept, 5–100 %'
              }
              onPointerDown={touch}
              onKeyDown={touch}
              onChange={(e) => setCrop({ [k]: Number(e.target.value) / 100 })}
            />
            <span className="value">{pct(crop[k])}%</span>
          </label>
        ))}
        <button
          disabled={cropKey === JSON.stringify(FULL)}
          title={cropKey === JSON.stringify(FULL) ? 'These clips are not cropped' : 'Show the whole picture again for these clips'}
          onClick={() => applyFields(scope, { crop: null }, 'Reset crop')}
        >
          Reset crop
        </button>
      </fieldset>
      </InspectorGroup>

      <InspectorGroup title="Pan and zoom" hint="Ken Burns: a slow move across a photo" openFor={NONE_OPEN}>
        <KenBurnsFields refs={scopeRefs(scope)} />
      </InspectorGroup>

      <InspectorGroup title="Alternates" hint="Other shots or takes stacked on this clip; Alt+] / Alt+[ cycle them" openFor={NONE_OPEN}>
        <AlternatesFields clips={clips} items={project.media} />
      </InspectorGroup>

      {clips.some((c) => !c.sourceId && c.generator) && (
        <InspectorGroup title="Generator" hint="Built-in picture / tone with no media file" openFor={FILTER_OPEN}>
          <GeneratorFields clips={clips} />
        </InspectorGroup>
      )}

      <InspectorGroup title="Disable" hint="Keep the clip on the timeline but hide it from preview and export (V)" openFor={NONE_OPEN}>
        <DisableFields scope={scope} clips={clips} />
      </InspectorGroup>

      {videos.length > 0 && (
        <InspectorGroup title={t('ce.jl.title')} hint={t('ce.jl.hint')} openFor={NONE_OPEN}>
          <JLFields scope={scope} />
        </InspectorGroup>
      )}

      {videos.length > 0 && (
        <InspectorGroup title="Speed" hint="Slow motion, fast forward, reverse and freeze frame" openFor={NONE_OPEN}>
          <SpeedFields scope={scope} videos={videos} playhead={kfNow} />
        </InspectorGroup>
      )}
    </div>
  )
}

/** One seconds field: a typed draft is applied on Enter or blur; Esc reverts it. */
function JLField({ label, value, hint, onCommit }: { label: string; value: string; hint: string; onCommit: (text: string) => void }): React.JSX.Element {
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])
  const commit = (): void => {
    if (draft !== value) onCommit(draft)
  }
  return (
    <TextField
      label={label}
      value={draft}
      hint={hint}
      inputMode="decimal"
      placeholder={value === '' ? 'mixed' : '0'}
      onChange={setDraft}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit()
        else if (e.key === 'Escape') setDraft(value)
      }}
    />
  )
}

/** Exact J / L values (seconds) for the scope's clips; the same `jl.set` / `jl.clear` ops as Shift+J / Shift+L. */
function JLFields({ scope }: { scope: Scope }): React.JSX.Element {
  const [note, setNote] = useState<string | null>(null)
  const refs = scopeRefs(scope)
  const states = refs.map((r) => jlStateOf(r)).filter((s): s is NonNullable<ReturnType<typeof jlStateOf>> => !!s && !s.why)
  if (!states.length) return <p className="muted small">{(refs[0] && jlStateOf(refs[0])?.why) || 'Select a video clip with sound.'}</p>
  const val = (k: 'audioIn' | 'audioOut'): string => {
    const first = states[0][k]
    return states.every((s) => s[k] === first) ? String(first) : ''
  }
  const room = (k: 'maxIn' | 'maxOut'): number => Math.min(...states.map((s) => s[k]))
  const limit = (k: 'maxIn' | 'maxOut'): string => (Number.isFinite(room(k)) ? `Up to ${room(k).toFixed(2)} s available.` : '')
  const commit = (key: 'audioIn' | 'audioOut') => (text: string): void => {
    const v = Number(text)
    if (text.trim() !== '' && Number.isFinite(v)) setNote(setJL(refs, { [key]: Math.max(0, v) }))
  }
  return (
    <div>
      <JLField label="Early (J)" value={val('audioIn')} hint={`Seconds the sound starts before the picture. ${limit('maxIn')}`} onCommit={commit('audioIn')} />
      <JLField label="Plays on (L)" value={val('audioOut')} hint={`Seconds the sound plays after the picture ends. ${limit('maxOut')}`} onCommit={commit('audioOut')} />
      <div className="row">
        <Button kind="ghost" className="small" disabled={states.every((s) => !s.audioIn && !s.audioOut)} onClick={() => setNote(clearJL(refs))}>
          Line up with picture
        </Button>
      </div>
      {note && <p className="muted small">{note}</p>}
    </div>
  )
}

/** Parameters for a selected generator clip (CE-generators). */
function GeneratorFields({ clips }: { clips: ClipInstance[] }): React.JSX.Element {
  const [note, setNote] = useState<string | null>(null)
  const gens = clips.map((c) => c.generator).filter(Boolean)
  const kind = common(gens, (g) => (g && 'kind' in g ? String(g.kind) : ''))
  const solid = gens.find((g) => g?.kind === 'solid')
  const bars = gens.find((g) => g?.kind === 'bars')
  const grad = gens.find((g) => g?.kind === 'gradient')
  const cd = gens.find((g) => g?.kind === 'countdown')
  const credits = gens.find((g) => g?.kind === 'credits')
  const patch = (next: ClipGenerator): void => {
    setNote(setSelectedGenerators(next))
  }
  return (
    <div className="inspector-fieldset">
      <p className="muted small">{kind === MIXED ? 'Mixed generators' : kind || 'Generator'}</p>
      {credits?.kind === 'credits' && (
        <p className="muted small">Edit rows, timing and columns in the Credits group above.</p>
      )}
      {solid?.kind === 'solid' && (
        <label className="field">
          <span>Colour</span>
          <input type="color" value={solid.color} onChange={(e) => patch({ kind: 'solid', color: e.target.value })} />
        </label>
      )}
      {bars?.kind === 'bars' && (
        <>
          <Select
            label="Standard"
            value={bars.standard}
            options={[
              { value: 'smpte', label: 'SMPTE' },
              { value: 'ebu', label: 'EBU (PAL 75%)' }
            ]}
            onChange={(v) => patch({ ...bars, standard: v as 'smpte' | 'ebu' })}
          />
          <label className="field check">
            <input type="checkbox" checked={bars.tone !== false} onChange={(e) => patch({ ...bars, tone: e.target.checked })} />
            <span>1 kHz tone (−18 dBFS)</span>
          </label>
          <label className="field check">
            <input type="checkbox" checked={bars.label !== false} onChange={(e) => patch({ ...bars, label: e.target.checked })} />
            <span>Label on picture</span>
          </label>
        </>
      )}
      {grad?.kind === 'gradient' && (
        <>
          <label className="field">
            <span>From</span>
            <input type="color" value={grad.from} onChange={(e) => patch({ ...grad, from: e.target.value })} />
          </label>
          <label className="field">
            <span>To</span>
            <input type="color" value={grad.to} onChange={(e) => patch({ ...grad, to: e.target.value })} />
          </label>
          <TextField
            label="Angle °"
            value={String(grad.angle ?? 90)}
            onChange={(t) => {
              const n = Number(t)
              if (Number.isFinite(n)) patch({ ...grad, angle: ((n % 360) + 360) % 360 })
            }}
          />
        </>
      )}
      {cd?.kind === 'countdown' && (
        <>
          <TextField
            label="From"
            value={String(cd.from)}
            onChange={(t) => {
              const n = Math.round(Number(t))
              if (Number.isFinite(n)) patch({ ...cd, from: Math.max(1, Math.min(30, n)) })
            }}
          />
          <label className="field check">
            <input type="checkbox" checked={cd.beep !== false} onChange={(e) => patch({ ...cd, beep: e.target.checked })} />
            <span>Beep each second</span>
          </label>
          <label className="field check">
            <input type="checkbox" checked={cd.twoPop !== false} onChange={(e) => patch({ ...cd, twoPop: e.target.checked })} />
            <span>2-pop at 2</span>
          </label>
        </>
      )}
      {note && <p className="muted small">{note}</p>}
    </div>
  )
}

/** Per-clip loudness normalize + noise gate (CE-clip-normalize); offline preview/export only. */
function LoudnessGateFields({ scope, videos }: { scope: Scope; videos: ClipInstance[] }): React.JSX.Element {
  const [target, setTarget] = useState<number>(CLIP_LOUDNESS_TARGETS[0]!.lufs)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const measured = common(videos, (c) => (c.loudness ? String(c.loudness.measured) : ''))
  const gateOn = common(videos, (c) => String(!!c.gate))
  const gate = videos.length === 1 && videos[0]!.gate ? videos[0]!.gate : DEFAULT_CLIP_GATE

  const normalize = async (): Promise<void> => {
    if (busy) return
    setBusy(true)
    setNote(null)
    try {
      setNote(await normalizeSelectedLoudness(target, scope))
    } finally {
      setBusy(false)
    }
  }

  const setGate = (next: ClipGate | null): void => {
    setNote(setSelectedClipGate(next, scope))
  }

  const patchGate = (patch: Partial<ClipGate>): void => {
    setGate({ ...gate, ...patch })
  }

  return (
    <div className="inspector-fieldset" data-testid="clip-loudness-gate">
      <div className="row">
        <label className="field">
          <span>Normalize to</span>
          <select
            data-testid="clip-normalize-target"
            value={target}
            onChange={(e) => setTarget(Number(e.target.value))}
            title="Integrated LUFS target for this clip's own sound (gain only; the file is not rewritten)"
          >
            {CLIP_LOUDNESS_TARGETS.map((t) => (
              <option key={t.lufs} value={t.lufs}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <Button
          data-testid="clip-normalize"
          disabled={busy}
          onClick={() => void normalize()}
          title="Measure this clip's trimmed source with ebur128, then write a gain so it hits the target. Trim clears the measurement."
        >
          {busy ? 'Measuring…' : 'Normalize loudness'}
        </Button>
      </div>
      {measured && measured !== MIXED && (
        <p className="muted small" data-testid="clip-loudness-readout">
          Last measured {Number(measured).toFixed(1)} LUFS
        </p>
      )}
      {measured === MIXED && <p className="muted small">Measured loudness differs across the selection.</p>}
      <label className="field check" title="One-click noise gate on this clip's own sound (offline preview and export). Threshold, attack, release and hold.">
        <input
          data-testid="clip-gate"
          type="checkbox"
          checked={gateOn === 'true'}
          ref={(el) => {
            if (el) el.indeterminate = gateOn === MIXED
          }}
          onChange={(e) => setGate(e.target.checked ? DEFAULT_CLIP_GATE : null)}
        />
        <span>Noise gate</span>
      </label>
      {gateOn === 'true' && (
        <>
          <label className="field slider">
            <span>Threshold</span>
            <input
              type="range"
              min={-80}
              max={0}
              step={1}
              value={gate.thresholdDb}
              onChange={(e) => patchGate({ thresholdDb: Number(e.target.value) })}
            />
            <span className="value">{gate.thresholdDb} dB</span>
          </label>
          <label className="field slider">
            <span>Attack</span>
            <input type="range" min={1} max={200} step={1} value={gate.attackMs} onChange={(e) => patchGate({ attackMs: Number(e.target.value) })} />
            <span className="value">{gate.attackMs} ms</span>
          </label>
          <label className="field slider">
            <span>Release</span>
            <input type="range" min={10} max={1000} step={10} value={gate.releaseMs} onChange={(e) => patchGate({ releaseMs: Number(e.target.value) })} />
            <span className="value">{gate.releaseMs} ms</span>
          </label>
        </>
      )}
      {note && <p className="muted small">{note}</p>}
    </div>
  )
}

/** Disable / enable clips in the scope (same as timeline V / clip.disable). */
function DisableFields({ scope, clips }: { scope: Scope; clips: ClipInstance[] }): React.JSX.Element {
  const [note, setNote] = useState<string | null>(null)
  const off = common(clips, (c) => String(!!c.disabled))
  const setDisabled = (disabled: boolean): void => {
    const refs = scopeRefs(scope)
    if (!refs.length) {
      setNote('Select a clip first.')
      return
    }
    const r = applyProjectOps(
      {
        v: OPS_VERSION,
        label: disabled ? `Disable ${refs.length === 1 ? 'clip' : `${refs.length} clips`}` : `Enable ${refs.length === 1 ? 'clip' : `${refs.length} clips`}`,
        ops: [{ id: 'o1', op: 'clip.disable', args: { refs, disabled } }]
      },
      'user'
    )
    setNote(r.ok ? null : r.error || 'Could not change disable.')
  }
  return (
    <div>
      <label className="field check" title="The clip stays in place (no ripple) but is not shown, heard or exported. Press V on the timeline for the same action.">
        <input
          type="checkbox"
          checked={off === 'true'}
          ref={(el) => {
            if (el) el.indeterminate = off === MIXED
          }}
          onChange={(e) => setDisabled(e.target.checked)}
        />
        <span>Disable clip (not shown or exported)</span>
      </label>
      {note && <p className="muted small">{note}</p>}
    </div>
  )
}

/** Alternates (SE-3): stack another media item on the selected clips, cycle between them, pick the final one. */
function AlternatesFields({ clips, items }: { clips: ClipInstance[]; items: MediaItem[] }): React.JSX.Element {
  const [pick, setPick] = useState('')
  const [note, setNote] = useState<string | null>(null)
  const stacked = Math.max(0, ...clips.map((c) => alternateCount(c)))
  return (
    <div className="inspector-fieldset">
      <Select
        label="Media to add"
        value={pick}
        options={[{ value: '', label: 'Choose media…' }, ...items.map((m) => ({ value: m.id, label: displayTitle(m) }))]}
        onChange={setPick}
      />
      <div className="row">
        <Button disabled={!pick} onClick={() => setNote(addAlternateToSelected(pick) ? null : 'Could not add that (limit reached).')} title="Stacks the chosen media behind the clip; the clip keeps showing its current choice">
          Add alternate
        </Button>
        <Button kind="ghost" disabled={!stacked} onClick={() => cycleSelectedAlternates(-1)} title="Previous alternate" shortcut="Alt+[">
          ◀
        </Button>
        <span className="value">{stacked ? `${stacked} choices` : 'No alternates'}</span>
        <Button kind="ghost" disabled={!stacked} onClick={() => cycleSelectedAlternates(1)} title="Next alternate" shortcut="Alt+]">
          ▶
        </Button>
        <Button disabled={!stacked} onClick={() => pickFinalSelected()} title="Keep the shown choice and drop the others (undo brings them back)">
          Pick final
        </Button>
      </div>
      {note && <p className="muted small">{note}</p>}
    </div>
  )
}

/** Speed (0.25×–4×), reverse, sound, freeze frame and high-fps conform for the video clips of the chosen scope (K4 / CE-slowmo-conform). */
function SpeedFields({ scope, videos, playhead }: { scope: Scope; videos: ClipInstance[]; playhead: number }): React.JSX.Element {
  const [ripple, setRipple] = useState(true)
  const [custom, setCustom] = useState('')
  const [freezeFor, setFreezeFor] = useState(2)
  const [note, setNote] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [offerConform, setOfferConform] = useState(false)
  const { project } = useProjectState()
  const mediaById = useMemo(() => new Map(project.media.map((m) => [m.id, m])), [project.media])
  const speed = common(videos, (c) => String(clipSpeed(c)))
  const rev = common(videos, (c) => String(!!c.reverse))
  const muted = common(videos, (c) => String(!!c.muteAudio))
  const conformed = common(videos, (c) => String(!!c.conform))
  const frozen = videos.every((c) => c.freeze)
  const run = (change: SpeedChange, label: string): void => {
    const r = applySpeed(scope, change, ripple, label)
    setNote(r.skipped ? `${r.skipped} clip${r.skipped === 1 ? '' : 's'} skipped (a freeze frame, a photo, or a reversed clip that would use more than ${MAX_REVERSE_SOURCE} s of video).` : null)
  }
  const conformToProject = async (): Promise<void> => {
    if (busy || frozen) return
    setBusy(true)
    try {
      const refs = scopeRefs(scope)
      const entries: { ref: ClipRef; change: SpeedChange }[] = []
      let lastErr: string | null = null
      for (const r of refs) {
        const l = locate(project.arrangement, r)
        if (!l || l.clip.freeze) continue
        const item = l.clip.sourceId ? mediaById.get(l.clip.sourceId) : undefined
        if (!item || item.kind !== 'video') {
          lastErr = 'Conform applies to videos.'
          continue
        }
        const probe = await probeSourceRate(item.path)
        const source = { fps: probe?.fps ?? null, vfr: probe?.vfr, kind: item.kind }
        const why = conformRefusal(project.render.fps, source)
        if (why || source.fps == null) {
          lastErr = why ?? 'Source frame rate is unknown; probe the file first.'
          continue
        }
        entries.push({ ref: r, change: conformChange(project.render.fps, source.fps) })
      }
      if (!entries.length) {
        setNote(lastErr)
        return
      }
      const r = applySpeedPerRef(entries, ripple, 'Conform to project rate')
      setNote(
        r.changed
          ? `Conformed ${r.changed} clip${r.changed === 1 ? '' : 's'} to the project rate.`
          : lastErr ?? 'Could not conform these clips.'
      )
    } finally {
      setBusy(false)
    }
  }
  const undoConform = (): void => {
    if (frozen || busy || conformed !== 'true') return
    run(realtimeChange(), 'Undo conform (1x)')
  }
  // Probe so Conform sits at the top of Speed when the source is faster than the project (CE-slowmo-conform review).
  useEffect(() => {
    let cancelled = false
    void (async () => {
      let offer = false
      for (const c of videos) {
        const item = c.sourceId ? mediaById.get(c.sourceId) : undefined
        if (!item || item.kind !== 'video') continue
        const probe = await probeSourceRate(item.path)
        if (probe?.fps != null && !probe.vfr && probe.fps > project.render.fps + 1e-6) {
          offer = true
          break
        }
      }
      if (!cancelled) setOfferConform(offer)
    })()
    return () => {
      cancelled = true
    }
  }, [videos, mediaById, project.render.fps])
  const conformRef = useRef(conformToProject)
  conformRef.current = conformToProject
  const undoRef = useRef(undoConform)
  undoRef.current = undoConform
  useEffect(
    () =>
      registerCommands({
        'clip.conformToProjectRate': { run: () => void conformRef.current() },
        'clip.undoConform': { run: () => undoRef.current() }
      }),
    []
  )
  const conformFirst = conformed === 'true' || offerConform
  const conformRow = (
    <div className="row" role="group" aria-label="Frame-rate conform" style={{ flexWrap: 'wrap' }}>
      <button
        type="button"
        data-testid="clip-conform-rate"
        disabled={frozen || busy}
        className={conformed === 'true' ? 'primary' : ''}
        onClick={() => void conformToProject()}
        title="Play every source frame in a lower-fps project (high-fps slow motion). Speeds below 0.25× are allowed only here."
      >
        Conform to project rate
      </button>
      <button
        type="button"
        data-testid="clip-undo-conform"
        disabled={frozen || busy || conformed !== 'true'}
        onClick={() => undoConform()}
        title="Clear conform and play at 1×"
      >
        Undo conform (1x)
      </button>
    </div>
  )
  const presetRow = (
    <div className="row" role="group" aria-label="Speed presets" style={{ flexWrap: 'wrap' }}>
      {SPEED_PRESETS.map((p) => (
        <button key={p} className={speed === String(p) ? 'primary' : ''} disabled={frozen} onClick={() => run({ speed: p, conform: false }, 'Clip speed')} title={p === 1 ? 'Normal speed' : `Play at ${p}× speed`}>
          {p}×
        </button>
      ))}
    </div>
  )
  const customField = (
    <label className="field">
      <span>Custom speed</span>
      <input
        type="number"
        min={SPEED_MIN}
        max={SPEED_MAX}
        step={0.05}
        value={custom || (speed === MIXED ? '' : speed)}
        placeholder="0.25 to 4"
        disabled={frozen}
        onChange={(e) => setCustom(e.target.value)}
        onBlur={() => {
          const v = Number(custom)
          if (custom && Number.isFinite(v)) run({ speed: clampSpeed(v), conform: false }, 'Clip speed')
          setCustom('')
        }}
        title="Any speed from 0.25× (slow motion) to 4× (fast)"
      />
      <span className="value">×</span>
    </label>
  )
  return (
    <div>
      {conformFirst ? (
        <>
          {conformRow}
          {presetRow}
          {customField}
        </>
      ) : (
        <>
          {presetRow}
          {customField}
          {conformRow}
        </>
      )}
      <label className="field check" title="On: the clip gets shorter or longer to match its new speed and the clips after it move. Off: the clip keeps its length and uses more or less of the video.">
        <input type="checkbox" checked={ripple} onChange={(e) => setRipple(e.target.checked)} />
        <span>Change the clip's length with the speed</span>
      </label>
      <label className="field check" title={`Plays the used part of the video backwards (up to ${MAX_REVERSE_SOURCE} s). Reversed clips are silent.`}>
        <input type="checkbox" checked={rev === 'true'} disabled={frozen} onChange={(e) => run({ reverse: e.target.checked }, 'Reverse')} />
        <span>Reverse</span>
      </label>
      <label className="field check" title="Leaves this clip's own sound out of the montage">
        <input type="checkbox" checked={muted === 'true'} onChange={(e) => run({ muteAudio: e.target.checked }, 'Clip sound')} />
        <span>Mute this clip's sound</span>
      </label>
      <p className="muted small">Sound follows the speed with its pitch kept (it is the sound's tempo that changes). Reversed clips and freeze frames are silent.</p>
      <div className="row">
        <label className="field">
          <span>Freeze for</span>
          <input type="number" min={0.1} max={600} step={0.5} value={freezeFor} onChange={(e) => setFreezeFor(Math.max(0.1, Number(e.target.value) || 2))} />
          <span className="value">s</span>
        </label>
        <button
          onClick={() => setNote(freezeAt(playhead, freezeFor) ? null : 'Put the playhead on a video clip first.')}
          title="Splits the clip at the playhead and inserts a still of that frame for the time given"
        >
          Freeze frame at playhead
        </button>
      </div>
      {note && <p className="muted small">{note}</p>}
    </div>
  )
}

/** Ken Burns for the clips of the chosen scope: automatic (stable random per clip) or a fixed move; written as crop keyframes. */
function KenBurnsFields({ refs }: { refs: ClipRef[] }): React.JSX.Element {
  const [mode, setMode] = useState<KbMode>('auto')
  const [amount, setAmount] = useState(15)
  const [seed, setSeed] = useState(1)
  const [video, setVideo] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const run = (m: KbMode | null, s = seed): void => {
    const r = kenBurnsRun(refs, m, amount / 100, s, video)
    setNote(r.error ?? (m === null ? `Removed from ${r.count} clip${r.count === 1 ? '' : 's'}.` : `Pan and zoom on ${r.count} clip${r.count === 1 ? '' : 's'}.`))
  }
  return (
    <fieldset className="inspector-fieldset" aria-label="Pan and zoom">
      <label>
        Move{' '}
        <select value={mode} onChange={(e) => setMode(e.target.value as KbMode)} title="Auto picks zoom in, zoom out or pan for each photo (the same pick every time)">
          <option value="auto">Auto (random per photo)</option>
          <option value="in">Zoom in</option>
          <option value="out">Zoom out</option>
          <option value="pan">Pan</option>
        </select>
      </label>
      <label>
        Amount{' '}
        <input type="range" min={0} max={30} value={amount} onChange={(e) => setAmount(Number(e.target.value))} title="How much of the picture the zoom cuts away (0 to 30 percent)" />
        <span className="value">{amount}%</span>
      </label>
      <label title="Videos and GIFs get the same move">
        <input type="checkbox" checked={video} onChange={(e) => setVideo(e.target.checked)} /> Videos too
      </label>
      <button title="Add the move to the photos of the chosen scope. It plays the same in the Preview and the export; the keyframe lane shows and edits it." onClick={() => run(mode)}>
        Apply
      </button>
      {mode === 'auto' && (
        <button
          title="Pick different random moves"
          onClick={() => {
            const next = seed + 1
            setSeed(next)
            run(mode, next)
          }}
        >
          Randomise again
        </button>
      )}
      <button title="Remove the move from these clips" onClick={() => run(null)}>
        Remove
      </button>
      {note && <p className="hint" role="status">{note}</p>}
    </fieldset>
  )
}
