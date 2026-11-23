import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import {
  FACTORY_PRESETS, OFFERED_INSERT_TYPES, MAX_INSERTS, UNAVAILABLE_INSERT_LABEL, addInsert, applyPreset, changeInsert, fullParams, insertUnavailable, moveInsert, newInsert, removeInsert,
  type InsertType, type MusicInsert
} from '../../../../shared/audioInserts'
import { MAX_GAIN_DB, MIN_GAIN_DB, type MusicCommand, type MusicSection, type MusicSend, type MusicSource } from '../../../../shared/music/model'
import { insertTakesKey, keySourceCandidates, keyStatus } from '../../../../shared/music/keyRouting'
import { stripChips } from '../../../../shared/mixerView'
import { dbLabel } from '../../../../shared/musicUi'
import { musicCommand } from '../../store/musicEdits'
import { chipProblem, chipTitle, editorsAvailable, showEditor, type ChipStatus } from '../../store/plugins'
import { Button, Dialog, Section, Select, Slider } from '../../ui'
import { EqCurve } from './fx/EqCurve'
import { InsertEditor, type KeySourcePicker } from './fx/InsertEditor'
import { INSERT_NAMES as NAMES, KEY_SOURCE_LABEL, keyedChain } from './fx/insertEditorModel'
import { FxVisual } from './fx/FxVisual'
import { useInsertGr } from '../../store/trackMeters'
import { StripThumb } from './fx/stripThumb'
import { ConvIrPanel, requestIrImport, requestSpaceMeasure, withUserIr } from './fx/ConvIrPanel'
import { insertWithSpace } from '../../../../shared/music/spacePresets'
import { projectSpaces } from '../../store/spaceSave'
import { bpmAtPlayhead, hasInsertLane, showInsertLane } from './fx/insertLanes'
import { chainInserts, fxEditorShown, fxTarget, getOpenFx, requestFxAction, setOpenFx, type FxEditorAction } from './fx/fxFocus'
import { registerCommands } from '../../store/commands'
import { pluginTarget } from '../../store/musicTrackCommands'
import * as store from '../../store/project'
import { readMusic } from '../../../../shared/music/model'
import { MusicUxLevelSwitch } from './MusicUxLevelSwitch'
import { insertUsesProSettings, showModifiedIndicator } from './musicUxLevels'
import { useMusicUxLevel } from './musicUxLevelStore'
import { useOpenDevice } from './useOpenDevice'
import './insertStrip.css'

/**
 * Insert strip (DAW-C8) of a mixer channel: the track's built-in processors in signal order, each with bypass, move and
 * remove; the open one docks its editor (fx/InsertEditor) below it. Every edit is built by the pure helpers in
 * shared/audioInserts.ts and sent as ONE `setInserts` command (one undo step).
 */
export function InsertStrip({ target, name, inserts, sampleRate = 48000, initialOpen = null }: { target: string; name: string; inserts: MusicInsert[] | undefined; /** Project rate in Hz (EQ curve near Nyquist). */ sampleRate?: number; /** Insert id whose editor starts open (the chip that was clicked). */ initialOpen?: string | null }): React.JSX.Element {
  const chain = inserts ?? []
  const level = useMusicUxLevel()
  // open device (read only): the hardware insert's shared-mode icon and rate check need no ping first
  const device = useOpenDevice()
  const [open, setOpen] = useState<string | null>(initialOpen)
  const [notice, setNotice] = useState('')
  useEffect(() => { setOpenFx(target, open); return () => setOpenFx(target, null) }, [target, open])
  const send = (r: ReturnType<typeof removeInsert>, label: string): void => {
    if (!r.ok) {
      setNotice(r.reason)
      return
    }
    setNotice(musicCommand({ op: 'setInserts', target, inserts: r.chain, label }) ?? '')
  }
  const add = (type: InsertType): void => {
    const ins = newInsert(crypto.randomUUID().slice(0, 12), type)
    send(addInsert(chain, ins), `Add ${NAMES[type]}`)
    setOpen(ins.id)
  }
  const addPreset = (index: number): void => {
    const p = FACTORY_PRESETS[index]
    if (p) send(addInsert(chain, applyPreset(crypto.randomUUID().slice(0, 12), p)), `Add ${p.name}`)
  }
  // Sidechain keys: only a track's compressor and gate take one (the master chain has no key input from tracks).
  const keySec = target !== '@master' && chain.some((x) => insertTakesKey(x.type)) ? musicSection() : null
  const trackName = (id: string): string | undefined => keySec?.tracks.find((t) => t.id === id)?.name
  const keyOf = (ins: MusicInsert): { picker: KeySourcePicker; playing: string | null } | null => {
    if (!keySec || !insertTakesKey(ins.type)) return null
    const st = keyStatus(keySec, target, ins.id)
    const from = st?.from ?? null
    return {
      playing: st?.plays ? trackName(st.from) ?? st.from : null,
      picker: {
        value: from,
        valueName: from !== null ? trackName(from) : undefined,
        options: keySourceCandidates(keySec, target, ins.type),
        problem: st && !st.plays ? st.reason : null,
        onPick: (f) => send(keyedChain(chain, ins.id, f), KEY_SOURCE_LABEL)
      }
    }
  }
  return (
    <div className="ins-strip" data-testid="insert-strip" role="group" aria-label={`Inserts of ${name}`}>
      <ol className="ins-list">
        {chain.map((ins, i) => {
          // An insert made by a newer version is kept as saved and plays bypassed: it can be moved or removed, not changed.
          const off = insertUnavailable(ins)
          const label = off ? UNAVAILABLE_INSERT_LABEL : NAMES[ins.type]
          const modified = !off && insertUsesProSettings(ins)
          const showDot = showModifiedIndicator(level, modified)
          const keyed = off ? null : keyOf(ins)
          return (
          <li key={ins.id} className={`ins-item${ins.bypass || off ? ' bypassed' : ''}`} data-testid="insert-item" data-insert-type={ins.type} data-insert-id={ins.id} data-unavailable={off || undefined} data-modified={modified || undefined}>
            <Button className="mu-toggle t-solo" selected={!ins.bypass && !off} disabled={off} tone="ok" aria-label={`${ins.bypass ? 'Enable' : 'Bypass'} ${label} on ${name}`} title={off ? label : ins.bypass ? 'Bypassed: click to enable' : 'Active: click to bypass'} data-testid="insert-bypass" onClick={() => send(changeInsert(chain, ins.id, { bypass: !ins.bypass }), ins.bypass ? 'Enable insert' : 'Bypass insert')}>
              ●
            </Button>
            <button type="button" className="ins-name" data-testid="insert-open" aria-expanded={off ? undefined : open === ins.id} disabled={off} title={off ? label : showDot ? `${label}: custom settings (still saved)` : `Edit ${label}`} onClick={() => setOpen(open === ins.id ? null : ins.id)}>
              {label}{showDot ? ' ●' : ''}
            </button>
            {off ? null : <StripThumb ins={ins} rate={sampleRate} keyName={keyed?.playing ?? null} />}
            <button type="button" className="mu-toggle" aria-label={`Move ${label} up`} disabled={i === 0} onClick={() => send(moveInsert(chain, ins.id, i - 1), 'Move insert')}>
              ↑
            </button>
            <button type="button" className="mu-toggle" aria-label={`Move ${label} down`} disabled={i === chain.length - 1} onClick={() => send(moveInsert(chain, ins.id, i + 1), 'Move insert')}>
              ↓
            </button>
            <button type="button" className="mu-toggle" aria-label={`Remove ${label}`} onClick={() => send(removeInsert(chain, ins.id), 'Remove insert')}>
              ×
            </button>
            {open === ins.id && !off ? (
              <InsertEditor
                ins={ins}
                owner={name}
                onChange={(change, l) => send(changeInsert(chain, ins.id, change), l)}
                onShowLane={(key) => showInsertLane(target, ins, key)}
                hasLane={(key) => hasInsertLane(target, ins.id, key)}
                keySource={keyed?.picker}
                deviceRate={device?.sampleRate}
                deviceBackend={device?.backend}
              >
                {ins.type === 'parametricEq' ? (
                  <EqCurve params={fullParams(ins.type, ins.params)} rate={sampleRate} owner={name} onCommit={(params, l) => send(changeInsert(chain, ins.id, { params }), l)} />
                ) : (
                  <LiveFxVisual ins={ins} target={target} pos={i} />
                )}
                {ins.type === 'convReverb' ? (
                  <ConvIrPanel ins={ins} sources={musicSources()} sampleRate={sampleRate} target={target} spaces={projectSpaces()} onPick={(source) => {
                    const next = chain.map((x) => (x.id === ins.id ? withUserIr(x, source) : x))
                    setNotice(musicCommand({ op: 'setInserts', target, inserts: next, label: 'Import impulse response', sources: [source] }) ?? '')
                  }} onSpace={(preset) => {
                    const next = chain.map((x) => (x.id === ins.id ? insertWithSpace(x, preset) : x))
                    setNotice(musicCommand({ op: 'setInserts', target, inserts: next, label: 'Choose space' }) ?? '')
                  }} />
                ) : null}
              </InsertEditor>
            ) : null}
          </li>
          )
        })}
      </ol>
      {chain.length < MAX_INSERTS ? (
        <select className="ins-add" data-testid="insert-add" aria-label={`Add insert to ${name}`} value="" onChange={(e) => {
          const v = e.target.value
          if (v.startsWith('p:')) addPreset(Number(v.slice(2)))
          else if ((OFFERED_INSERT_TYPES as readonly string[]).includes(v)) add(v as InsertType)
        }}>
          <option value="">+ Insert</option>
          {/* every type and preset is offered: the editor covers choices and appended parameters the old sliders could not */}
          {OFFERED_INSERT_TYPES.map((t) => (
            <option key={t} value={t}>
              {NAMES[t]}
            </option>
          ))}
          <optgroup label="Presets">
            {FACTORY_PRESETS.map((p, i) => (
              <option key={p.id ?? p.name} value={`p:${i}`}>
                {p.name}
              </option>
            ))}
          </optgroup>
        </select>
      ) : null}
      {notice ? <output role="status">{notice}</output> : null}
    </div>
  )
}

/** The effect's drawing with the engine's live gain reduction for its chain position (empty meter while none arrives). */
function LiveFxVisual({ ins, target, pos }: { ins: MusicInsert; target: string; pos: number }): React.JSX.Element | null {
  const grDb = useInsertGr(target, pos)
  return <FxVisual ins={ins} bpm={bpmAtPlayhead()} grDb={grDb} />
}

/** Where the strip's effects dialog opens: an insert's editor, a send's level, or the top (null). */
export type SlotsFocus = { insert: string } | { send: string } | null

// View state only (not music data): which chain's effects dialog is open. One dialog for the whole mixer, so a strip chip,
// a send bar, the routing menu and Ctrl K all open the same surface.
let slotsOpen: { chain: string; focus: SlotsFocus } | null = null
const slotsListeners = new Set<() => void>()
/** Opens the effects dialog of `chain` (track id or "@master"); null closes it. */
export function openStripSlots(chain: string | null, focus: SlotsFocus = null): void {
  slotsOpen = chain ? { chain, focus } : null
  slotsListeners.forEach((l) => l())
}
export function useStripSlots(): { chain: string; focus: SlotsFocus } | null {
  return useSyncExternalStore((l) => { slotsListeners.add(l); return () => slotsListeners.delete(l) }, () => slotsOpen)
}

/** The project's music section (key sources name its tracks); null when it does not read. */
function musicSection(): MusicSection | null {
  const r = readMusic(store.getState().project.music)
  return r.status === 'ok' ? r.section : null
}

/** The project's audio sources (a convolution reverb's impulse response names one). */
function musicSources(): MusicSource[] {
  const r = readMusic(store.getState().project.music)
  return r.status === 'ok' ? r.section.sources ?? [] : []
}

/** The built-in effect the effect commands act on: the open editor's, else the first of the selected (or first sounding) track. */
function fxCommandTarget(): ReturnType<typeof fxTarget> {
  const r = readMusic(store.getState().project.music)
  return r.status === 'ok' ? fxTarget(r.section, getOpenFx(), pluginTarget(r.section)?.id ?? null) : null
}
function fxEditorAction(a: FxEditorAction): void {
  const t = fxCommandTarget()
  if (t?.insert && requestFxAction(t.insert.id, a)) openStripSlots(t.chain, { insert: t.insert.id })
}
const FX_COMMANDS = {
  'music.fxOpenEditor': {
    run: (): void => {
      const t = fxCommandTarget()
      // an editor already on screen keeps its A/B memory: reopening the dialog would remount it
      if (t && !(t.insert && fxEditorShown(t.insert.id))) openStripSlots(t.chain, t.insert ? { insert: t.insert.id } : null)
    }
  },
  'music.fxBypass': {
    run: (): void => {
      const r = readMusic(store.getState().project.music)
      if (r.status !== 'ok') return
      const t = fxTarget(r.section, getOpenFx(), pluginTarget(r.section)?.id ?? null)
      if (!t?.insert) return
      const c = changeInsert([...(chainInserts(r.section, t.chain) ?? [])], t.insert.id, { bypass: !t.insert.bypass })
      if (c.ok) musicCommand({ op: 'setInserts', target: t.chain, inserts: c.chain, label: t.insert.bypass ? 'Enable insert' : 'Bypass insert' })
    }
  },
  'music.fxMoveEarlier': { run: (): void => fxMoveBy(-1) },
  'music.fxMoveLater': { run: (): void => fxMoveBy(1) },
  'music.fxSavePreset': { run: (): void => fxEditorAction('save') },
  'music.fxCompareAB': { run: (): void => fxEditorAction('ab') },
  'music.fxImportIr': { run: (): void => convReverbAction(requestIrImport) },
  'music.measureRoom': { run: (): void => convReverbAction(requestSpaceMeasure) }
}
/** MIX-v3-sends-inserts: moves the effect the commands act on (see fxCommandTarget) one place earlier / later; one undo step. */
function fxMoveBy(step: -1 | 1): void {
  const r = readMusic(store.getState().project.music)
  if (r.status !== 'ok') return
  const t = fxTarget(r.section, getOpenFx(), pluginTarget(r.section)?.id ?? null)
  if (!t?.insert) return
  const chain = chainInserts(r.section, t.chain) ?? []
  const to = chain.findIndex((x) => x.id === t.insert!.id) + step
  if (to < 0 || to >= chain.length) return
  const c = moveInsert([...chain], t.insert.id, to)
  if (c.ok) musicCommand({ op: 'setInserts', target: t.chain, inserts: c.chain, label: 'Move insert' })
}
/** Runs `request` on the convolution reverb being edited, else the first one on the target chain (opening its editor). */
function convReverbAction(request: (insertId: string) => boolean): void {
  const r = readMusic(store.getState().project.music)
  if (r.status !== 'ok') return
  const t = fxTarget(r.section, getOpenFx(), pluginTarget(r.section)?.id ?? null)
  if (!t) return
  const ins = t.insert?.type === 'convReverb' ? t.insert : (chainInserts(r.section, t.chain) ?? []).find((i) => i.type === 'convReverb' && !insertUnavailable(i))
  // no convolution reverb on that chain: the effects dialog opens so one can be added
  if (!ins) return openStripSlots(t.chain, null)
  if (request(ins.id)) openStripSlots(t.chain, { insert: ins.id })
}
// Bound while at least one mixer strip is on screen (the mixer owns the effects dialog). Counted, because the strips
// mount and unmount independently and an unregister must not drop the binding another strip still relies on.
let fxCommandUsers = 0
let fxCommandsOff: (() => void) | null = null
function useFxCommands(): void {
  useEffect(() => {
    if (fxCommandUsers++ === 0) fxCommandsOff = registerCommands(FX_COMMANDS)
    return () => {
      if (--fxCommandUsers === 0) {
        fxCommandsOff?.()
        fxCommandsOff = null
      }
    }
  }, [])
}

/** One chip source: a built-in insert or a hosted plugin slot (store/plugins pluginChips). */
export interface ChipSource { type: string; bypass: boolean; crashed?: boolean; idle?: boolean; status?: ChipStatus }
/** What a chip click does: open the effects dialog (at an insert), show a plugin's own editor, open Plugins, or nothing. */
export type ChipAction = { kind: 'slots'; insertId?: string } | { kind: 'editor'; slotId: string } | { kind: 'plugins' } | { kind: 'none' }

/**
 * Action of chip `i` of a strip whose chip list is the built-in inserts followed by the plugin slots. A plugin that cannot
 * run (crashed, over the hosted limit, missing or unreadable) has no editor to show, so its chip opens the Plugins dialog,
 * which says why. `pluginsOn` is false where plugin hosting is unreachable (pop-out windows).
 */
export function chipAction(i: number, more: boolean, builtIns: readonly { id: string }[], pluginIds: readonly (string | undefined)[], src: ChipSource | undefined, opts: { pluginsOn: boolean; editors: boolean }): ChipAction {
  if (more) return { kind: 'slots' }
  const b = builtIns[i]
  if (b) return { kind: 'slots', insertId: b.id }
  if (!opts.pluginsOn) return { kind: 'none' }
  const id = pluginIds[i - builtIns.length]
  if (opts.editors && id && !src?.crashed && !src?.idle && !chipProblem(src)) return { kind: 'editor', slotId: id }
  return { kind: 'plugins' }
}

const slotIds = (raw: unknown): (string | undefined)[] =>
  Array.isArray(raw) ? raw.filter((x) => typeof x === 'object' && x !== null).map((x) => { const id = (x as { id?: unknown }).id; return typeof id === 'string' ? id : undefined }) : []

/**
 * Insert chips of a mixer strip (signal order: built-in inserts, then hosted plugins). Each chip is a button: a built-in
 * insert opens its editor in the effects dialog, a running plugin shows its own editor window through the editor broker
 * (store/plugins showEditor), "+n" and the first empty row open the dialog to add one. A refused editor shows its reason
 * and opens the Plugins dialog instead.
 */
export function StripChips({ chain, name, inserts, pluginSlots, chips, pluginsOn, onPlugins, onWhy, testId = 'mixer-chips' }: {
  chain: string; name: string; inserts: readonly MusicInsert[] | undefined; pluginSlots?: unknown; chips: readonly ChipSource[]; pluginsOn: boolean
  onPlugins?: () => void; onWhy?: (why: string) => void; testId?: string
}): React.JSX.Element {
  useFxCommands()
  const level = useMusicUxLevel()
  const builtIns = inserts ?? []
  const ids = slotIds(pluginSlots)
  const shown = stripChips({ inserts: chips })
  const firstEmpty = shown.findIndex((c) => !c)
  const run = (a: ChipAction): void => {
    if (a.kind === 'slots') openStripSlots(chain, a.insertId ? { insert: a.insertId } : null)
    else if (a.kind === 'plugins') onPlugins?.()
    else if (a.kind === 'editor') void showEditor(chain, a.slotId).then((why) => { if (why) { onWhy?.(why); onPlugins?.() } })
  }
  // one chip-sized hit area for every clickable row (the chip keeps its own size, colours and markers)
  const hit = (a: ChipAction, label: string, title: string, text: string, testIdHit: string, onKeyDown?: (e: React.KeyboardEvent) => void): React.JSX.Element => (
    <button type="button" className="mx-chip-hit" data-testid={testIdHit} aria-label={label} title={title} onClick={() => run(a)} onKeyDown={onKeyDown}>{text}</button>
  )
  // MIX-v3-sends-inserts: bypass + reorder of the built-in inserts right on the strip. Each is ONE `setInserts` command (one
  // undo step) built by the same pure helpers as the effects dialog; a refusal shows its reason.
  const [drag, setDrag] = useState<{ id: string; over: number | null } | null>(null)
  const edit = (r: ReturnType<typeof moveInsert>, label: string): void => {
    const why = r.ok ? musicCommand({ op: 'setInserts', target: chain, inserts: r.chain, label }) : r.reason
    if (why) onWhy?.(why)
  }
  const keyMove = (ins: MusicInsert, i: number) => (e: React.KeyboardEvent): void => {
    if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return
    e.preventDefault()
    const to = e.key === 'ArrowUp' ? i - 1 : i + 1
    if (to >= 0 && to < builtIns.length) edit(moveInsert([...builtIns], ins.id, to), 'Move insert')
  }
  return (
    <ul className="mx-chips" data-testid={testId} aria-label={`${name} inserts`}>
      {shown.map((c, i) => {
        if (!c) {
          return i === firstEmpty ? (
            <li key={i} className="mx-chip mx-chip-none">{hit({ kind: 'slots' }, `Add an effect to ${name}`, `Add an effect to ${name}…`, '+', 'mixer-chip-add')}</li>
          ) : <li key={i} className="mx-chip mx-chip-none" aria-hidden="true">+</li>
        }
        const src = c.more ? undefined : chips[i]
        const folded = c.more ? chips.slice(i) : []
        const a = chipAction(i, !!c.more, builtIns, ids, src, { pluginsOn, editors: editorsAvailable() })
        // a crashed plugin gets the warning cue; a missing / unreadable one the problem marker; another-version settings a dot
        const cls = `mx-chip${c.bypass ? ' off' : ''}${(c.more ? folded.some((x) => x.crashed) : src?.crashed) ? ' crashed'
          : (c.more ? folded.some((x) => chipProblem(x)) : chipProblem(src)) ? ' problem' : !c.more && src?.status === 'version-differs' ? ' differs' : ''}`
        const title = chipTitle(c, src, folded)
        const verb = a.kind === 'editor' ? `Show the ${c.label} editor` : a.kind === 'plugins' ? `Plugins on ${name}` : c.more ? `${c.more} more effects on ${name}` : `Edit ${c.label} on ${name}`
        const builtIn = !c.more ? builtIns[i] : undefined
        const modified = !!builtIn && insertUsesProSettings(builtIn)
        const showDot = showModifiedIndicator(level, modified)
        const chipText = showDot ? `${c.label} ●` : c.label
        if (builtIn && a.kind === 'slots') {
          const off = insertUnavailable(builtIn)
          const dropOk = drag !== null && drag.id !== builtIn.id
          return (
            <li key={builtIn.id} className={`${cls} has-ctl${drag?.id === builtIn.id ? ' is-dragging' : ''}${dropOk && drag?.over === i ? ' is-drop-target' : ''}`} data-testid="mixer-chip" data-status={src?.status} data-action={a.kind} data-modified={modified || undefined}
              data-insert-id={builtIn.id} draggable
              onDragStart={(e) => { e.dataTransfer?.setData('text/x-mm-insert', builtIn.id); if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'; setDrag({ id: builtIn.id, over: null }) }}
              onDragOver={(e) => { if (!drag) return; e.preventDefault(); if (drag.over !== i) setDrag({ ...drag, over: i }) }}
              onDragLeave={() => { if (drag?.over === i) setDrag({ ...drag, over: null }) }}
              onDrop={(e) => { e.preventDefault(); const id = drag?.id; setDrag(null); if (id && id !== builtIn.id) edit(moveInsert([...builtIns], id, i), 'Move insert') }}
              onDragEnd={() => setDrag(null)}>
              <span className="mx-chip-grip" aria-hidden="true" title="Drag to reorder (or Alt+Up / Alt+Down on the effect)">⋮</span>
              {hit(a, verb, `${title}${showDot ? ' — custom settings' : ''} — ${verb}. Alt+Up / Alt+Down moves it`, chipText, 'mixer-chip-open', keyMove(builtIn, i))}
              <Button kind="ghost" className="mx-chip-byp" data-testid="mixer-chip-bypass" selected={builtIn.bypass} disabled={off}
                aria-label={`${builtIn.bypass ? 'Enable' : 'Bypass'} ${c.label} on ${name}`}
                title={off ? UNAVAILABLE_INSERT_LABEL : builtIn.bypass ? 'Bypassed: click to enable' : 'Active: click to bypass'}
                onClick={() => edit(changeInsert([...builtIns], builtIn.id, { bypass: !builtIn.bypass }), builtIn.bypass ? 'Enable insert' : 'Bypass insert')}>BYP</Button>
            </li>
          )
        }
        return (
          <li key={i} className={cls} data-testid="mixer-chip" data-status={src?.status} data-action={a.kind} data-modified={modified || undefined}>
            {a.kind === 'none' ? <span title={title}>{chipText}</span> : hit(a, verb, `${title}${showDot ? ' — custom settings' : ''} — ${verb}`, chipText, 'mixer-chip-open')}
          </li>
        )
      })}
    </ul>
  )
}

const SEND_DEFAULT_DB = -12

/**
 * The level of one send. The value follows the slider while it moves and is committed once when the gesture ends (pointer
 * up, key up, blur, double-click reset), so one move is one `setSend` command = one undo step.
 */
function SendRow({ trackId, owner, send, toName, autoFocus, run }: { trackId: string; owner: string; send: MusicSend; toName: string; autoFocus: boolean; run: (cmd: MusicCommand) => void }): React.JSX.Element {
  const [local, setLocal] = useState<number | null>(null)
  const pending = useRef<number | null>(null)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { if (autoFocus) box.current?.querySelector<HTMLInputElement>('input')?.focus() }, [autoFocus])
  const commit = (): void => {
    const v = pending.current
    pending.current = null
    setLocal(null)
    if (v !== null && v !== send.level) run({ op: 'setSend', trackId, send: { ...send, level: v } })
  }
  return (
    <li className="ins-send" data-testid="send-row" data-send-id={send.id}>
      <div ref={box} className="ins-send-level" onPointerUp={commit} onKeyUp={commit} onBlur={commit} onDoubleClick={commit}>
        <Slider label={`Send to ${toName}`} value={local ?? send.level} min={MIN_GAIN_DB} max={MAX_GAIN_DB} step={0.5} reset={SEND_DEFAULT_DB}
          format={(v) => `${dbLabel(v)} dB`} onChange={(v) => { const c = Math.max(MIN_GAIN_DB, Math.min(MAX_GAIN_DB, v)); pending.current = c; setLocal(c) }} />
      </div>
      <Button selected={send.post} data-testid="send-post" aria-label={`${send.post ? 'Post' : 'Pre'}-fader send from ${owner} to ${toName}`} title={send.post ? 'Post-fader (follows the fader): click for pre-fader' : 'Pre-fader: click for post-fader'} onClick={() => run({ op: 'setSend', trackId, send: { ...send, post: !send.post } })}>
        {send.post ? 'Post' : 'Pre'}
      </Button>
      <Button data-testid="send-remove" aria-label={`Remove send from ${owner} to ${toName}`} onClick={() => run({ op: 'removeSend', trackId, sendId: send.id })}>Remove</Button>
    </li>
  )
}

/** Sends of one track to the effects returns: level (one undo step per move), pre/post, remove, and add a send. */
export function SendList({ trackId, name, sends, returns, focus, onWhy }: { trackId: string; name: string; sends: readonly MusicSend[] | undefined; returns: readonly { id: string; name: string }[]; focus?: string | null; onWhy: (why: string | null) => void }): React.JSX.Element {
  const list = sends ?? []
  const run = (cmd: MusicCommand): void => onWhy(musicCommand(cmd))
  const nameOf = (id: string): string => returns.find((r) => r.id === id)?.name ?? 'Return'
  const free = returns.filter((r) => !list.some((s) => s.to === r.id))
  return (
    <div className="ins-sends" data-testid="send-list" role="group" aria-label={`Sends of ${name}`}>
      {list.length ? (
        <ul className="ins-list">
          {list.map((s) => <SendRow key={s.id} trackId={trackId} owner={name} send={s} toName={nameOf(s.to)} autoFocus={focus === s.id} run={run} />)}
        </ul>
      ) : <p className="ins-empty">{returns.length ? `${name} has no sends.` : 'No effects returns yet: add one with Add return under the mixer.'}</p>}
      {free.length ? (
        <Select label="Add send" testId="send-add" value="" options={[{ value: '', label: 'Choose a return' }, ...free.map((r) => ({ value: r.id, label: r.name }))]}
          onChange={(v) => { if (v) run({ op: 'setSend', trackId, send: { id: crypto.randomUUID(), to: v, level: SEND_DEFAULT_DB, post: true } }) }} />
      ) : null}
    </div>
  )
}

/**
 * What the effects dialog focuses on open: the opened insert's name button (its editor sits below it), else "+ Insert"
 * (opened from the empty row or "+n"), else the first insert when the chain is full. Null leaves the Dialog's default.
 */
export function stripSlotsFocusTarget(body: ParentNode | null, insertId: string | null): HTMLElement | null {
  if (!body) return null
  const row = insertId ? [...body.querySelectorAll<HTMLElement>('[data-testid="insert-item"]')].find((li) => li.dataset.insertId === insertId) : undefined
  return row?.querySelector<HTMLElement>('[data-testid="insert-open"]:not(:disabled)')
    ?? body.querySelector<HTMLElement>('[data-testid="insert-add"]')
    ?? body.querySelector<HTMLElement>('[data-testid="insert-open"]:not(:disabled)')
}

/**
 * Effects dialog of one mixer strip (or the master): its built-in inserts (InsertStrip, with the clicked one open) and its
 * sends. Same modal surface as the strip's Plugins dialog; portalled so the mixer's stacking context cannot cover it.
 */
export function StripSlotsDialog({ chain, name, inserts, sends, returns, canSend, sampleRate, focus, onPlugins, onClose }: {
  chain: string; name: string; inserts: MusicInsert[] | undefined; sends?: readonly MusicSend[]; returns: readonly { id: string; name: string }[]
  canSend: boolean; sampleRate: number; focus: SlotsFocus; onPlugins?: () => void; onClose: () => void
}): React.JSX.Element {
  const [why, setWhy] = useState<string | null>(null)
  const insertFocus = focus && 'insert' in focus ? focus.insert : null
  const sendFocus = focus && 'send' in focus ? focus.send : null
  const body = useRef<HTMLDivElement>(null)
  const whyLine = useRef<HTMLParagraphElement>(null)
  // Refusals come from Sends, below an open editor: with the body scrolled down the line at the top would be out of view.
  useEffect(() => { if (why) whyLine.current?.scrollIntoView?.({ block: 'nearest' }) }, [why])
  // Runs after the Dialog's own first-focus effect (parent effects run after child ones), so it replaces the default
  // (the Inserts section toggle) with what the user opened the dialog for. A send's slider focuses itself (SendRow).
  useEffect(() => {
    if (sendFocus) return
    stripSlotsFocusTarget(body.current, insertFocus)?.focus()
  }, [])
  return createPortal(
    <Dialog title={`Effects on ${name}`} onClose={onClose} size="M"
      actions={<>{onPlugins ? <Button data-testid="strip-slots-plugins" onClick={onPlugins}>Plugins…</Button> : null}<Button onClick={onClose}>Close</Button></>}>
      <div ref={body} className="strip-slots" data-testid="strip-slots" data-chain={chain}>
        {/* first in the body: with an editor open the end of the body is out of view */}
        {why ? <p ref={whyLine} className="ins-why small" role="status" data-testid="strip-slots-refused">{why}</p> : null}
        <MusicUxLevelSwitch />
        <Section title="Inserts">
          <InsertStrip target={chain} name={name} inserts={inserts} sampleRate={sampleRate} initialOpen={insertFocus} />
        </Section>
        {canSend ? (
          <Section title="Sends">
            <SendList trackId={chain} name={name} sends={sends} returns={returns} focus={sendFocus} onWhy={setWhy} />
          </Section>
        ) : null}
      </div>
    </Dialog>,
    document.body
  )
}
