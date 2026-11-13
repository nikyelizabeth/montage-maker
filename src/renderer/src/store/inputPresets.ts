/**
 * Profile-local storage + recorder apply for input assignment presets (R12b-input-presets).
 * Control-plane only: never read/written from the audio thread. Not project data (per-interface layouts).
 * Views call these helpers instead of `window.api` (UI layer rule).
 */
import {
  parseInputPresets,
  planCreateTracksFromInputs,
  serializeInputPresets,
  type InputPreset,
  type InputPresetRow,
  upsertInputPreset,
  removeInputPreset
} from '../../../shared/music/inputPresets'
import type { MonitorMode } from '../../../shared/music/recording'
import { readMusic } from '../../../shared/music/model'
import { musicCommand } from './musicEdits'
import { recordingGraphTracks } from './musicRecord'
import * as project from './project'

const PREFIX = 'montage.inputPresets.v1.'

function storageKey(profileId: string): string {
  return PREFIX + (profileId.trim() || 'default')
}

export function loadInputPresets(profileId: string): InputPreset[] {
  try {
    const raw = localStorage.getItem(storageKey(profileId))
    if (!raw) return []
    return parseInputPresets(JSON.parse(raw) as unknown)
  } catch {
    return []
  }
}

export function saveInputPresets(profileId: string, list: readonly InputPreset[]): void {
  const key = storageKey(profileId)
  if (list.length === 0) {
    localStorage.removeItem(key)
    return
  }
  localStorage.setItem(key, JSON.stringify(serializeInputPresets(list)))
}

export function upsertStoredInputPreset(profileId: string, preset: InputPreset): InputPreset[] {
  const next = upsertInputPreset(loadInputPresets(profileId), preset)
  saveInputPresets(profileId, next)
  return next
}

export function removeStoredInputPreset(profileId: string, id: string): InputPreset[] {
  const next = removeInputPreset(loadInputPresets(profileId), id)
  saveInputPresets(profileId, next)
  return next
}

/** Best-effort interface key from an `audio.setup` / device-state blob. */
export function interfaceFromAudioSetup(raw: unknown): { id: string; label: string } {
  const r = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const state = r['state'] && typeof r['state'] === 'object' ? (r['state'] as Record<string, unknown>) : {}
  const backend = typeof state['backend'] === 'string' && state['backend'] ? state['backend'] : 'unknown'
  const inputId = typeof state['inputId'] === 'string' && state['inputId'] ? state['inputId'] : 'default'
  const name = typeof state['inputName'] === 'string' && state['inputName'] ? state['inputName'] : inputId
  return { id: `${backend}:${inputId}`, label: name === 'default' ? backend : name }
}

export async function fetchAudioInterfaceIdentity(): Promise<{ id: string; label: string }> {
  try {
    return interfaceFromAudioSetup(await window.api.audio.setup())
  } catch {
    return { id: 'unknown:default', label: 'Audio input' }
  }
}

/** Recorder IPC today only accepts off|software. */
function toRecMonitor(mode: MonitorMode): 'off' | 'software' {
  return mode === 'software' || mode === 'auto' ? 'software' : 'off'
}

export type ApplyMultiInputResult = {
  ok: boolean
  error?: string
  note?: string
  /** Last configure/status reply for the parent recorder view. */
  reply?: unknown
}

/**
 * One undo step for track create/rename/colour, then configure + arm/monitor on the recorder.
 */
export async function applyMultiInputSetup(rows: readonly InputPresetRow[], deviceInputs: number): Promise<ApplyMultiInputResult> {
  const read = readMusic(project.getState().project.music)
  const section = read.status === 'ok' ? read.section : null
  const plan = planCreateTracksFromInputs(section, rows, deviceInputs, () => crypto.randomUUID())
  if (plan.problems.length) return { ok: false, error: plan.problems.join(' ') }
  if (plan.commands.length) {
    const why = musicCommand({ op: 'batch', label: plan.label, commands: plan.commands })
    if (why) return { ok: false, error: why }
  }
  const reply = await window.api.audio.rec.configure(
    plan.configureChannels,
    recordingGraphTracks(plan.configureChannels.length)
  ) as { ok?: boolean; error?: string }
  if (!reply.ok) return { ok: false, error: reply.error ?? 'Could not configure recording inputs.', reply }
  for (let i = 0; i < plan.trackOptions.length; i++) {
    const opt = plan.trackOptions[i]!
    await window.api.audio.rec.track(i, { monitor: toRecMonitor(opt.monitor), armed: opt.armed })
  }
  const status = await window.api.audio.rec.status()
  return {
    ok: true,
    reply: status,
    note: `Created ${plan.configureChannels.length} track${plan.configureChannels.length === 1 ? '' : 's'} from inputs.`
  }
}
