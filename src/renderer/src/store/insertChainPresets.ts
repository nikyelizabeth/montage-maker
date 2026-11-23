/**
 * Profile-local insert-chain presets (Plug-in manager). localStorage only — no new IPC (Owns is renderer + shared/music).
 */
import { useSyncExternalStore } from 'react'
import {
  addInsertChainPreset, applyInsertChainCommand, captureInsertChain, emptyInsertChainStore,
  parseInsertChainStore, removeInsertChainPreset, type InsertChainPreset, type InsertChainStore
} from '../../../shared/music/insertChainPresets'
import { readMusic } from '../../../shared/music/model'
import { applyVocalChain, type VocalChainId } from '../../../shared/music/vocalChain'
import { musicCommand } from './musicEdits'
import * as store from './project'
import { musicSelection } from './musicSelection'

const KEY = 'mm.insertChainPresets'

function load(): InsertChainStore {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return emptyInsertChainStore()
    return parseInsertChainStore(JSON.parse(raw) as unknown) ?? emptyInsertChainStore()
  } catch {
    return emptyInsertChainStore()
  }
}

let cache = load()
const listeners = new Set<() => void>()
const emit = (): void => { for (const l of listeners) l() }
const persist = (next: InsertChainStore): void => {
  cache = next
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* quota / private mode: keep in memory */ }
  emit()
}

export function useInsertChainPresets(): InsertChainStore {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb) }, () => cache)
}

const newId = (): string => `ic${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`

/** Selected mixer/arrangement track, else first non-folder track, else null. */
export function chainTargetId(): string | null {
  const read = readMusic(store.getState().project.music)
  if (read.status !== 'ok') return null
  const sel = musicSelection().track
  if (sel && read.section.tracks.some((t) => t.id === sel && t.type !== 'folder')) return sel
  const first = read.section.tracks.find((t) => t.type !== 'folder')
  return first?.id ?? null
}

export function saveInsertChainPreset(name: string): string | null {
  const read = readMusic(store.getState().project.music)
  if (read.status !== 'ok') return 'No music section.'
  const target = chainTargetId()
  if (!target) return 'Select a track with built-in effects first.'
  const cap = captureInsertChain(read.section, target, { id: newId(), name, savedAt: new Date().toISOString() })
  if (!cap.ok) return cap.reason
  const r = addInsertChainPreset(cache, cap.preset)
  if (!r.ok) return r.reason
  persist(r.store)
  return null
}

export function deleteInsertChainPreset(id: string): string | null {
  const r = removeInsertChainPreset(cache, id)
  if (!r.ok) return r.reason
  persist(r.store)
  return null
}

/** Factory vocal chain (podcast / rap / singing / voice-over) on the selected track: one setInserts command, one Undo step. */
export function applyVocalChainToSelected(id: VocalChainId): string | null {
  const read = readMusic(store.getState().project.music)
  if (read.status !== 'ok') return 'No music section.'
  const target = chainTargetId()
  if (!target) return 'Select a track to apply the chain to.'
  const cmd = applyVocalChain(read.section, id, target, `vc${crypto.randomUUID().replace(/-/g, '').slice(0, 8)}_`)
  if (!cmd.ok) return cmd.reason
  return musicCommand(cmd.command)
}

export function applyInsertChainPreset(preset: InsertChainPreset): string | null {
  const read = readMusic(store.getState().project.music)
  if (read.status !== 'ok') return 'No music section.'
  const target = chainTargetId()
  if (!target) return 'Select a track to apply the chain to.'
  const cmd = applyInsertChainCommand(read.section, preset, target)
  if (!cmd.ok) return cmd.reason
  return musicCommand(cmd.command)
}
