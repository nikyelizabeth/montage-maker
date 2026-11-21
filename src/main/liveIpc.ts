/**
 * Live Studio IPC surface (LIVE-scenes-sources-ui cp1). Electron-free: returns a channel -> handler map that `index.ts` registers
 * through its guarded `handle` (locked app / decoy rules apply there). Dark behind `enabled()`: every channel refuses while the
 * `liveStudio` flag is off. Program record goes through `startLiveProgram` over the SHARED CaptureController (no second pipeline)
 * and never starts without `userInitiated === true`. The renderer never names a path: the scene set lives in the profile folder.
 */
import type { CaptureController } from './captureController'
import { startLiveProgram } from './liveRecord'
import { cleanLiveSources, validateLiveSceneSet, type LiveSceneSet } from '../shared/live/scene'

export interface LiveIpcDeps {
  controller: CaptureController
  enabled: () => boolean
  /** Reads the stored scene set (null = none yet). Real storage lives in index.ts. */
  load: () => Promise<unknown | null>
  save: (set: LiveSceneSet) => Promise<void>
}

type Fn = (e: unknown, ...args: unknown[]) => unknown

export const LIVE_CHANNELS = ['live:scenes-load', 'live:scenes-save', 'live:program-start', 'live:program-stop'] as const

export const LIVE_MAX_JSON_BYTES = 256 * 1024
const NOT_AVAILABLE = 'Live Studio is not available.'

/** Empty set shown the first time: no sources, no scenes. */
export const emptyLiveSceneSet = (): LiveSceneSet => ({ sources: [], scenes: [] })

/** Structural check on data from the renderer/disk before the model validator runs. Returns a clean copy or an error. */
export function parseLiveSceneSet(raw: unknown): { set: LiveSceneSet; error: null } | { set: null; error: string } {
  if (!raw || typeof raw !== 'object') return { set: null, error: 'Invalid scene set.' }
  const o = raw as Record<string, unknown>
  if (!Array.isArray(o['sources']) || !Array.isArray(o['scenes'])) return { set: null, error: 'Invalid scene set.' }
  let size = 0
  try { size = JSON.stringify(raw).length } catch { return { set: null, error: 'Invalid scene set.' } }
  if (size > LIVE_MAX_JSON_BYTES) return { set: null, error: 'The scene set is too large.' }
  const set = JSON.parse(JSON.stringify(raw)) as LiveSceneSet
  set.sources = cleanLiveSources(set.sources)
  const bad = validateLiveSceneSet(set)
  return bad ? { set: null, error: bad } : { set, error: null }
}

export function createLiveHandlers(d: LiveIpcDeps): Record<(typeof LIVE_CHANNELS)[number], Fn> {
  const gate = (): void => { if (!d.enabled()) throw new Error(NOT_AVAILABLE) }
  const view = () => ({ session: d.controller.state, indicator: d.controller.indicator, captureId: d.controller.captureId })
  return {
    'live:scenes-load': async () => {
      gate()
      const stored = await d.load()
      if (stored === null || stored === undefined) return emptyLiveSceneSet()
      const parsed = parseLiveSceneSet(stored)
      // A damaged file never blocks Live: start empty, leave the file for the person to recover.
      return parsed.set ?? emptyLiveSceneSet()
    },
    'live:scenes-save': async (_e, raw: unknown, userInitiated: unknown) => {
      gate()
      if (userInitiated !== true) throw new Error('Invalid request.')
      const parsed = parseLiveSceneSet(raw)
      if (parsed.error !== null) return { ok: false as const, error: parsed.error }
      await d.save(parsed.set)
      return { ok: true as const }
    },
    'live:program-start': async (_e, raw: unknown, sceneId: unknown, userInitiated: unknown) => {
      gate()
      if (userInitiated !== true) return { ...view(), error: 'Start the program with the Record button.' }
      const parsed = parseLiveSceneSet(raw)
      if (parsed.error !== null) return { ...view(), error: parsed.error }
      const r = await startLiveProgram(d.controller, parsed.set, true, { enabled: d.enabled }, typeof sceneId === 'string' ? sceneId : undefined)
      return { ...view(), error: r.error }
    },
    'live:program-stop': async () => {
      gate()
      const journal = await d.controller.stop()
      return { ...view(), journal }
    }
  }
}
