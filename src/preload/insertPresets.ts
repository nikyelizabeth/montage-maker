// Bridge for the built-in effect presets (main: src/main/insertPresets.ts registerInsertPresetIpc). Only these six calls; no
// path ever crosses: import/export files are picked in main-process dialogs. Every reply is `{ ok, reason }` (`canceled: true`
// when the user closed the dialog).
import type { InsertPreset, InsertType, UserInsertPreset } from '../shared/audioInserts'

type Invoke = (channel: string, ...args: unknown[]) => Promise<unknown>

/** Settings of one insert: `mix` 0..1 (dry/wet), `params` in each parameter's own units (Hz, dB, ms, ratio). */
export interface InsertPresetBody { type: InsertType; mix: number; params: number[] }
export type InsertPresetFail = { ok: false; reason: string; canceled?: true }
export type InsertPresetList = { ok: true; state: 'ok' | 'new' | 'damaged' | 'locked'; factory: InsertPreset[]; user: UserInsertPreset[] } | InsertPresetFail
export type InsertPresetSaved = { ok: true; preset: UserInsertPreset } | InsertPresetFail
export type InsertPresetDone = { ok: true } | InsertPresetFail

export function insertPresetBridge(invoke: Invoke) {
  return {
    /** Factory presets (read-only) + this profile's presets; `state` says whether the store was readable. */
    list: (): Promise<InsertPresetList> => invoke('insertPresets:list') as Promise<InsertPresetList>,
    save: (name: string, body: InsertPresetBody): Promise<InsertPresetSaved> => invoke('insertPresets:save', name, body) as Promise<InsertPresetSaved>,
    rename: (id: string, name: string): Promise<InsertPresetDone> => invoke('insertPresets:rename', id, name) as Promise<InsertPresetDone>,
    remove: (id: string): Promise<InsertPresetDone> => invoke('insertPresets:delete', id) as Promise<InsertPresetDone>,
    /** Opens a file dialog; a valid file becomes a new preset in this profile's store. */
    importFile: (): Promise<InsertPresetSaved> => invoke('insertPresets:import') as Promise<InsertPresetSaved>,
    /** Opens a save dialog; refused on a protected profile. */
    exportFile: (id: string): Promise<InsertPresetDone> => invoke('insertPresets:export', id) as Promise<InsertPresetDone>
  }
}
