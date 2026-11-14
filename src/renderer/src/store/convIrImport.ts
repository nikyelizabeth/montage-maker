import { irFileProblem, irSourceFromImport, type IrImportReply } from '../../../shared/music/convIr'
import type { MusicSource } from '../../../shared/music/sources'
import { musicPlayhead } from './musicTransport'

/**
 * "Import impulse response…" (convolution reverb): picks one file and imports it through the normal audio import, so a
 * protected project stores it as protected project media. Null = cancelled.
 */
export async function pickImpulseResponse(sources: readonly MusicSource[], sampleRate: number): Promise<{ ok: true; source: MusicSource } | { ok: false; reason: string } | null> {
  const files = await window.api.pickFiles('audio')
  const file = files[0]
  if (!file) return null
  const bad = irFileProblem(file)
  if (bad) return { ok: false, reason: bad }
  const reply = (await window.api.audio.playback.importRefs({ refs: [file], playhead: musicPlayhead(), sampleRate })) as IrImportReply | undefined
  return irSourceFromImport(reply, sources, sampleRate, () => crypto.randomUUID())
}
