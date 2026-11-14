import { useRef, useState } from 'react'
import { readMusic } from '../../../../shared/music/model'
import { sectionRefs } from '../../../../shared/audioPlayback'
import { derivedCommands, planDerived, type DerivedOp, type MadeAudio } from '../../../../shared/music/derivedAudio'
import { musicCommand } from '../../store/musicEdits'
import { getDocumentSerial, getState } from '../../store/project'
import { Button } from '../../ui/Button'

type Reply = { ok?: boolean; error?: string; made?: MadeAudio } | undefined

const WHAT: Record<DerivedOp, { label: string; title: string }> = {
  reverse: { label: 'Reverse', title: 'Make a reversed copy of this clip as new audio; the original file is kept and undo brings the clip back' },
  consolidate: { label: 'Consolidate', title: 'Merge the selected clips of this track into one new audio clip; the original files are kept and undo brings the clips back' },
  bounce: { label: 'Bounce to new track', title: 'Render the selected clips through their track onto a new track; the originals stay' }
}

/**
 * Reverse / Consolidate / Bounce for the selected audio clips (DAW-CARRY-4). Main renders the audio with the offline engine into a
 * NEW file (encrypted for a protected profile); this applies `derivedCommands` as ONE undo step. If the project changed while the
 * audio was being made, nothing is applied. Cancel and progress are in the Jobs list.
 */
export function DerivedAudioActions({ clipIds, onError }: { clipIds: string[]; onError: (message: string) => void }): React.JSX.Element {
  const [busy, setBusy] = useState<DerivedOp | null>(null)
  const running = useRef(false)
  const run = async (op: DerivedOp): Promise<void> => {
    if (running.current) return
    running.current = true
    setBusy(op)
    onError('')
    try {
      const before = readMusic(getState().project.music)
      if (before.status !== 'ok') { onError('This project has no editable music section.'); return }
      const planned = planDerived(before.section, op, clipIds)
      if (!planned.ok) { onError(planned.reason); return }
      const serial = getDocumentSerial()
      const reply = (await window.api.audio.derive.clips(before.section, op, clipIds, sectionRefs(planned.plan.renderSection))) as Reply
      if (!reply?.ok || !reply.made) { onError(reply?.error ?? 'The audio could not be made.'); return }
      const now = readMusic(getState().project.music)
      if (serial !== getDocumentSerial() || now.status !== 'ok') { onError('The project changed while the audio was being made. Nothing was changed.'); return }
      const again = planDerived(now.section, op, clipIds)
      if (!again.ok || again.plan.startSample !== planned.plan.startSample || again.plan.lengthSamples !== planned.plan.lengthSamples) {
        onError('The clips changed while the audio was being made. Nothing was changed.')
        return
      }
      const cmd = derivedCommands(now.section, again.plan, reply.made)
      if ('reason' in cmd) { onError(cmd.reason); return }
      onError(musicCommand(cmd) ?? '')
    } catch (e) {
      onError(e instanceof Error ? e.message : 'The audio could not be made.')
    } finally {
      running.current = false
      setBusy(null)
    }
  }
  const ops: DerivedOp[] = ['reverse', 'consolidate', 'bounce']
  return (
    <div className="inspector-actions" data-testid="derived-audio-actions">
      {ops.map((op) => (
        <Button key={op} data-testid={`derive-${op}`} disabled={busy !== null || clipIds.length < 1 || (op === 'reverse' && clipIds.length !== 1)} title={WHAT[op].title} onClick={() => void run(op)}>
          {WHAT[op].label}
        </Button>
      ))}
      {busy && <span role="status" className="muted small">Making audio… (Activity shows progress and Cancel)</span>}
    </div>
  )
}
