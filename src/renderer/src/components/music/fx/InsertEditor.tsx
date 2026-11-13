import { useEffect, useRef, useState } from 'react'
import { INSERT_PARAMS, fullParams, type InsertPreset, type MusicInsert, type ParamSpec, type UserInsertPreset } from '../../../../../shared/audioInserts'
import { Button, ContextMenu, Knob, Menu, SegmentedControl, Select, Switch, TextField, type MenuEntry } from '../../../ui'
import {
  AB_START, INSERT_NAMES, KNOB_STEP, MIX_UNIT, abSwitch, changeTo, choiceKind, defaultSettings, formatParam, isChoice, knobOf, laneOffered, presetSettings,
  presetsOfType, settingsOf, valueOfKnob, type AbState, type InsertSettings
} from './insertEditorModel'
import { registerFxEditor, takeFxAction, type FxEditorAction } from './fxFocus'

/** One change of the insert (sent as ONE setInserts command by the caller = one undo step). */
export type InsertChange = { bypass?: boolean; mix?: number; params?: Record<number, number> }

/** The profile's preset store (window.api.audio.insertPresets); absent in tests and pop-outs without the bridge. */
export interface PresetBridge {
  list: () => Promise<{ ok: true; user: UserInsertPreset[] } | { ok: false; reason: string }>
  save: (name: string, body: { type: MusicInsert['type']; mix: number; params: number[] }) => Promise<{ ok: true; preset: UserInsertPreset } | { ok: false; reason: string; canceled?: true }>
  importFile: () => Promise<{ ok: true; preset: UserInsertPreset } | { ok: false; reason: string; canceled?: true }>
}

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
}

/**
 * The UI scale is a CSS zoom on the root (appearance.ts). Chromium reports pointer and element positions in window pixels
 * but a fixed `left`/`top` is zoomed again, so the menu point is divided by it. The popover placement itself
 * (usePopoverPlace) has the same window-px vs CSS-px mismatch under a UI scale; that shared fix is a separate task.
 */
function rootZoom(): number {
  const z = parseFloat(globalThis.document?.documentElement.style.zoom ?? '')
  return z > 0 ? z : 1
}

function bridge(): PresetBridge | null {
  const api = (globalThis as { window?: { api?: { audio?: { insertPresets?: PresetBridge } } } }).window?.api?.audio?.insertPresets
  return api ?? null
}

/**
 * One parameter: a list for choices (each pick commits), else a knob on the automation-lane scale (log for Hz / ms ranges)
 * that changes locally while dragged or keyed and commits once when the pointer or key is released (one undo step).
 * Right-click or Shift+F10 opens the parameter menu.
 */
function ParamControl({ spec, value, onCommit, onMenu, testId }: { spec: ParamSpec; value: number; onCommit: (v: number) => void; onMenu: (at: { x: number; y: number }) => void; testId: string }): React.JSX.Element {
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
      const r = e.currentTarget.getBoundingClientRect()
      const z = rootZoom()
      onMenu({ x: (r.left + 8) / z, y: r.bottom / z })
    }
  }
  const common = {
    className: 'fx-param',
    'data-testid': testId,
    'data-key': spec.key,
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault()
      const z = rootZoom()
      onMenu({ x: e.clientX / z, y: e.clientY / z })
    },
    onKeyDown: menuKey
  }
  if (isChoice(spec)) {
    const steps = spec.steps!
    const kind = choiceKind(spec)
    if (kind === 'switch') {
      // Switch title names what "on" means (e.g. sync "Tempo") when it is not just "On".
      return (
        <div {...common}>
          <Switch label={spec.label} checked={value === 1} title={formatParam(spec, 1)} onChange={(on) => onCommit(on ? 1 : 0)} />
        </div>
      )
    }
    if (kind === 'segmented') {
      return (
        <div {...common} data-wide="">
          <SegmentedControl showLabel label={spec.label} value={String(value)} items={steps.map((s) => ({ id: String(s), label: formatParam(spec, s) }))} onChange={(v) => {
            const n = Number(v)
            if (n !== value) onCommit(n)
          }} />
        </div>
      )
    }
    return (
      <div {...common}>
        <Select label={spec.label} value={String(value)} options={steps.map((s) => ({ value: String(s), label: formatParam(spec, s) }))} onChange={(v) => {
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
      <Knob label={spec.label} value={local ?? knobOf(spec, value)} min={0} max={1} step={KNOB_STEP} reset={knobOf(spec, spec.def)} format={(n) => formatParam(spec, valueOfKnob(spec, n))} onChange={setLocal} />
    </div>
  )
}

/**
 * Generic editor of one built-in effect, built from its parameter table (labels, units, ranges, choices): every parameter,
 * dry/wet, the preset menu (factory + this profile's presets), A/B compare and reset. Docked under the insert in the strip.
 */
export function InsertEditor({ ins, owner, onChange, onShowLane, hasLane, presets, children }: InsertEditorProps): React.JSX.Element {
  const name = INSERT_NAMES[ins.type]
  const specs = INSERT_PARAMS[ins.type]
  const values = fullParams(ins.type, ins.params)
  const api = presets === undefined ? bridge() : presets
  const [user, setUser] = useState<UserInsertPreset[]>([])
  const [ab, setAb] = useState<AbState>(AB_START)
  const [saving, setSaving] = useState<string | null>(null)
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
    { id: 'save', label: 'Save as preset…', disabled: !api, run: () => setSaving('') },
    {
      id: 'import', label: 'Import preset file…', disabled: !api, run: () => {
        void api?.importFile().then((r) => {
          if (r.ok) {
            reload()
            setNotice(r.preset.type === ins.type ? `Imported “${r.preset.name}”.` : `Imported “${r.preset.name}” (a ${INSERT_NAMES[r.preset.type]} preset).`)
          } else if (!r.canceled) setNotice(r.reason)
        })
      }
    }
  ]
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
    <div className="fx-editor" role="group" aria-label={`${name} on ${owner}`} data-testid="fx-editor" data-insert-type={ins.type}>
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
      {children}
      <div className="fx-params">
        {specs.map((s, k) => (
          <ParamControl key={s.key} spec={s} value={values[k]} testId="fx-param" onCommit={(v) => onChange({ params: { [k]: v } }, `Change ${s.label}`)} onMenu={(at) => setMenu({ at, key: s.key, index: k })} />
        ))}
        <ParamControl spec={{ ...MIX_SPEC, def: defaultSettings(ins.type).mix }} value={ins.mix} testId="fx-mix" onCommit={(v) => onChange({ mix: v }, `Change ${name} dry/wet`)} onMenu={(at) => setMenu({ at, key: null, index: -1 })} />
      </div>
      {notice ? <output role="status" className="fx-notice">{notice}</output> : null}
      {menu ? <ContextMenu at={menu.at} label={menu.key === null ? 'Dry/wet' : specs[menu.index].label} entries={paramMenu(menu.key, menu.index)} onClose={() => setMenu(null)} /> : null}
    </div>
  )
}

/** Dry/wet as a parameter: 0..1, linear, shown as percent wet. */
const MIX_SPEC: ParamSpec = { key: 'mix', label: 'Dry/wet', unit: MIX_UNIT, min: 0, max: 1, def: 1 }
