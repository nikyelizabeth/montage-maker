/**
 * Labs strip-silence peaks loader (control plane). Same IPC as ClipWave
 * (`audio:playback:peaks`); lives in store/ so Arrangement (view) does not
 * grow the UI-layer IPC ratchet. Protected peaks stay in-memory decoded only.
 */
import type { MusicSection } from '../../../shared/music/model'
import { resolveAudioClips, type ClipPeaksInput } from '../../../shared/music/stripSilence'

export async function loadStripSilenceInputs(
  section: MusicSection,
  clipIds: readonly string[]
): Promise<ClipPeaksInput[]> {
  const resolved = resolveAudioClips(section, clipIds)
  const sources = new Map((section.sources ?? []).map((s) => [s.id, s]))
  const out: ClipPeaksInput[] = []
  for (const { trackId, clip } of resolved) {
    const src = clip.media.kind === 'music' ? sources.get(clip.media.id) : undefined
    let peaks: Int16Array = new Int16Array(0)
    let blockFrames = 0
    if (src) {
      try {
        const r = (await window.api.audio.playback.peaks(
          src.ref,
          src.id,
          Math.min(8, Math.max(1, src.channels)),
          section.sampleRate
        )) as { ok?: boolean; blockFrames?: number; data?: unknown } | undefined
        if (r && r.ok !== false && typeof r.blockFrames === 'number' && r.data) {
          blockFrames = r.blockFrames
          peaks = r.data instanceof Int16Array ? r.data : new Int16Array(r.data as ArrayLike<number>)
        }
      } catch {
        /* empty peaks — dialog shows why Apply is disabled */
      }
    }
    out.push({ clip, trackId, peaks, blockFrames })
  }
  return out
}
