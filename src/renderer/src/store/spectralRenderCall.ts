import type { MusicSection } from '../../../shared/music/model'
import { sectionRefs } from '../../../shared/audioPlayback'
import type { RepairedAudio } from '../../../shared/music/spectralCommands'

export interface SpectralRenderReply { ok?: boolean; error?: string; stale?: boolean; made?: RepairedAudio }

/** Asks main to render the repaired copy of a clip (audio:spectral:render). Main re-reads and hashes the real source; the renderer sends only ids. */
export async function requestSpectralRender(section: MusicSection, trackId: string, clipId: string): Promise<SpectralRenderReply | undefined> {
  return (await window.api.audio.spectralRender(section, trackId, clipId, sectionRefs(section))) as SpectralRenderReply | undefined
}
