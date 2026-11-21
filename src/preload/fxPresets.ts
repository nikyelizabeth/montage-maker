// Bridge for FX effect/transition/look presets (main: src/main/fxPresets.ts). Paths never cross: import/export use
// main-process dialogs. Every reply is `{ ok, reason }` (`canceled: true` when the dialog was closed; `needsConfirm` +
// `conflicts` when import collides with an existing id/name).
import type { FxImportConflict, FxPreset } from '../shared/montage/fxPresets'

type Invoke = (channel: string, ...args: unknown[]) => Promise<unknown>

export type FxPresetFail = {
  ok: false
  reason: string
  canceled?: true
  needsConfirm?: true
  conflicts?: FxImportConflict[]
  preset?: FxPreset
}
export type FxPresetList = { ok: true; state: 'ok' | 'new' | 'damaged' | 'locked'; presets: FxPreset[] } | FxPresetFail
export type FxPresetSaved = { ok: true; preset?: FxPreset } | FxPresetFail
export type FxPresetDone = { ok: true } | FxPresetFail

export function fxPresetBridge(invoke: Invoke) {
  return {
    list: (): Promise<FxPresetList> => invoke('fxPresets:list') as Promise<FxPresetList>,
    save: (preset: Omit<FxPreset, 'id'> & { id?: string }): Promise<FxPresetSaved> =>
      invoke('fxPresets:save', preset) as Promise<FxPresetSaved>,
    rename: (id: string, name: string): Promise<FxPresetDone> => invoke('fxPresets:rename', id, name) as Promise<FxPresetDone>,
    remove: (id: string): Promise<FxPresetDone> => invoke('fxPresets:delete', id) as Promise<FxPresetDone>,
    /**
     * Opens a file dialog (or applies a previously previewed preset). Without `confirm`, id/name collisions return
     * `needsConfirm` + `conflicts` and do not write. With `confirm: true`, pass `replaceId` to overwrite or omit it to
     * keep both (fresh id). Cross-profile share is only via this explicit export/import.
     */
    importFile: (opts?: { confirm?: boolean; replaceId?: string; preset?: FxPreset }): Promise<FxPresetSaved> =>
      invoke('fxPresets:import', opts) as Promise<FxPresetSaved>,
    exportFile: (id: string): Promise<FxPresetDone> => invoke('fxPresets:export', id) as Promise<FxPresetDone>
  }
}
