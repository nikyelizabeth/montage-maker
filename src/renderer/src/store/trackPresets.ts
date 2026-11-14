import { useCallback, useEffect, useState } from 'react'
import { readMusic } from '../../../shared/music/model'
import { capturePreset, trackPresetCommand, type TrackPreset, type TrackPresetKind } from '../../../shared/music/trackPresets'
import { musicCommand } from './musicEdits'
import { getState } from './project'

type Reply = { ok: true; presets?: TrackPreset[]; state?: string } | { ok: false; reason: string; exists?: true }
type Bridge = { list(): Promise<unknown>; save(p: unknown, overwrite: boolean, protectedProject: boolean): Promise<unknown>; remove(id: string): Promise<unknown> }
const bridge = (): Bridge => (window.api.audio as unknown as { trackPresets: Bridge }).trackPresets

const newId = (): string => `tp-${crypto.randomUUID()}`
const fresh = (): string => `x${crypto.randomUUID().slice(0, 12)}`

/** The saved presets (this profile's), reloaded after every change. `state` 'locked' / 'damaged' is shown by the dialog. */
export function useTrackPresets(): { presets: TrackPreset[]; state: string; reload: () => void } {
  const [data, setData] = useState<{ presets: TrackPreset[]; state: string }>({ presets: [], state: 'new' })
  const reload = useCallback(() => {
    void bridge().list().then((r) => {
      const x = r as Reply
      if (x.ok) setData({ presets: x.presets ?? [], state: x.state ?? 'ok' })
    })
  }, [])
  useEffect(reload, [reload])
  return { presets: data.presets, state: data.state, reload }
}

/**
 * Saves the strip or track `trackId` as a preset. `overwrite` replaces a same-name preset (the dialog asked the user first).
 * Returns null on success, `{ exists: true }` when the name is taken and not replaced, else the refusal text.
 */
export async function saveTrackPreset(trackId: string, name: string, kind: TrackPresetKind, overwrite: boolean): Promise<null | { reason: string; exists?: true }> {
  const st = getState()
  const read = readMusic(st.project.music)
  if (read.status !== 'ok') return { reason: 'No music in this project yet.' }
  const protectedProject = st.protection !== null
  // The profile's encryption is only known to main, which re-checks it and refuses plugin state from a protected project when
  // the profile is not encrypted; here the preset is just built.
  const c = capturePreset(read.section, trackId, { id: newId(), name, kind, savedAt: new Date().toISOString(), protectedProject, profileEncrypted: true })
  if (!c.ok) return { reason: c.reason }
  const r = (await bridge().save(c.preset, overwrite, protectedProject)) as Reply
  return r.ok ? null : { reason: r.reason, ...(r.exists ? { exists: true as const } : {}) }
}

export async function deleteTrackPreset(id: string): Promise<string | null> {
  const r = (await bridge().remove(id)) as Reply
  return r.ok ? null : r.reason
}

/**
 * Applies `preset` as ONE undo step: to an existing track (`trackId`), or on a new track (`newName`). Returns the refusal
 * text, or `{ skipped }` listing what could not be applied (routing names with no match, settings the track type cannot hold).
 */
export function applyTrackPreset(preset: TrackPreset, target: { trackId: string } | { newName: string }): { error: string } | { skipped: string[] } {
  const read = readMusic(getState().project.music)
  if (read.status !== 'ok') return { error: 'No music in this project yet.' }
  const r = trackPresetCommand(read.section, preset, 'newName' in target ? { kind: 'new', trackId: crypto.randomUUID(), name: target.newName } : { kind: 'existing', trackId: target.trackId }, fresh)
  if (!r.ok) return { error: r.reason }
  const refused = musicCommand(r.command)
  return refused ? { error: refused } : { skipped: r.skipped }
}
