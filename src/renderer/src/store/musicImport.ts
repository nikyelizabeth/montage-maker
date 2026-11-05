import { emptyMusicSection, readMusic, type MusicSource } from '../../../shared/music/model'
import { nextAudioTrackName, pickImportTrack } from '../../../shared/music/importTarget'
import { sourcesOf } from '../../../shared/music/sources'
import { librarySnapshot } from './library'
import { musicPlayhead } from './musicTransport'
import { musicCommand } from './musicEdits'
import * as store from './project'

/**
 * Import audio into the Music Studio (DAW-B7d3d). Files are referenced, never copied: the main process probes each one
 * (`audio:playback:import`), the result goes into `music.sources` and an `addClip` places it at the playhead on the first audio
 * track (one is added when there is none). Nothing is written to `project.media` or `project.audio`.
 */
type ImportReply = {
  ok?: boolean
  error?: string
  items?: { ref: string; name: string; duration: number; lengthSamples: number; channels: number; sourceRate: number | null; start: number }[]
  skipped?: { ref: string; error: string }[]
}

const newId = (): string => crypto.randomUUID()

/** Adds the files at `refs` (local paths or `mmlib:` references). Returns a message for the user (success or why not). */
export async function importAudioRefs(refs: string[]): Promise<string> {
  if (!refs.length) return ''
  const read = readMusic(store.getState().project.music)
  if (read.status !== 'ok' && read.status !== 'absent') return read.notice
  const sampleRate = read.status === 'ok' ? read.section.sampleRate : emptyMusicSection().sampleRate
  const reply = (await window.api.audio.playback.importRefs({ refs, playhead: musicPlayhead(), sampleRate })) as ImportReply | undefined
  if (!reply || reply.ok === false) return reply?.error ?? 'The audio engine did not answer.'
  const items = reply.items ?? []
  const problems = (reply.skipped ?? []).map((s) => s.error)
  let added = 0
  for (const it of items) {
    // Re-read each time: earlier commands changed the section.
    const cur = readMusic(store.getState().project.music)
    const section = cur.status === 'ok' ? cur.section : null
    let track = pickImportTrack(section, it.start, it.lengthSamples)
    if (!track) {
      const id = newId()
      const name = nextAudioTrackName(section)
      const why = musicCommand({ op: 'addTrack', id, name })
      if (why) {
        problems.push(why)
        continue
      }
      track = { id, type: 'audio', name, gainDb: 0, pan: 0, mute: false, solo: false, clips: [] }
    }
    const existing = sourcesOf(store.getState().project.music).find((s) => s.ref === it.ref)
    const source: MusicSource = existing ?? { id: newId(), ref: it.ref, name: it.name, duration: it.duration, channels: it.channels, sampleRate: it.sourceRate ?? sampleRate }
    const why = musicCommand({ op: 'addClip', trackId: track.id, source, clip: { id: newId(), media: { kind: 'music', id: source.id }, length: it.lengthSamples, start: it.start } })
    if (why) problems.push(why)
    else added += 1
  }
  if (!added) return problems[0] ?? 'Nothing was added.'
  return `Added ${added} audio ${added === 1 ? 'clip' : 'clips'}.${problems.length ? ` ${problems.length} could not be added: ${problems[0]}` : ''}`
}

/** The "Add audio…" command: a file dialog (audio only), then the import. */
export async function pickAndImportAudio(): Promise<string> {
  const files = await window.api.pickFiles('audio')
  return importAudioRefs(files)
}

/** Library items (by id) that can be used as audio: sound files, or videos with a sound track; their stored reference (`mmlib:` when protected). */
export function libraryAudioRefs(ids: string[]): string[] {
  const at = new Map((librarySnapshot()?.assets ?? []).map((a) => [a.id, a]))
  return ids.flatMap((id) => {
    const a = at.get(id)
    return a?.src && (a.kind === 'audio' || a.hasAudio) ? [a.src] : []
  })
}
