import type { MutableRefObject } from 'react'
import { EMPTY_STATE_COMMANDS } from '../../../shared/emptyStates'
import type { InspectorPrefs } from '../../../shared/inspector'
import type { PerformanceSettings } from '../../../shared/perf'
import type { AppSettings } from '../../../shared/types'
import * as store from '../store/project'
import { runCommand } from '../store/commands'
import { openSplitFile } from '../store/split'
import { cancelScan } from '../store/scanControl'
import type { LibraryPicker } from './LibraryView'
import type { AssetView } from '../../../shared/library'
import type { View } from './viewTypes'

type ScanRef = MutableRefObject<{ id: number; newIds: string[]; newAudio?: string[]; target?: unknown }>

type PanelAddStart = { ids?: string[]; assets?: AssetView[] }

export type DetachedUiDeps = {
  importPaths: (paths: string[], recursive?: boolean) => Promise<void>
  setAssign: (req: { ids: string[]; title: string }) => void
  openPanelAdd: (panel: number, start?: PanelAddStart) => void
  startRelink: (ids: string[]) => Promise<void>
  setPicker: (p: LibraryPicker | null) => void
  addAssets: (assets: AssetView[], as?: 'media' | 'music' | 'auto') => void
  scanRef: ScanRef
  setRendering: (v: false | { details: boolean }) => void
  patchSettings: (patch: Partial<AppSettings>) => void
  applyPerformance: (p: PerformanceSettings) => void
  useJobOutputs: (id: string) => Promise<void>
  addJobOutputs: (id: string) => Promise<void>
  setShowPerf: (v: boolean) => void
  openPage: (page: View) => void
  setUi: (fn: (ui: AppSettings['ui']) => AppSettings['ui']) => void
}

/** Pop-out windows call back into the editor (D3.6). */
export function runDetachedUiCommand(name: string, args: unknown, d: DetachedUiDeps): void {
  const a = (args ?? {}) as Record<string, unknown>
  const ids = Array.isArray(args) ? (args as string[]) : []
  switch (name) {
    case 'import':
      void d.importPaths(a['paths'] as string[], a['recursive'] !== false)
      break
    case 'assign':
      d.setAssign({ ids, title: `Assign ${ids.length.toLocaleString()} items to panels` })
      break
    case 'addToPanel':
      d.openPanelAdd(a['panel'] as number, a['ids'] ? { ids: a['ids'] as string[] } : {})
      break
    case 'relink':
      void d.startRelink(ids)
      break
    case 'fromLibrary':
      d.setPicker(
        args === 'music'
          ? {
              title: 'Add to music',
              multiple: true,
              accept: (x) => !!x.src && (x.kind === 'audio' || (x.kind === 'video' && !!x.hasAudio)),
              onPick: (assets) => {
                d.setPicker(null)
                d.addAssets(assets, 'music')
              },
              onCancel: () => d.setPicker(null)
            }
          : {
              title: 'Add to project',
              multiple: true,
              accept: (x) => x.kind !== 'audio' && !!x.src,
              onPick: (assets) => {
                d.setPicker(null)
                d.addAssets(assets, 'media')
              },
              onCancel: () => d.setPicker(null)
            }
      )
      break
    case 'command':
      if (typeof args === 'string' && EMPTY_STATE_COMMANDS.includes(args)) void runCommand(args)
      break
    case 'cancelScan':
      if (d.scanRef.current.id > 0) cancelScan(d.scanRef.current.id)
      break
    case 'reroll':
      if (store.getState().project.arrangement.edited && !window.confirm('The timeline has hand edits. Reshuffling replaces them (Undo brings them back). Reshuffle anyway?')) break
      store.regenerate('Reshuffle panels', true)
      break
    case 'export':
      d.setRendering({ details: false })
      break
    case 'performance':
      d.applyPerformance(args as PerformanceSettings)
      break
    case 'jobOutputs':
      if (a['use'] === true) void d.useJobOutputs(a['id'] as string)
      else void d.addJobOutputs(a['id'] as string)
      break
    case 'openPerformance':
      d.setShowPerf(true)
      break
    case 'openSplit':
      d.openPage('split')
      void openSplitFile(args as string)
      break
    case 'inspector':
      d.setUi((u) => ({ ...u, inspector: args as InspectorPrefs }))
      break
    case 'presets': {
      const list = a['list'] as never[]
      if (a['kind'] === 'layout') d.patchSettings({ layoutPresets: list })
      else if (a['kind'] === 'layer') d.patchSettings({ layerPresets: list })
      else if (a['kind'] === 'text') d.patchSettings({ textPresets: list })
      else if (a['kind'] === 'filter') d.patchSettings({ filterPresets: list })
      break
    }
  }
}
