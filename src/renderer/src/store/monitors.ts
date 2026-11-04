import { useSyncExternalStore } from 'react'
import { monitorMedia, type MonitorMedia, type MonitorRef } from '../../../shared/monitors'
import { isProtectedPath } from '../../../shared/library'
import { panelProxyKey } from '../../../shared/panelProxy'
import { mediaUrl } from '../util'
import { activePreview } from '../preview/active'
import { needsProxy, type PreviewEngine } from '../preview/engine'
import { librarySnapshot } from './library'
import * as store from './project'

/**
 * Editor side of the panel monitors (D3.5). The editor owns the clock and the staged media: while a monitor is open it
 * sends the playhead (time, playing) whenever the preview reports it, and the url each used media file may be loaded
 * from (its own preview copy, or the file, subject to the protected-media rule in `shared/monitors.ts`). Monitors never
 * ask for proxies themselves and have no audio.
 */
let open: readonly string[] = []
const listeners = new Set<() => void>()

/** The media urls for everything the arrangement uses, as monitors may load them. */
export function mediaForMonitors(engine: PreviewEngine | null): Record<string, MonitorMedia> {
  const p = store.getState().project
  const used = new Set<string>()
  for (const s of p.arrangement.scenes) for (const x of s.panels) for (const c of x.clips) if (c.sourceId) used.add(c.sourceId)
  // Fails closed: with no Library snapshot (not read yet, or locked) protected media is treated as strict.
  const snap = librarySnapshot()
  const strict = snap ? !!snap.strict : true
  const out: Record<string, MonitorMedia> = {}
  for (const m of p.media) {
    if (!used.has(m.id) || m.missing) continue
    out[m.path] = monitorMedia({
      protectedPath: isProtectedPath(m.path),
      needsProxy: needsProxy(m),
      strict,
      proxy: engine ? engine.proxyUrl(panelProxyKey(m)) : undefined,
      direct: mediaUrl(m.path)
    })
  }
  return out
}

/** Starts feeding the open monitors; returns the stop function. `resend` pushes everything again (a monitor just opened). */
export function startMonitorFeed(): { stop: () => void; resend: () => void } {
  const api = window.api.monitor
  let engine: PreviewEngine | null = null
  let offEngine: (() => void) | null = null
  let lastMedia = ''
  const follow = (): void => {
    const e = activePreview()
    if (e === engine) return
    offEngine?.()
    engine = e
    offEngine = e ? e.subscribe((s) => open.length && api.publish({ kind: 'clock', time: s.time, duration: s.duration, playing: s.playing })) : null
  }
  const sendMedia = (force: boolean): void => {
    const media = mediaForMonitors(engine)
    const sig = JSON.stringify(media)
    if (!force && sig === lastMedia) return
    lastMedia = sig
    api.publish({ kind: 'media', media })
  }
  const resend = (): void => {
    if (!open.length) return
    follow()
    if (engine) {
      const s = engine.getState()
      api.publish({ kind: 'clock', time: engine.now(), duration: s.duration, playing: s.playing })
    }
    sendMedia(true)
  }
  const set = (ids: string[]): void => {
    open = ids
    for (const l of listeners) l()
    resend()
  }
  void api.state().then(set)
  const offState = api.onState(set)
  // Preview copies become ready and the project changes without a message of their own: look twice a second.
  const timer = setInterval(() => {
    if (!open.length) return
    follow()
    sendMedia(false)
  }, 500)
  return {
    resend,
    stop: () => {
      offState()
      offEngine?.()
      clearInterval(timer)
    }
  }
}

export function useOpenMonitors(): readonly string[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => void listeners.delete(l)
    },
    () => open
  )
}

/**
 * Opens (or focuses) the monitor of a panel. At the limit the user may close one to make room (`describe` names a
 * monitor id for the question).
 */
export async function openPanelMonitor(ref: MonitorRef, describe: (id: string) => string): Promise<void> {
  const r = await window.api.monitor.open(ref)
  if (r.result !== 'full') return
  const oldest = r.open[0]
  if (!oldest) return
  if (window.confirm(`${r.max} monitor windows are open (the limit). Close the oldest one (${describe(oldest)}) and open this one?`)) await window.api.monitor.open(ref, oldest)
}
