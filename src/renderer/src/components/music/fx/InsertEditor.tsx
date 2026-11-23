import { Children, Fragment, useEffect, useRef, useState } from 'react'
import { INSERT_PARAMS, fullParams, type InsertPreset, type MusicInsert, type ParamSpec, type UserInsertPreset } from '../../../../../shared/audioInserts'
import { convWantsUserIr } from '../../../../../shared/music/convIr'
import { Button, ContextMenu, Knob, Menu, SegmentedControl, Select, Switch, TextField, Tooltip, type MenuEntry } from '../../../ui'
import { Icon } from '../../icons'
import {
  AB_START, INSERT_NAMES, KNOB_STEP, MIX_UNIT, abSwitch, changeTo, choiceKind, defaultSettings, formatParam, isChoice, knobOf, laneOffered, presetSettings,
  presetsOfType, settingsOf, valueOfKnob, type AbState, type InsertSettings
} from './insertEditorModel'
import { registerFxEditor, takeFxAction, type FxEditorAction } from './fxFocus'
import { mbParamRows } from './multibandModel'
import { HW_LATENCY, HW_MONO, HW_RATE, HW_RETURN, HW_SEND, channelChoices, defaultHardwarePing, roundTripText, roundTripWarning, sendHint, sharedModeWarning, type HardwarePing } from './insertHardware'
import { ProModifiedHint } from '../ProModifiedHint'
import { insertUsesProSettings, type MusicUxLevel } from '../musicUxLevels'
import { useMusicUxLevel } from '../musicUxLevelStore'

/** One change of the insert (sent as ONE setInserts command by the caller = one undo step). */
export type InsertChange = { bypass?: boolean; mix?: number; params?: Record<number, number> }

/** The profile's preset store (window.api.audio.insertPresets); absent in tests and pop-outs without the bridge. */
export interface PresetBridge {
  list: () => Promise<{ ok: true; user: UserInsertPreset[] } | { ok: false; reason: string }>
  save: (name: string, body: { type: MusicInsert['type']; mix: number; params: number[] }) => Promise<{ ok: true; preset: UserInsertPreset } | { ok: false; reason: string; canceled?: true }>
  importFile: () => Promise<{ ok: true; preset: UserInsertPreset } | { ok: false; reason: string; canceled?: true }>
  /** Rename / delete / export one of the profile's own presets (export opens a main-process save dialog). */
  rename?: (id: string, name: string) => Promise<{ ok: true } | { ok: false; reason: string; canceled?: true }>
  remove?: (id: string) => Promise<{ ok: true } | { ok: false; reason: string; canceled?: true }>
  exportFile?: (id: string) => Promise<{ ok: true } | { ok: false; reason: string; canceled?: true }>
}

/** The open "manage one of my presets" form: which action, the chosen preset, and the new name (rename only). */
type Manage = { kind: 'rename' | 'delete' | 'export'; id: string; name: string }

export interface InsertEditorProps {
  ins: MusicInsert
  /** Track (or "Master") name for accessible labels. */
  owner: string
  onChange: (change: InsertChange, label: string) => void
  /** "Show automation lane" for a parameter key (null = dry/wet); returns a refusal text or null. */
  onShowLane: (key: string | null) => string | null
  hasLane: (key: string | null) => boolean
  presets?: PresetBridge | null
  /** Shown above the parameters (the EQ curve). */
  children?: React.ReactNode
  /** UX-3 level; defaults to the Music Studio session preference. */
  uxLevel?: MusicUxLevel
  /** Compressor and gate on a track: the Key source picker shown next to Key input (absent: no picker, e.g. the master). */
  keySource?: KeySourcePicker
  /** Hardware insert ping (undefined = window.api.audio.pingHardwareInsert when present; null = none: Ping disabled). */
  hardwarePing?: HardwarePing | null
  /** The open device's rate in Hz (0 / absent = unknown: no "measured at another rate" check). */
  deviceRate?: number
  /** The open device's backend id (e.g. 'wasapi-shared'); absent = the backend the last ping reported. */
  deviceBackend?: string
}

/** The Key source picker's data: the stored source (null = None), the tracks it may name, why a stored key does not play. */
export interface KeySourcePicker {
  value: string | null
  /** The stored source's track name (it may be missing from `options` when it cannot play). */
  valueName?: string
  options: ReadonlyArray<{ id: string; name: string }>
  problem: string | null
  onPick: (from: string | null) => void
}

const NO_KEY = ''

function KeySourceControl({ picker }: { picker: KeySourcePicker }): React.JSX.Element {
  const stored = picker.value
  const listed = stored !== null && picker.options.some((o) => o.id === stored)
  const options = [
    { value: NO_KEY, label: 'None' },
    ...picker.options.map((o) => ({ value: o.id, label: o.name })),
    // A stored key that does not play stays visible (and kept) until another pick replaces it.
    ...(stored !== null && !listed ? [{ value: stored, label: `${picker.valueName ?? 'Missing track'} — not playing` }] : [])
  ]
  const title = picker.problem ? `Not playing: ${picker.problem}` : 'Track whose sound drives the detector (what you hear from it)'
  // The shared field's error state marks a stored key the engine ignores: red border, aria-invalid, and the reason as the
  // field note (its accessible description). The cell is two columns wide (three with a problem) so a track name plus "not playing" fits closed.
  const reason = picker.problem ? picker.problem.charAt(0).toUpperCase() + picker.problem.slice(1) : undefined
  return (
    <div className="fx-param" data-wide="" data-testid="fx-key-source" data-key="keyFrom" data-plays={stored !== null && !picker.problem ? '' : undefined} data-problem={picker.problem ?? undefined}>
      <Select label="Key source" value={stored ?? NO_KEY} title={title} error={reason} options={options} onChange={(v) => {
        const next = v === NO_KEY ? null : v
        if (next !== stored) picker.onPick(next)
      }} />
    </div>
  )
}

function bridge(): PresetBridge | null {
  const api = (globalThis as { window?: { api?: { audio?: { insertPresets?: PresetBridge } } } }).window?.api?.audio?.insertPresets
  return api ?? null
}

/** Tooltip on the Impulse response choice while IR source is Own file (it is the fallback space). */
const FALLBACK_SPACE_TIP = 'Plays when your own file cannot be used'

const DEESS_LISTEN_TIP = 'Hear only what the de-esser detects'

/** Convolution cut filters: 0 Hz means the filter is off (display only; the value stays 0). */
const CONV_OFF_AT_ZERO = new Set(['lowcut', 'highcut'])
const offAtZero = (spec: ParamSpec) => (v: number): string => (v === 0 ? 'Off' : formatParam(spec, v))
/** Algorithmic reverb cut filters: the engine bypasses them below these values (audioInserts.ts: below 20 Hz / 1000 Hz = off). */
const REVERB_OFF_BELOW: Readonly<Record<string, number>> = { lowcut: 20, highcut: 1000 }
const offBelow = (spec: ParamSpec, min: number) => (v: number): string => (v < min ? 'Off' : formatParam(spec, v))
/** Limiter in True peak mode: the ceiling is a true-peak level, so the knob reads dBTP like the curve (display only). */
const dbtp = (v: number): string => `${v.toFixed(1)} dBTP`
/** Limiter Peak mode: short pill names (one line), the full name in the tooltip. */
const PEAK_MODE_SHORT = { stepLabels: ['Sample', 'True peak'], stepTitles: ['Sample peak', 'True peak (4x oversampled detector)'] }
/** Synced delay / chorus / flanger: the time knob the note value replaces while sync is on. */
const SYNC_REPLACES: Partial<Record<string, string>> = { delay: 'time', chorus: 'rate', flanger: 'rate', phaser: 'rate', autoFilter: 'rate' }
const NOTE_INACTIVE_TIP = 'Used only while Tempo/Rate sync is on'
const syncInactiveTip =(key: string): string =>
  `Not used while ${key === 'time' ? 'Tempo' : 'Rate'} sync is on (only when the project has no tempo); set it for when sync is off`

/**
 * One parameter: a list for choices (each pick commits), else a knob on the automation-lane scale (log for Hz / ms ranges)
 * that changes locally while dragged or keyed and commits once when the pointer or key is released (one undo step).
 * Right-click or Shift+F10 opens the parameter menu.
 */
function ParamControl({ spec, value, onCommit, onMenu, testId, title, format, wide, caption, inactive }: {
  spec: ParamSpec; value: number; onCommit: (v: number) => void; onMenu: (at: { x: number; y: number }) => void; testId: string
  /** Optional tooltip on the control (e.g. Fallback space). */ title?: string
  /** Value text override (display only). */ format?: (v: number) => string
  /** Span two grid columns so a long choice name is not clipped. */ wide?: boolean
  /** Group caption above a switch, like a segmented control's label, so it lines up with the knob row. */ caption?: string
  /**
   * Why the parameter has no effect right now (e.g. Time while Tempo sync is on): dimmed, the reason as tooltip; still focusable
   * and editable (a Tab stop) so it can be set for when it applies again.
   */ inactive?: string
}): React.JSX.Element {
  const text = format ?? ((v: number) => formatParam(spec, v))
  const [local, setLocalState] = useState<number | null>(null)
  const localRef = useRef<number | null>(null)
  const setLocal = (n: number | null): void => {
    localRef.current = n
    setLocalState(n)
  }
  const end = (): void => {
    const n = localRef.current
    if (n === null) return
    setLocal(null)
    const v = valueOfKnob(spec, n)
    if (v !== value) onCommit(v)
  }
  const menuKey = (e: React.KeyboardEvent<HTMLElement>): void => {
    if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
      e.preventDefault()
      // Window px; ContextMenu converts for the UI-scale zoom.
      const r = e.currentTarget.getBoundingClientRect()
      onMenu({ x: r.left + 8, y: r.bottom })
    }
  }
  const common = {
    className: 'fx-param',
    'data-testid': testId,
    'data-key': spec.key,
    'data-inactive': inactive ? '' : undefined,
    title: inactive ?? title,
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault()
      onMenu({ x: e.clientX, y: e.clientY })
    },
    onKeyDown: menuKey
  }
  if (isChoice(spec)) {
    const steps = spec.steps!
    const kind = choiceKind(spec)
    if (kind === 'switch') {
      // Switch title names what "on" means (e.g. sync "Tempo") when it is not just "On".
      return (
        <div {...common} data-caption={caption ? '' : undefined}>
          {caption ? <span className="ui-segmented-label" aria-hidden="true">{caption}</span> : null}
          <Switch label={spec.label} checked={value === 1} title={title ?? formatParam(spec, 1)} onChange={(on) => onCommit(on ? 1 : 0)} />
        </div>
      )
    }
    if (kind === 'segmented') {
      return (
        <div {...common} data-wide="">
          <SegmentedControl showLabel label={spec.label} value={String(value)} items={steps.map((s, i) => ({ id: String(s), label: formatParam(spec, s), title: spec.stepTitles?.[i] }))} onChange={(v) => {
            const n = Number(v)
            if (n !== value) onCommit(n)
          }} />
        </div>
      )
    }
    return (
      <div {...common} data-wide={wide ? '' : undefined}>
        <Select label={spec.label} value={String(value)} title={title} options={steps.map((s) => ({ value: String(s), label: formatParam(spec, s) }))} onChange={(v) => {
          const n = Number(v)
          if (n !== value) onCommit(n)
        }} />
      </div>
    )
  }
  return (
    <div {...common} onPointerUp={end} onKeyUp={end} onBlur={end} onDoubleClick={() => {
      setLocal(null)
      if (spec.def !== value) onCommit(spec.def)
    }}>
      <Knob label={spec.label} value={local ?? knobOf(spec, value)} min={0} max={1} step={KNOB_STEP} reset={knobOf(spec, spec.def)} format={(n) => text(valueOfKnob(spec, n))} onChange={setLocal} />
    </div>
  )
}

/**
 * Generic editor of one built-in effect, built from its parameter table (labels, units, ranges, choices): every parameter,
 * dry/wet, the preset menu (factory + this profile's presets), A/B compare and reset. Docked under the insert in the strip.
 */
export function InsertEditor({ ins, owner, onChange, onShowLane, hasLane, presets, children, uxLevel, keySource, hardwarePing, deviceRate, deviceBackend }: InsertEditorProps): React.JSX.Element {
  const sessionLevel = useMusicUxLevel()
  const level = uxLevel ?? sessionLevel
  const name = INSERT_NAMES[ins.type]
  const specs = INSERT_PARAMS[ins.type]
  const values = fullParams(ins.type, ins.params)
  const modified = insertUsesProSettings(ins)
  const api = presets === undefined ? bridge() : presets
  const [user, setUser] = useState<UserInsertPreset[]>([])
  const [ab, setAb] = useState<AbState>(AB_START)
  const [saving, setSaving] = useState<string | null>(null)
  const [manage, setManage] = useState<Manage | null>(null)
  const [notice, setNotice] = useState('')
  const [menu, setMenu] = useState<{ at: { x: number; y: number }; key: string | null; index: number } | null>(null)

  const reload = (): void => {
    if (!api) return
    void api.list().then((r) => setUser(r.ok ? r.user : [])).catch(() => setUser([]))
  }
  useEffect(reload, [api])

  const apply = (to: InsertSettings, label: string): void => {
    const c = changeTo(ins, to)
    if (c.mix !== undefined || c.params) onChange(c, label)
  }
  const { factory, user: mine } = presetsOfType(ins.type, user)
  const usePreset = (p: Pick<InsertPreset, 'type' | 'mix' | 'params' | 'name'>): void => apply(presetSettings(p), `Preset ${p.name}`)
  const presetEntries: MenuEntry[] = [
    ...factory.map((p, i): MenuEntry => ({ id: `f${i}`, label: p.name, run: () => usePreset(p) })),
    ...(mine.length ? [{ separator: true as const, id: 'sep-user' }, ...mine.map((p): MenuEntry => ({ id: `u:${p.id}`, label: p.name, run: () => usePreset(p) }))] : []),
    { separator: true, id: 'sep-actions' },
    { id: 'save', label: 'Save as preset…', disabled: !api, run: () => { setManage(null); setSaving('') } },
    {
      id: 'import', label: 'Import preset file…', disabled: !api, run: () => {
        void api?.importFile().then((r) => {
          if (r.ok) {
            reload()
            setNotice(r.preset.type === ins.type ? `Imported “${r.preset.name}”.` : `Imported “${r.preset.name}” (a ${INSERT_NAMES[r.preset.type]} preset).`)
          } else if (!r.canceled) setNotice(r.reason)
        })
      }
    },
    // Only the profile's own presets of this type can be renamed, deleted or exported from here (factory presets are fixed).
    ...(mine.length
      ? ([
          { id: 'rename', label: 'Rename preset…', disabled: !api?.rename, run: () => { setSaving(null); setManage({ kind: 'rename', id: mine[0].id, name: mine[0].name }) } },
          { id: 'export', label: 'Export preset file…', disabled: !api?.exportFile, run: () => { setSaving(null); setManage({ kind: 'export', id: mine[0].id, name: mine[0].name }) } },
          { id: 'delete', label: 'Delete preset…', danger: true, disabled: !api?.remove, run: () => { setSaving(null); setManage({ kind: 'delete', id: mine[0].id, name: mine[0].name }) } }
        ] satisfies MenuEntry[])
      : [])
  ]
  const managed = manage ? mine.find((p) => p.id === manage.id) : undefined
  const runManage = (): void => {
    if (!api || !manage || !managed) return
    const done = (r: { ok: true } | { ok: false; reason: string; canceled?: true }, ok: string): void => {
      if (r.ok) {
        setManage(null)
        reload()
        setNotice(ok)
      } else if (!r.canceled) setNotice(r.reason)
    }
    if (manage.kind === 'rename') {
      const n = manage.name.trim()
      if (n && api.rename) void api.rename(managed.id, n).then((r) => done(r, `Renamed “${managed.name}” to “${n}”.`))
    } else if (manage.kind === 'delete') {
      if (api.remove) void api.remove(managed.id).then((r) => done(r, `Deleted “${managed.name}”.`))
    } else if (api.exportFile) void api.exportFile(managed.id).then((r) => done(r, `Exported “${managed.name}”.`))
  }
  const save = (): void => {
    const n = (saving ?? '').trim()
    if (!api || !n) return
    void api.save(n, { type: ins.type, mix: ins.mix, params: values }).then((r) => {
      if (r.ok) {
        setSaving(null)
        reload()
        setNotice(`Saved “${r.preset.name}”.`)
      } else setNotice(r.reason)
    })
  }
  const paramMenu = (key: string | null, index: number): MenuEntry[] => {
    const offered = key === null || laneOffered(ins.type, key)
    const shown = hasLane(key)
    return [
      { id: 'lane', label: shown ? 'Automation lane shown' : 'Show automation lane', disabled: !offered || shown, run: () => setNotice(onShowLane(key) ?? '') },
      {
        id: 'reset', label: 'Reset to default', run: () => {
          const d = defaultSettings(ins.type)
          if (key === null) apply({ mix: d.mix, params: values }, `Reset ${name} dry/wet`)
          else apply({ mix: ins.mix, params: values.map((v, i) => (i === index ? d.params[i] : v)) }, `Reset ${specs[index].label}`)
        }
      }
    ]
  }
  const conv = ins.type === 'convReverb'
  const sourceIndex = conv ? specs.findIndex((s) => s.key === 'source' && !s.hidden) : -1
  const [visual, ...rest] = conv ? Children.toArray(children) : []
  const at = (key: string): number | undefined => {
    const i = specs.findIndex((s) => s.key === key)
    return i >= 0 ? values[i] : undefined
  }
  // delay / chorus / flanger with sync on: the readout (children) sits right after Note value instead of above the knobs
  const synced = SYNC_REPLACES[ins.type] !== undefined && at('sync') === 1
  // sync off: Note value has no effect yet; dimmed with a reason, still a Tab stop and settable
  const syncOff = SYNC_REPLACES[ins.type] !== undefined && at('sync') === 0
  const control =(k: number, shortLabel?: string): React.JSX.Element => {
    const s = specs[k]
    // Own file: the built-in space picker is the fallback; keep it enabled and rename it so that is clear.
    const fallbackSpace = conv && s.key === 'ir' && convWantsUserIr(ins)
    const limiter = ins.type === 'limiter'
    const spec = fallbackSpace ? { ...s, label: 'Fallback space' } : limiter && s.key === 'mode' ? { ...s, ...PEAK_MODE_SHORT } : s
    const listen = ins.type === 'deEsser' && s.key === 'listen'
    const format = conv && CONV_OFF_AT_ZERO.has(s.key) ? offAtZero(s)
      : ins.type === 'reverb' && REVERB_OFF_BELOW[s.key] !== undefined ? offBelow(s, REVERB_OFF_BELOW[s.key])
        : limiter && s.key === 'ceiling' && at('mode') === 1 ? dbtp
          : undefined
    return (
      <ParamControl
        key={s.key}
        // a short on-screen label inside a named group (multiband "Band 2" row: "Ratio"); the undo name keeps the full label
        spec={shortLabel ? { ...spec, label: shortLabel } : spec}
        value={values[k]}
        testId="fx-param"
        title={fallbackSpace ? FALLBACK_SPACE_TIP : listen ? DEESS_LISTEN_TIP : undefined}
        caption={listen ? 'Detector' : undefined}
        inactive={synced && SYNC_REPLACES[ins.type] === s.key ? syncInactiveTip(s.key)
          : syncOff && s.key === 'note' ? NOTE_INACTIVE_TIP : undefined}
        format={format}
        wide={conv && s.key === 'ir'}
        onCommit={(v) => onChange({ params: { [k]: v } }, `Change ${spec.label}`)}
        onMenu={(at) => setMenu({ at, key: s.key, index: k })}
      />
    )
  }
  const mixControl = (
    <ParamControl spec={{ ...MIX_SPEC, def: defaultSettings(ins.type).mix }} value={ins.mix} testId="fx-mix" onCommit={(v) => onChange({ mix: v }, `Change ${name} dry/wet`)} onMenu={(at) => setMenu({ at, key: null, index: -1 })} />
  )
  const abLabel = `Compare A/B: editing ${ab.side}${ab.other ? '' : ' (B starts as a copy)'}`
  const switchAb = (): void => {
    const r = abSwitch(ab, settingsOf(ins))
    setAb(r.ab)
    apply(r.apply, 'Compare A/B')
  }
  // the effect commands (Ctrl K, Edit menu) reach this editor through fxFocus; the ref keeps the latest A/B memory
  const actions = useRef<(a: FxEditorAction) => void>(() => {})
  actions.current = (a) => { if (a === 'ab') switchAb(); else if (api) setSaving('') }
  useEffect(() => {
    const off = registerFxEditor(ins.id, (a) => actions.current(a))
    const first = takeFxAction(ins.id)
    if (first) actions.current(first)
    return off
  }, [ins.id])
  return (
    <div className="fx-editor" role="group" aria-label={`${name} on ${owner}`} data-testid="fx-editor" data-insert-type={ins.type} data-ux-level={level} data-modified={modified || undefined}
      onKeyDown={(e) => {
        // Space on a focused button, switch or segment activates it (keyboard users toggle Listen / pick Mode); the window's
        // Space = play/stop listener would otherwise cancel that. On a knob Space still plays/stops.
        if (e.key === ' ' && !e.ctrlKey && !e.altKey && !e.metaKey && (e.target as HTMLElement).closest?.('button, [role="switch"], [role="tab"]')) e.stopPropagation()
      }}>
      <ProModifiedHint level={level} modified={modified} effectName={name} />
      <div className="fx-head">
        <Menu label={`${name} presets`} trigger={<span>Presets ▾</span>} entries={presetEntries} />
        <Button kind="secondary" selected={ab.side === 'B'} aria-label={abLabel} title={abLabel} data-testid="fx-ab" onClick={switchAb}>
          {ab.side === 'A' ? 'A' : 'B'}
        </Button>
        <Button kind="secondary" data-testid="fx-reset" title={`Reset every ${name} setting`} onClick={() => apply(defaultSettings(ins.type), `Reset ${name}`)}>
          Reset
        </Button>
      </div>
      {saving !== null ? (
        <form className="fx-save" onSubmit={(e) => { e.preventDefault(); save() }}>
          <TextField label="Preset name" value={saving} onChange={setSaving} />
          <Button kind="primary" type="submit" disabled={!saving.trim()}>Save</Button>
          <Button kind="secondary" onClick={() => setSaving(null)}>Cancel</Button>
        </form>
      ) : null}
      {manage && managed ? (
        <form className="fx-save" data-testid="fx-manage" data-kind={manage.kind} onSubmit={(e) => { e.preventDefault(); runManage() }}>
          <Select label="My preset" value={manage.id} options={mine.map((p) => ({ value: p.id, label: p.name }))} onChange={(id) => setManage({ ...manage, id, name: mine.find((p) => p.id === id)?.name ?? '' })} />
          {manage.kind === 'rename' ? <TextField label="New name" value={manage.name} onChange={(name) => setManage({ ...manage, name })} /> : null}
          {manage.kind === 'delete' ? <span role="note">Delete “{managed.name}” from this profile? This cannot be undone.</span> : null}
          <Button
            kind={manage.kind === 'delete' ? 'danger' : 'primary'}
            type="submit"
            disabled={manage.kind === 'rename' && (!manage.name.trim() || manage.name.trim() === managed.name)}
          >
            {manage.kind === 'rename' ? 'Rename' : manage.kind === 'delete' ? 'Delete' : 'Export…'}
          </Button>
          <Button kind="secondary" onClick={() => setManage(null)}>Cancel</Button>
        </form>
      ) : null}
      {conv ? (
        <>
          {visual}
          {/* IR source decides whether the import matters, so it sits first on the import row (and first in Tab order) */}
          <div className="fx-conv-row" data-testid="fx-conv-row">
            {sourceIndex >= 0 ? control(sourceIndex) : null}
            {rest}
          </div>
        </>
      ) : SYNC_REPLACES[ins.type] !== undefined ? null : children}
      {ins.type === 'multiband' ? (
        <MultibandParams ins={ins} control={control} mix={mixControl} />
      ) : ins.type === 'utility' ? (
        // knobs (and dry/wet) on one row, the on/off switches on their own row below, both in table order
        <>
          <div className="fx-params" data-testid="fx-knob-row">
            {specs.map((s, k) => (s.hidden || s.steps ? null : control(k)))}
            {mixControl}
          </div>
          <div className="fx-params fx-switch-row" data-testid="fx-switch-row">
            {specs.map((s, k) => (s.hidden || !s.steps ? null : control(k)))}
          </div>
        </>
      ) : ins.type === 'hardware' ? (
        <HardwareParams values={values} control={control} mix={mixControl} onChange={onChange} ping={hardwarePing === undefined ? defaultHardwarePing() : hardwarePing} deviceRate={deviceRate ?? 0} deviceBackend={deviceBackend} />
      ) : (
        <div className="fx-params">
          {specs.map((s, k) => (s.hidden || (conv && k === sourceIndex) ? null : s.key === 'keySource' && keySource ? (
            <Fragment key={s.key}>{control(k)}<KeySourceControl picker={keySource} /></Fragment>
          ) : s.key === 'oversample' ? (
            // Dry/wet stays with the knobs; the advanced Oversampling choice ends the grid instead of sharing a row with a knob
            <Fragment key={s.key}>{mixControl}{control(k)}</Fragment>
          ) : s.key === 'note' && synced ? (
            <Fragment key={s.key}>{control(k)}<div className="fx-sync-cell">{children}</div></Fragment>
          ) : control(k)))}
          {specs.some((s) => s.key === 'oversample') ? null : mixControl}
        </div>
      )}
      {notice ? <output role="status" className="fx-notice">{notice}</output> : null}
      {menu ? <ContextMenu at={menu.at} label={menu.key === null ? 'Dry/wet' : specs[menu.index].label} entries={paramMenu(menu.key, menu.index)} onClose={() => setMenu(null)} /> : null}
    </div>
  )
}

/**
 * Hardware insert (R12b-hardware-inserts): where the signal leaves and comes back, the measured round trip with its Ping, then
 * the send / return levels, channels and dry/wet. A new send or return makes the old round trip meaningless, so the same undo
 * step clears it ("Not measured" until the next ping). A ping result is one undo step too.
 */
function HardwareParams({ values, control, mix, onChange, ping, deviceRate, deviceBackend }: {
  values: number[]
  control: (k: number, shortLabel?: string) => React.JSX.Element
  mix: React.ReactNode
  onChange: (change: InsertChange, label: string) => void
  ping: HardwarePing | null
  deviceRate: number
  deviceBackend?: string
}): React.JSX.Element {
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [pingedBackend, setPingedBackend] = useState<string | undefined>(undefined)
  const mono = values[HW_MONO] >= 0.5
  const send = values[HW_SEND], ret = values[HW_RETURN], samples = values[HW_LATENCY], rate = values[HW_RATE]
  const warn = roundTripWarning(samples, rate, deviceRate)
  // 3715c1a: shared mode is warned (icon + tooltip), never hidden; the device backend wins over the last ping's report.
  const sharedWarn = sharedModeWarning(deviceBackend ?? pingedBackend)
  const pair = (c: number, word: string): string => (mono ? `${word} ${c}` : `${word}s ${c}-${c + 1}`)
  const route = (k: number, v: string, label: string): void => onChange({ params: { [k]: Number(v), [HW_LATENCY]: 0, [HW_RATE]: 0 } }, label)
  const run = async (): Promise<void> => {
    if (!ping || busy) return
    setBusy(true)
    setStatus('')
    const r = await ping(send, ret)
    setBusy(false)
    if (r.ok) {
      if (r.backend) setPingedBackend(r.backend)
      onChange({ params: { [HW_LATENCY]: r.samples, [HW_RATE]: r.sampleRate } }, 'Ping hardware insert')
      setStatus(`Measured ${roundTripText(r.samples, r.sampleRate)}`)
    } else setStatus(r.error)
  }
  return (
    <div className="fx-params fx-hw-params" data-testid="fx-hw-params">
      <div className="fx-param" data-wide="" data-key="send">
        <Select label="Send to" testId="fx-hw-send" value={String(send)} options={channelChoices('out', mono, send)} hint={sendHint(send, mono)}
          title="Device outputs that feed the outboard gear" onChange={(v) => route(HW_SEND, v, 'Change Send to')} />
      </div>
      <div className="fx-param" data-wide="" data-key="ret">
        <Select label="Return from" testId="fx-hw-return" value={String(ret)} options={channelChoices('in', mono, ret)}
          title="Device inputs the outboard gear comes back on" onChange={(v) => route(HW_RETURN, v, 'Change Return from')} />
      </div>
      <div className="fx-param fx-hw-rt" data-wide="" data-key="latency" data-testid="fx-hw-roundtrip" data-measured={samples >= 1 ? '' : undefined}>
        <span className="ui-label">Round trip</span>
        <output data-testid="fx-hw-roundtrip-value">{roundTripText(samples, rate)}</output>
        <Button kind="secondary" data-testid="fx-hw-ping" disabled={!ping || busy}
          title={ping ? `Plays a click on ${pair(send, 'output')} and listens on ${pair(ret, 'input')}; the delay is then compensated` : 'Ping needs the audio engine (open Music with an audio device)'}
          onClick={() => void run()}>
          {busy ? 'Pinging…' : 'Ping'}
        </Button>
        {sharedWarn ? (
          <Tooltip text={sharedWarn} side="above">
            {/* 3715c1b1a: warning glyph (not the help "?"), focus box >= --hit-target-min with the glyph centred */}
            <span className="ui-hint ui-tone-warn" role="img" tabIndex={0} aria-label={sharedWarn} data-testid="fx-hw-shared-warning" data-icon="warning"
              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', verticalAlign: 'middle', minWidth: 'var(--hit-target-min)', minHeight: 'var(--hit-target-min)' }}>
              <Icon name="warning" size={14} />
            </span>
          </Tooltip>
        ) : null}
        {warn ? <span className="ui-hint ui-tone-warn" role="note" data-testid="fx-hw-warning">{warn}</span> : null}
      </div>
      {control(3)}
      {control(4)}
      {control(HW_MONO)}
      {mix}
      {status ? <output role="status" className="fx-notice" data-testid="fx-hw-status">{status}</output> : null}
    </div>
  )
}

/**
 * Multiband compressor controls grouped so 3-5 bands stay scannable: a general row (bands, look-ahead, output, dry/wet), the
 * crossovers in their own row, then one row per band with a "Band n" header (threshold, ratio, attack, release, gain). Only
 * the crossovers and bands the chosen band count uses are shown. Tab order follows the rows.
 */
function MultibandParams({ ins, control, mix }: { ins: MusicInsert; control: (k: number, shortLabel?: string) => React.JSX.Element; mix: React.ReactNode }): React.JSX.Element {
  const rows = mbParamRows(ins)
  return (
    <div className="fx-params fx-mb-params" data-testid="fx-mb-params">
      <div className="fx-mb-row" role="group" aria-label="Multiband settings" data-row="general">
        <span className="fx-mb-head" aria-hidden="true" />
        {rows.general.map((k) => control(k))}
        {mix}
      </div>
      <div className="fx-mb-row" role="group" aria-labelledby={`${ins.id}-mb-x`} data-row="crossovers">
        <span className="fx-mb-head" id={`${ins.id}-mb-x`}>Crossovers</span>
        {rows.crossovers.map((r) => control(r.k, r.label))}
      </div>
      {rows.bands.map((b) => (
        <div key={b.n} className="fx-mb-row" role="group" aria-labelledby={`${ins.id}-mb-b${b.n}`} data-row={`band${b.n}`} data-testid="fx-mb-band-row">
          <span className="fx-mb-head" id={`${ins.id}-mb-b${b.n}`}>Band {b.n}</span>
          {b.controls.map((r) => control(r.k, r.label))}
        </div>
      ))}
    </div>
  )
}

/** Dry/wet as a parameter: 0..1, linear, shown as percent wet. */
const MIX_SPEC: ParamSpec = { key: 'mix', label: 'Dry/wet', unit: MIX_UNIT, min: 0, max: 1, def: 1 }
