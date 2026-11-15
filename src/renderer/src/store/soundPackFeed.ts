/**
 * Sound-pack Loop browser feed (REACH-03). IPC lives here so Music views stay off window.api.
 */
import type { LoopEntry } from '../../../shared/music/loopBrowser'

export async function fetchInstalledPackLoops(): Promise<LoopEntry[]> {
  try {
    const r = await window.api.soundPacks.listLoops()
    return r.ok ? (r.loops as LoopEntry[]) : []
  } catch {
    return []
  }
}

/** Subscribe to pack job progress that should refresh the Loop browser feed. */
export function onSoundPackFeedChange(cb: () => void): () => void {
  return window.api.soundPacks.onProgress((p) => {
    if (p.phase === 'done' || p.phase === 'failed' || p.phase === 'removing') cb()
  })
}
