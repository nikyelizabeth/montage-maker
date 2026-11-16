/**
 * R12b: offline processes of one audio clip, the window side. Main renders the clip's ORIGINAL audio range through the enabled
 * history steps into a NEW file (encrypted for a protected profile; Jobs shows progress and Cancel); this applies ONE
 * `setClipOffline` command (one undo step). An all-disabled/empty history (Reset) and a history rendered before (cached source)
 * apply without rendering. If the project or the clip changed while the audio was being made, nothing is applied.
 */
import { readMusic } from '../../../shared/music/model'
import { sectionRefs } from '../../../shared/audioPlayback'
import { offlineCommand, planOffline } from '../../../shared/music/clipOffline'
import type { OfflineHistory } from '../../../shared/music/offlineProcess'
import type { MusicSource } from '../../../shared/music/sources'
import { stretchEngineProblem } from './clipStretch'
import { musicCommand } from './musicEdits'
import { getDocumentSerial, getState } from './project'

type Reply = { ok?: boolean; error?: string; made?: { source: MusicSource }; cached?: string; reset?: boolean } | undefined

export type OfflineOutcome = { ok: true; message: string } | { ok: false; problem: string }

const secs = (n: number, rate: number): string => (n / rate).toFixed(3)

export async function applyClipOffline(clipId: string, history: OfflineHistory): Promise<OfflineOutcome> {
  const fail = (problem: string): OfflineOutcome => ({ ok: false, problem })
  try {
    const before = readMusic(getState().project.music)
    if (before.status !== 'ok') return fail('This project has no editable music section.')
    const planned = planOffline(before.section, clipId, history)
    if (!planned.ok) return fail(planned.reason)
    const serial = getDocumentSerial()
    let made: MusicSource | undefined
    if (!planned.plan.reset && !planned.plan.cached) {
      const reply = (await window.api.audio.derive.offline(before.section, clipId, history, sectionRefs(planned.plan.renderSection))) as Reply
      if (!reply?.ok) {
        const err = reply?.error ?? 'The audio could not be processed.'
        return fail(stretchEngineProblem(err)?.replace('stretched', 'processed').replace('Apply stretch', 'Apply') ?? err)
      }
      made = reply.made?.source
      if (!made && !reply.cached && !reply.reset) return fail('The audio could not be processed.')
    }
    const after = readMusic(getState().project.music)
    if (serial !== getDocumentSerial() || after.status !== 'ok') return fail('The project changed while the audio was being made. Nothing was changed.')
    const again = planOffline(after.section, clipId, history)
    if (!again.ok || again.plan.offline.key !== planned.plan.offline.key) return fail('The clip changed while the audio was being made. Nothing was changed.')
    const cmd = offlineCommand(again.plan, made)
    if ('reason' in cmd) return fail(cmd.reason)
    const err = musicCommand(cmd)
    if (err) return fail(err)
    const rate = after.section.sampleRate
    const p = again.plan
    return {
      ok: true,
      message: p.reset
        ? `Back to the original audio: ${secs(p.offline.base.length, rate)} s.`
        : `Processed ${secs(p.offline.base.length, rate)} s → ${secs(p.outputLength, rate)} s${p.cached ? ', reused' : ''}.`
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'The audio could not be processed.'
    return fail(msg)
  }
}
