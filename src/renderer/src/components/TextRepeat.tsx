import { useEffect, useState } from 'react'
import { focusTextItem, useTextItem } from '../store/texts'
import type { OccurrenceOverride, TextSchedule, TextScript } from '../../../shared/montage/model'
import { advancedSchedule, orphanOverrides, originalScenes, overrideOccurrence, scheduleOccurrences } from '../../../shared/montage/text'
import { formatTime } from '../../../shared/timeline'
import type { Project } from '../../../shared/types'

type Mode = TextSchedule['mode']

const MODES: { value: Mode | 'off'; label: string; tip: string }[] = [
  { value: 'off', label: 'Off (shows once, by Timing)', tip: 'No repeat rule: the text shows from its start for its run' },
  { value: 'once', label: 'Once', tip: 'One appearance at a chosen time or scene' },
  { value: 'scenes', label: 'Every N scenes', tip: 'At the start of every N-th scene (title cards don’t count)' },
  { value: 'seconds', label: 'Every N seconds', tip: 'Every so many seconds' },
  { value: 'continuous', label: 'Continuously in a range', tip: 'The blocks play again and again through the range' },
  { value: 'whole', label: 'Stay up through a range', tip: 'Visible from the range’s start to its end' }
]

/** The rule a text gets when repeating is turned on: three seconds every five scenes. */
export const DEFAULT_SCHEDULE: TextSchedule = { mode: 'scenes', every: 5, duration: 3 }

const sec = (v: number): number => Math.round(v * 100) / 100
const LIST = 50

interface RepeatProps {
  project: Project
  text: TextScript
  locked: boolean
  tip: (text: string) => string
  set: (patch: Partial<TextScript>, label: string, coalesce?: string) => void
}

/**
 * Repeat rule of a text on the whole montage (spec §17): when it appears, and changes to single
 * appearances. Appearances are worked out from the rule; nothing is copied. `simple` (Quick Mode,
 * spec §23): only "every N scenes / seconds" and how long each appearance lasts.
 */
export function TextRepeat(props: RepeatProps & { simple?: boolean }): React.JSX.Element {
  return props.simple ? <SimpleRepeat {...props} /> : <FullRepeat {...props} />
}

/** Quick Mode's repeat: a rule with Advanced-only settings is shown, never changed or dropped. */
function SimpleRepeat({ project: p, text: t, locked, tip, set }: RepeatProps): React.JSX.Element {
  const sc = t.schedule
  const fps = p.render.fps
  const occ = sc ? scheduleOccurrences(t, p.arrangement, fps).filter((o) => !o.skipped).length : 0
  const count = `Appears ${occ.toLocaleString()} time${occ === 1 ? '' : 's'}; the montage’s length doesn’t change.`
  if (advancedSchedule(sc) || (t.target === 'panel' && t.scene === undefined))
    return <p className="hint">{count} Its detailed repeat settings are changed in Advanced Mode.</p>
  const rule = (patch: Partial<TextSchedule>, label: string, coalesce?: string): void => set({ schedule: { ...(sc ?? DEFAULT_SCHEDULE), ...patch } }, label, coalesce)
  const field = (label: string, value: number | undefined, unit: string, title: string, onChange: (v: number) => void, opts: { min: number; step: number; placeholder?: string }): React.JSX.Element => (
    <label className="field">
      <span>{label}</span>
      <span className="row">
        <input
          type="number"
          value={value !== undefined ? sec(value) : ''}
          min={opts.min}
          step={opts.step}
          placeholder={opts.placeholder}
          disabled={locked}
          title={tip(title)}
          onChange={(e) => {
            const v = Number(e.target.value)
            if (e.target.value !== '' && Number.isFinite(v)) onChange(v)
          }}
        />
        <span className="muted small">{unit}</span>
      </span>
    </label>
  )
  return (
    <>
      <label className="field">
        <span>Repeat</span>
        <select
          value={sc?.mode ?? 'off'}
          disabled={locked}
          title={tip('Show this text again and again: at every few scenes or every few seconds. More choices in Advanced Mode')}
          onChange={(e) => {
            const v = e.target.value as Mode | 'off'
            if (v === 'off') set({ schedule: undefined }, 'Stop repeating text')
            else rule({ mode: v, every: v === 'seconds' ? (sc?.mode === 'seconds' ? sc.every : 30) : sc?.mode === 'scenes' ? sc.every : 5 }, sc ? 'Repeat rule' : 'Repeat text')
          }}
        >
          <option value="off">Off (shows once)</option>
          <option value="scenes">Every N scenes</option>
          <option value="seconds">Every N seconds</option>
        </select>
      </label>
      {sc && (
        <div className="grid2">
          {sc.mode === 'scenes'
            ? field('Every', sc.every, 'scenes', 'Appear at the start of every so many scenes (1 or more); title cards don’t count', (v) => rule({ every: Math.max(1, Math.floor(v)) }, 'Repeat every N scenes', 'sched-every'), { min: 1, step: 1 })
            : field('Every', sc.every, 's', 'Seconds from one appearance to the next (more than 0)', (v) => v > 0 && rule({ every: v }, 'Repeat every N seconds', 'sched-every'), { min: 0.5, step: 0.5 })}
          {field('Lasts', sc.duration, 's', 'Seconds each appearance lasts', (v) => v > 0 && rule({ duration: v }, 'Appearance length', 'sched-duration'), { min: 0.5, step: 0.5, placeholder: 'one play' })}
        </div>
      )}
      {sc && <p className="hint">{count}</p>}
    </>
  )
}

function FullRepeat({
  project: p,
  text: t,
  locked,
  tip,
  set
}: RepeatProps): React.JSX.Element {
  const [open, setOpen] = useState<string | null>(null)
  const [shown, setShown] = useState(LIST)
  // An appearance picked in the timeline opens here (and one opened here is marked there).
  const item = useTextItem()
  const focusOcc = item?.text === t.id ? item.occ : undefined
  useEffect(() => {
    if (focusOcc === undefined) return
    setOpen(focusOcc)
    const i = scheduleOccurrences(t, p.arrangement, p.render.fps).findIndex((o) => o.id === focusOcc)
    if (i >= shown) setShown(i + LIST)
    requestAnimationFrame(() => document.querySelector('.occ-list li.focus')?.scrollIntoView({ block: 'nearest' }))
  }, [focusOcc])
  const sc = t.schedule
  const fps = p.render.fps
  const panelOnly = t.target === 'panel' && t.scene === undefined
  /** Merges into the rule; undefined values clear a field. */
  const rule = (patch: Partial<TextSchedule>, label: string, coalesce?: string): void => {
    const next = { ...(sc ?? DEFAULT_SCHEDULE), ...patch } as Record<string, unknown>
    for (const [k, v] of Object.entries(next)) if (v === undefined) delete next[k]
    set({ schedule: next as unknown as TextSchedule }, label, coalesce)
  }
  const occur = (id: string, patch: Partial<OccurrenceOverride> | null, label: string, coalesce?: string): void =>
    set({ schedule: overrideOccurrence(t, id, patch).schedule }, label, coalesce)

  const num = (label: string, value: number | undefined, onChange: (v: number | undefined) => void, opts: { min?: number; step?: number; unit?: string; placeholder?: string; title: string; integer?: boolean }): React.JSX.Element => (
    <label className="field">
      <span>{label}</span>
      <span className="row">
        <input
          type="number"
          value={value ?? ''}
          min={opts.min}
          step={opts.step ?? 0.1}
          placeholder={opts.placeholder}
          disabled={locked}
          title={tip(opts.title)}
          onChange={(e) => {
            if (e.target.value === '') return onChange(undefined)
            const v = Number(e.target.value)
            if (Number.isFinite(v)) onChange(opts.integer ? Math.floor(v) : v)
          }}
        />
        {opts.unit && <span className="muted small">{opts.unit}</span>}
      </span>
    </label>
  )

  const modeSelect = (
    <label className="field">
      <span>Repeat</span>
      <select
        value={sc?.mode ?? 'off'}
        disabled={locked}
        title={tip(panelOnly ? 'How often it appears. A panel text in every scene needs a rule; choose a scene under “Shows on” to turn it off.' : 'How often it appears; the montage’s length never changes')}
        onChange={(e) => {
          const v = e.target.value as Mode | 'off'
          if (v === 'off') set({ schedule: undefined }, 'Stop repeating text')
          else rule({ mode: v }, sc ? 'Repeat rule' : 'Repeat text')
        }}
      >
        {MODES.map((m) => (
          <option key={m.value} value={m.value} disabled={m.value === 'off' && panelOnly} title={m.tip}>
            {m.label}
          </option>
        ))}
      </select>
    </label>
  )
  if (!sc) return <>{modeSelect}</>

  const scenes = originalScenes(p.arrangement)
  const occ = scheduleOccurrences(t, p.arrangement, fps)
  const live = occ.filter((o) => !o.skipped)
  const orphans = orphanOverrides(t, p.arrangement, fps)
  const ranged = sc.mode !== 'once' || sc.atScene === undefined
  const repeating = sc.mode === 'scenes' || sc.mode === 'seconds'
  const sceneName = (id: string): string => {
    const i = scenes.findIndex((s) => s.id === id)
    return i < 0 ? 'a removed scene' : `scene ${i + 1}`
  }
  const occName = (id: string): string => (id === 'once' || id === 'range' ? 'This appearance' : /^n\d+$/.test(id) ? `Appearance ${id.slice(1)}` : `At ${sceneName(id)}`)

  return (
    <>
      {modeSelect}
      <div className="grid2">
        {sc.mode === 'scenes' &&
          num('Every', sc.every, (v) => rule({ every: v && v >= 1 ? v : 1 }, 'Repeat every N scenes', 'sched-every'), { min: 1, step: 1, unit: 'scenes', integer: true, title: 'Appear at the start of every so many scenes (1 or more); title cards don’t count' })}
        {sc.mode === 'seconds' &&
          num('Every', sc.every, (v) => rule({ every: v && v > 0 ? v : undefined }, 'Repeat every N seconds', 'sched-every'), { min: 0.1, step: 0.5, unit: 's', placeholder: 'set', title: 'Seconds between appearances (more than 0)' })}
        {sc.mode === 'seconds' && (
          <label className="field">
            <span>Measured</span>
            <select value={sc.measure ?? 'start'} disabled={locked} title={tip('Whether the interval runs from one start to the next, or is a gap after each appearance ends')} onChange={(e) => rule({ measure: e.target.value === 'gap' ? 'gap' : undefined }, 'Repeat interval')}>
              <option value="start">Start to start</option>
              <option value="gap">Gap after each</option>
            </select>
          </label>
        )}
        {sc.mode === 'once' && (
          <label className="field">
            <span>At</span>
            <select
              value={sc.atScene ?? ''}
              disabled={locked}
              title={tip('A time (set below), or the start of a scene')}
              onChange={(e) => rule({ atScene: e.target.value || undefined }, 'Text appears at')}
            >
              <option value="">A time</option>
              {sc.atScene !== undefined && !scenes.some((s) => s.id === sc.atScene) && <option value={sc.atScene}>A removed scene</option>}
              {scenes.map((s, i) => (
                <option key={s.id} value={s.id}>
                  Scene {i + 1} ({formatTime(s.start)})
                </option>
              ))}
            </select>
          </label>
        )}
        {(sc.mode === 'seconds' || (sc.mode === 'once' && sc.atScene === undefined)) &&
          num(sc.mode === 'once' ? 'At time' : 'First at', sc.offset !== undefined ? sec(sc.offset) : undefined, (v) => rule({ offset: v && v > 0 ? v : undefined }, 'First appearance', 'sched-offset'), { min: 0, step: 0.5, unit: 's', placeholder: '0', title: 'Seconds after the range starts' })}
        {sc.mode === 'scenes' &&
          num('Skip first', sc.offset, (v) => rule({ offset: v && v > 0 ? v : undefined }, 'First appearance', 'sched-offset'), { min: 0, step: 1, unit: 'scenes', placeholder: '0', integer: true, title: 'Scenes before the first appearance' })}
        {sc.mode !== 'continuous' &&
          sc.mode !== 'whole' &&
          num('Lasts', sc.duration !== undefined ? sec(sc.duration) : undefined, (v) => rule({ duration: v && v > 0 ? v : undefined }, 'Appearance length', 'sched-duration'), { min: 0.1, step: 0.5, unit: 's', placeholder: 'one play', title: 'Seconds each appearance lasts; the last block stays up to fill it. Empty: the blocks play once (or by Repeat)' })}
        {repeating &&
          num('At most', sc.count, (v) => rule({ count: v && v >= 1 ? v : undefined }, 'Appearance count', 'sched-count'), { min: 1, step: 1, unit: '×', placeholder: 'no limit', integer: true, title: 'Most appearances (empty: as many as fit)' })}
        {ranged &&
          num('From', sc.from !== undefined ? sec(sc.from) : undefined, (v) => rule({ from: v && v > 0 ? v : undefined }, 'Repeat range', 'sched-from'), { min: 0, step: 1, unit: 's', placeholder: 'start', title: 'Seconds into the montage where the range starts' })}
        {ranged &&
          num('To', sc.to !== undefined ? sec(sc.to) : undefined, (v) => rule({ to: v && v > 0 ? v : undefined }, 'Repeat range', 'sched-to'), { min: 0, step: 1, unit: 's', placeholder: 'end', title: 'Seconds into the montage where the range ends (empty: the end)' })}
      </div>
      {repeating && (
        <label className="check">
          <input
            type="checkbox"
            checked={sc.overlap === 'allow'}
            disabled={locked}
            title={tip('Off: an appearance ends when the next one starts. On: appearances may show at the same time')}
            onChange={(e) => rule({ overlap: e.target.checked ? 'allow' : undefined }, e.target.checked ? 'Allow overlapping appearances' : 'Trim overlapping appearances')}
          />{' '}
          Allow appearances to overlap
        </label>
      )}
      <p className="hint">
        {live.length ? `Appears ${live.length.toLocaleString()} time${live.length === 1 ? '' : 's'}${occ.length > live.length ? ` (${occ.length - live.length} skipped)` : ''}.` : 'No appearances with these settings.'}
        {sc.mode === 'scenes' ? ' Title cards aren’t counted as scenes.' : ''}
        {panelOnly ? ` Hidden in scenes without panel ${(t.panel ?? 0) + 1}.` : ''} The montage’s length doesn’t change.
      </p>
      {orphans.length > 0 && (
        <p className="warn-text small">
          {orphans.length === 1 ? 'A change to one appearance no longer matches' : `${orphans.length} changes to appearances no longer match`} (its scene was removed or the rule changed).{' '}
          <button className="small" disabled={locked} title={tip('Forget these changes')} onClick={() => set({ schedule: orphans.reduce((x, id) => overrideOccurrence(x, id, null), t).schedule }, 'Remove unmatched changes')}>
            Remove
          </button>
        </p>
      )}
      {occ.length > 1 && (
        <ol className="occ-list">
          {occ.slice(0, shown).map((o) => {
            const ov = o.override
            const changed = !!ov && Object.keys(ov).some((k) => k !== 'skip')
            return (
              <li key={o.id} className={`${o.skipped ? 'muted' : ''} ${o.id === focusOcc ? 'focus' : ''}`}>
                <div className="row">
                  <span className="layer-name">
                    {formatTime(o.f0 / fps)} · {occName(o.id)}
                    {changed ? ' · changed' : ''}
                  </span>
                  <label className="check small" title={tip('Leave this appearance out')}>
                    <input type="checkbox" checked={o.skipped} disabled={locked} onChange={(e) => occur(o.id, { skip: e.target.checked || undefined }, e.target.checked ? 'Skip appearance' : 'Show appearance')} /> Skip
                  </label>
                  <button className="small" disabled={locked} title={tip('Change only this appearance')} onClick={() => {
                      setOpen(open === o.id ? null : o.id)
                      focusTextItem(open === o.id ? null : { text: t.id, occ: o.id })
                    }}>
                    {open === o.id ? 'Done' : 'Edit'}
                  </button>
                  <button className="small" disabled={locked || !ov} title={ov ? tip('Back to the repeating settings') : 'This appearance follows the repeating settings'} onClick={() => occur(o.id, null, 'Reset appearance')}>
                    Reset
                  </button>
                </div>
                {open === o.id && (
                  <div className="grid2">
                    {num('Move by', ov?.shift, (v) => occur(o.id, { shift: v || undefined }, 'Move appearance', `occ-shift-${o.id}`), { step: 0.5, unit: 's', placeholder: '0', title: 'Seconds this appearance moves (negative: earlier)' })}
                    {num('Lasts', ov?.duration, (v) => occur(o.id, { duration: v && v > 0 ? v : undefined }, 'Appearance length', `occ-dur-${o.id}`), { min: 0.1, step: 0.5, unit: 's', placeholder: 'as set', title: 'Seconds this appearance lasts' })}
                    {t.blocks.slice(0, 5).map((b, i) => (
                      <label key={b.id} className="field">
                        <span>{t.blocks.length > 1 ? `Block ${i + 1}` : 'Text'}</span>
                        <input
                          type="text"
                          value={ov?.text?.[b.id] ?? b.text}
                          disabled={locked}
                          title={tip('Words for this appearance only')}
                          onChange={(e) => {
                            const text = { ...(ov?.text ?? {}) }
                            if (e.target.value === b.text) delete text[b.id]
                            else text[b.id] = e.target.value
                            occur(o.id, { text: Object.keys(text).length ? text : undefined }, 'Edit appearance text', `occ-text-${o.id}`)
                          }}
                        />
                      </label>
                    ))}
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      )}
      {occ.length > shown && (
        <button className="small" title="List more appearances here" onClick={() => setShown(shown + 200)}>
          Show more ({(occ.length - shown).toLocaleString()} more)
        </button>
      )}
    </>
  )
}
