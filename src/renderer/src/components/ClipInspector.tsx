import { useMemo, useRef, useState } from 'react'
import { locate } from '../../../shared/montage/edit'
import { layersOverClip, type LayerOverClip } from '../../../shared/montage/layers'
import type { ClipInstance, OverlayLook, OverlayPresetKind, Rect } from '../../../shared/montage/model'
import { OVERLAY_PRESETS, PRESET_KINDS } from '../../../shared/montage/overlayPresets'
import { effectiveArrangement, scopeFilter, scopeTransition, usesPicks, type ReshuffleScope } from '../../../shared/montage/effects'
import { FILTER_LABELS, type FilterName, type Flip, type Transition } from '../../../shared/types'
import { TransitionPicker } from './SoundAndTransitions'
import { applyFields, SCOPE_LABELS, scopeRefs, setPhotoDurations, type Scope } from '../store/clipEdits'
import { reshuffleEffects, useProjectState } from '../store/project'
import { getSelection, useSelection } from '../store/selection'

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

const lookOf = (kind: OverlayPresetKind): OverlayLook => {
  const blend = OVERLAY_PRESETS[kind].blend
  return { preset: { kind }, ...(blend !== 'normal' ? { blend } : {}) }
}
const FULL: Rect = { x: 0, y: 0, w: 1, h: 1 }
const MIXED = '__mixed'

/** One value when every clip agrees, otherwise `MIXED`. */
function common<T>(list: T[], key: (v: T) => string): string {
  if (!list.length) return ''
  const first = key(list[0])
  return list.every((v) => key(v) === first) ? first : MIXED
}

/** Bulk changes to timeline clips: the selection, its panel or scene, or the whole montage. */
export function ClipInspector(): React.JSX.Element {
  const { project } = useProjectState()
  const selection = useSelection()
  const [scope, setScope] = useState<Scope>('selected')
  const interaction = useRef(0)
  const touch = (): void => {
    interaction.current++
  }
  const key = (name: string): string => `clip:${name}:${interaction.current}`

  const media = useMemo(() => new Map(project.media.map((m) => [m.id, m])), [project.media])
  // scopeRefs reads the selection store, so the selection is a dependency too.
  const clips = useMemo(
    () =>
      scopeRefs(scope, project)
        .map((r) => locate(project.arrangement, r)?.clip)
        .filter((c): c is ClipInstance => !!c),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scope, project, selection]
  )
  const photos = clips.filter((c) => c.sourceId && media.get(c.sourceId)?.kind === 'image')

  if (!selection.keys.size && scope !== 'all')
    return (
      <p className="muted small">
        Select clips in the timeline to change their length, filter, flip or crop. Ctrl+click adds clips, Shift+click selects a range, and “Select matching” finds similar
        clips anywhere in the montage.
      </p>
    )

  const filter = common(clips, (c) => scopeFilter(c.effects?.filter) ?? (c.effects?.filter ? 'custom' : 'inherit'))
  const flip = common(clips, (c) => c.flip ?? 'none')
  const cropKey = common(clips, (c) => JSON.stringify(c.crop ?? FULL))
  const crop: Rect = cropKey && cropKey !== MIXED ? (JSON.parse(cropKey) as Rect) : (clips.find((c) => c.crop)?.crop ?? FULL)
  const photoLen = common(photos, (c) => c.duration.toFixed(2))
  const transition = common(clips, (c) => JSON.stringify(scopeTransition(c.effects?.transition)))
  const videos = clips.filter((c) => c.sourceId && media.get(c.sourceId)?.kind === 'video')
  const gain = common(videos, (c) => String(c.gain ?? 0))
  const overlay = common(clips, (c) => {
    const s = c.effects?.overlay
    if (!s || s.mode === 'inherit') return 'inherit'
    if (s.mode === 'off' || !s.value) return 'none'
    const looks = s.value.options[0] ?? []
    return s.value.options.length === 1 && looks.length === 1 && !s.value.append && (s.value.every ?? 1) <= 1 && (s.value.chance ?? 1) >= 1 && !looks[0].opacity
      ? looks[0].preset.kind
      : 'custom'
  })
  const mask = common(clips, (c) => String(!!c.overlayMask))
  const effective = clips.length === 1 ? layersOverClip(project, effectiveArrangement(project), clips[0].id) : null

  const setCrop = (patch: Partial<Rect>): void => {
    applyFields(scope, { crop: { ...crop, ...patch } }, 'Crop', key('crop'))
  }
  const pct = (v: number): number => Math.round(v * 100)

  return (
    <div className="clip-inspector">
      <label className="field">
        <span>Apply to</span>
        <select value={scope} onChange={(e) => setScope(e.target.value as Scope)}>
          {(Object.keys(SCOPE_LABELS) as Scope[]).map((s) => (
            <option key={s} value={s} disabled={s !== 'all' && !selection.keys.size}>
              {SCOPE_LABELS[s]}
            </option>
          ))}
        </select>
      </label>
      <p className="muted small">
        {clips.length.toLocaleString()} clip{clips.length === 1 ? '' : 's'}
        {photos.length ? ` (${photos.length.toLocaleString()} photo${photos.length === 1 ? '' : 's'})` : ''}. Changes are one undo step each.
      </p>

      <label className="field">
        <span>Photo length (s)</span>
        <input
          type="number"
          min={0.1}
          step={0.1}
          disabled={!photos.length}
          placeholder={photoLen === MIXED ? 'Mixed' : ''}
          key={`${photoLen}:${scope}`}
          defaultValue={photoLen && photoLen !== MIXED ? Number(photoLen) : undefined}
          title={photos.length ? 'Videos and GIFs are trimmed on the timeline instead' : 'No photos in these clips'}
          onFocus={touch}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          onBlur={(e) => {
            const v = Number(e.target.value)
            if (e.target.value !== '' && v > 0 && v.toFixed(2) !== photoLen) setPhotoDurations(scope, v, key('photo'))
          }}
        />
      </label>

      <label className="field">
        <span>Filter</span>
        <select value={filter} onChange={(e) => applyFields(scope, { filter: e.target.value as FilterName | 'inherit' }, 'Filter')}>
          {filter === MIXED && (
            <option value={MIXED} disabled>
              Mixed
            </option>
          )}
          {filter === 'custom' && (
            <option value="custom" disabled>
              Custom
            </option>
          )}
          <option value="inherit">Inherit (panel, scene or project)</option>
          {(Object.keys(FILTER_LABELS) as FilterName[]).map((f) => (
            <option key={f} value={f}>
              {FILTER_LABELS[f]}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        <span>Flip</span>
        <select value={flip} onChange={(e) => applyFields(scope, { flip: e.target.value as Flip }, 'Flip')}>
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
      </label>

      <button
        disabled={!usesPicks(project)}
        title="New random and cycling filter and transition choices for these clips. Clips with their own fixed setting keep it. Undo brings the old choices back."
        onClick={() => reshuffleEffects(reshuffleScope(scope, clips), `Reshuffle effects (${SCOPE_LABELS[scope].toLowerCase()})`)}
      >
        Reshuffle effects
      </button>

      <TransitionPicker
        label="Transition in"
        allowDefault="inherited"
        mixed={transition === MIXED}
        value={transition && transition !== MIXED ? (JSON.parse(transition) as Transition | null) : null}
        onChange={(t, coalesce) => applyFields(scope, { transition: t }, 'Transition', coalesce ? key('transition') : undefined)}
      />
      <fieldset className="overlay-fields">
        <legend>Overlays</legend>
        <label className="field">
          <span>Inside the panel</span>
          <select
            value={overlay}
            onChange={(e) => {
              const v = e.target.value
              applyFields(scope, { overlay: v === 'inherit' ? null : v === 'none' ? [] : [lookOf(v as OverlayPresetKind)] }, 'Clip overlay')
            }}
          >
            {overlay === MIXED && (
              <option value={MIXED} disabled>
                Mixed
              </option>
            )}
            {overlay === 'custom' && (
              <option value="custom" disabled>
                Custom
              </option>
            )}
            <option value="inherit">Inherit (panel, scene or project)</option>
            <option value="none">None</option>
            {PRESET_KINDS.map((k) => (
              <option key={k} value={k} title={OVERLAY_PRESETS[k].help}>
                {OVERLAY_PRESETS[k].label}
              </option>
            ))}
          </select>
        </label>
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
            type="range"
            min={-40}
            max={12}
            step={0.5}
            value={gain === MIXED ? 0 : Number(gain)}
            onPointerDown={touch}
            onKeyDown={touch}
            onChange={(e) => applyFields(scope, { gain: Number(e.target.value) }, 'Clip volume', key('gain'))}
            onDoubleClick={() => applyFields(scope, { gain: 0 }, 'Clip volume')}
            title="The video's own sound, before its panel's level. Double-click for 0 dB."
          />
          <span className="value">{gain === MIXED ? 'Mixed' : `${Number(gain) > 0 ? '+' : ''}${Number(gain).toFixed(1)} dB`}</span>
        </label>
      )}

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
              onPointerDown={touch}
              onKeyDown={touch}
              onChange={(e) => setCrop({ [k]: Number(e.target.value) / 100 })}
            />
            <span className="value">{pct(crop[k])}%</span>
          </label>
        ))}
        <button disabled={cropKey === JSON.stringify(FULL)} onClick={() => applyFields(scope, { crop: null }, 'Reset crop')}>
          Reset crop
        </button>
      </fieldset>
    </div>
  )
}
