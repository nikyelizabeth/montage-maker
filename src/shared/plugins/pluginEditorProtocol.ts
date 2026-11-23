/**
 * DAW-E5a plugin editor windows between main and the audio service: the protocol 16 request `pluginEditor` and the
 * `pluginEditor` event (docs/spec/2026-11-05-plugin-host-design.md section 15, "As built"). Pure: no Node or Electron
 * imports. Bounds are PHYSICAL screen pixels of the editor's outer window (main converts Electron DIP before sending and
 * after receiving). The native service (native/audio-service/src/Main.cpp, PluginHandoff.h) checks the same rules.
 */
import { isValidId } from '../audioGraph'
import { MASTER_CHAIN, MAX_HOSTED_SLOTS, RACK_SLOT_MIN, isInstrumentSlot } from './pluginSlotProtocol'

export const PLUGIN_EDITOR_PROTOCOL = 16
export const EDITOR_COORD_MAX = 100000
export const EDITOR_SIZE_MAX = 16384
export const EDITOR_TITLE_MAX = 120

export type PluginEditorOp = 'show' | 'move' | 'hide' | 'close'
export type PluginEditorRequest = {
  id: number
  type: 'pluginEditor'
  track: string
  slot: number
  epoch: number
  op: PluginEditorOp
  x?: number
  y?: number
  w?: number
  h?: number
  title?: string
  activate?: boolean
}

export const PLUGIN_EDITOR_FIELDS: Record<'pluginEditor', string[]> = {
  pluginEditor: ['track', 'slot', 'epoch', 'op', 'x', 'y', 'w', 'h', 'title', 'activate'],
}

const whole = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi
const bad = (error: string): { ok: false; error: string } => ({ ok: false, error })
const validChain = (v: unknown): v is string => v === MASTER_CHAIN || isValidId(v)
const OPS: readonly PluginEditorOp[] = ['show', 'move', 'hide', 'close']
const RECT_KEYS = ['x', 'y', 'w', 'h'] as const

/** Request-specific rules (fields already restricted to PLUGIN_EDITOR_FIELDS); null = valid. */
export function validatePluginEditorRequest(m: Record<string, unknown>): { ok: false; error: string } | null {
  if (!validChain(m['track'])) return bad('bad track id')
  if (!whole(m['slot'], RACK_SLOT_MIN, MAX_HOSTED_SLOTS - 1)) return bad('plugin slot out of range')
  if (isInstrumentSlot(m['slot']) && m['track'] === MASTER_CHAIN) return bad('the master has no instrument')
  if (!whole(m['epoch'], 1, 2 ** 31 - 1)) return bad('bad slot epoch')
  const op = m['op'] as PluginEditorOp
  if (!OPS.includes(op)) return bad('bad editor op')
  const rect = op === 'show' || op === 'move'
  for (const k of RECT_KEYS) if ((m[k] !== undefined) !== rect) return bad(rect ? 'editor bounds required' : 'no bounds for this editor op')
  if (rect) {
    if (!whole(m['x'], -EDITOR_COORD_MAX, EDITOR_COORD_MAX) || !whole(m['y'], -EDITOR_COORD_MAX, EDITOR_COORD_MAX)
      || !whole(m['w'], 0, EDITOR_SIZE_MAX) || !whole(m['h'], 0, EDITOR_SIZE_MAX)) return bad('editor bounds out of range')
  }
  if (op !== 'show' && (m['title'] !== undefined || m['activate'] !== undefined)) return bad('title / activate only with show')
  if (op === 'show') {
    if (typeof m['title'] !== 'string') return bad('bad editor title')
    if (m['title'].length > EDITOR_TITLE_MAX) return bad('editor title too long')
    if (m['activate'] !== undefined && typeof m['activate'] !== 'boolean') return bad('bad activate flag')
  }
  return null
}

export type PluginEditorEventKind = 'bounds' | 'closed' | 'unavailable'
export type PluginEditorEventState = 'shown' | 'hidden' | 'closed' | 'unavailable'
export const EDITOR_CLOSED_REASONS = ['command', 'user', 'host-ended', 'restarted', 'stopped'] as const
export const EDITOR_UNAVAILABLE_REASONS = ['no-editor', 'create-failed', 'not-running'] as const
export type PluginEditorReason = (typeof EDITOR_CLOSED_REASONS)[number] | (typeof EDITOR_UNAVAILABLE_REASONS)[number]

/** `pluginEditor` event: what the host did with a slot's editor. Fixed names and numbers only. */
export interface PluginEditorEvent {
  track: string
  slot: number
  epoch: number
  kind: PluginEditorEventKind
  state: PluginEditorEventState
  reason?: PluginEditorReason
  x?: number
  y?: number
  w?: number
  h?: number
  resizable?: boolean
}
const EVENT_KEYS = new Set(['track', 'slot', 'epoch', 'kind', 'state', 'reason', 'x', 'y', 'w', 'h', 'resizable'])

/** Strict check of what the service reports (unknown keys, kinds, states or reasons refused; rect range-checked). */
export function validatePluginEditorEvent(v: unknown): { ok: true; value: PluginEditorEvent } | { ok: false; error: string } {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return bad('bad plugin editor event')
  const o = v as Record<string, unknown>
  if (Object.keys(o).some((k) => !EVENT_KEYS.has(k))) return bad('unexpected field')
  if (!validChain(o['track']) || !whole(o['slot'], RACK_SLOT_MIN, MAX_HOSTED_SLOTS - 1)) return bad('bad slot')
  if (isInstrumentSlot(o['slot']) && o['track'] === MASTER_CHAIN) return bad('bad slot')
  if (!whole(o['epoch'], 1, 2 ** 32 - 1)) return bad('bad epoch')
  const kind = o['kind']
  if (kind === 'bounds') {
    if (o['state'] !== 'shown' && o['state'] !== 'hidden') return bad('bad state')
    if (o['reason'] !== undefined) return bad('unexpected field')
    if (!whole(o['x'], -EDITOR_COORD_MAX, EDITOR_COORD_MAX) || !whole(o['y'], -EDITOR_COORD_MAX, EDITOR_COORD_MAX)
      || !whole(o['w'], 0, EDITOR_SIZE_MAX) || !whole(o['h'], 0, EDITOR_SIZE_MAX)) return bad('bad editor rect')
    if (typeof o['resizable'] !== 'boolean') return bad('bad resizable flag')
  } else if (kind === 'closed' || kind === 'unavailable') {
    if (o['state'] !== kind) return bad('bad state')
    const reasons: readonly string[] = kind === 'closed' ? EDITOR_CLOSED_REASONS : EDITOR_UNAVAILABLE_REASONS
    if (typeof o['reason'] !== 'string' || !reasons.includes(o['reason'])) return bad('bad reason')
    if (RECT_KEYS.some((k) => o[k] !== undefined) || o['resizable'] !== undefined) return bad('unexpected field')
  } else return bad('bad kind')
  return { ok: true, value: { ...o } as unknown as PluginEditorEvent }
}
