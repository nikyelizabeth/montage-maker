/**
 * MIX-v3-sends-inserts (Mixer V3.2 Top-30 item 11; boards MixerV3.png, MixerV3-inspector.png): the strip's send rows on a
 * standard-width Mix page strip. Each real send shows its destination, its level as a number and a Pre / Post toggle above
 * its level bar. The row opens that send's level in the effects dialog (the one send editor, one undo step per move); the
 * Pre / Post toggle is ONE `setSend` command (one undo step), refused with the model's reason on a locked strip. Narrow and
 * docked strips keep the plain bars (Mixer.tsx SendArea). Display + existing commands only: no new audio behaviour.
 */
import type { MusicCommand, MusicSend } from '../../../../shared/music/model'
import { SEND_BAR_FLOOR_DB, SEND_SLOTS } from '../../../../shared/mixerView'
import { dbLabel } from '../../../../shared/musicUi'
import { Button } from '../../ui'

export interface SendRowView { key: string; send: MusicSend; name: string; db: string; post: boolean; fill: number }
export type SendRowSlot = SendRowView | { key: 'more'; more: number; names: string[] } | null

/** One row per real send (destination name, level text, pre/post, bar fill 0..1 from -60..0 dB). */
export function sendRowsView(sends: readonly MusicSend[] | undefined, nameOf: (id: string) => string): SendRowView[] {
  return (sends ?? []).map((s) => ({
    key: s.id, send: s, name: nameOf(s.to), db: dbLabel(s.level), post: s.post,
    fill: Math.max(0, Math.min(1, (s.level - SEND_BAR_FLOOR_DB) / -SEND_BAR_FLOOR_DB))
  }))
}

/** Always SEND_SLOTS rows (strips line up); with more sends the last row is "+n" naming the folded ones. */
export function sendRowSlots(rows: readonly SendRowView[]): SendRowSlot[] {
  const out: SendRowSlot[] = rows.slice(0, SEND_SLOTS)
  if (rows.length > SEND_SLOTS) {
    const folded = rows.slice(SEND_SLOTS - 1)
    out[SEND_SLOTS - 1] = { key: 'more', more: folded.length, names: folded.map((r) => r.name) }
  }
  while (out.length < SEND_SLOTS) out.push(null)
  return out
}

/** The Pre / Post flip of one send: the same `setSend` the effects dialog sends (one undo step). */
export function prePostCommand(trackId: string, send: MusicSend): MusicCommand {
  return { op: 'setSend', trackId, send: { ...send, post: !send.post } }
}

/** The detailed send rows of one strip (standard width). `run` sends a command and shows a refusal. */
export function StripSendRows({ trackId, trackName, rows, locked, onOpen, run }: {
  trackId: string; trackName: string; rows: readonly SendRowView[]; locked: boolean
  onOpen: (sendKey: string | null) => void; run: (cmd: MusicCommand) => void
}): React.JSX.Element {
  return (
    <>
      {sendRowSlots(rows).map((r, i) => !r ? (
        <span key={`empty${i}`} className="mx-send mx-slot-empty" aria-hidden="true" />
      ) : 'more' in r ? (
        <Button kind="ghost" key="more" className="mx-sendmore mx-send-more" data-testid="mixer-sendmore" aria-label={`${r.more} more sends of ${trackName}`} title={`Sends to ${r.names.join(', ')}`} onClick={() => onOpen(null)}>+{r.more} more</Button>
      ) : (
        <div key={r.key} className={`mx-send${r.post ? '' : ' is-pre'}`} data-testid="mixer-send" data-send-id={r.key} data-post={r.post}>
          <Button kind="ghost" className="mx-send-open" data-testid="mixer-send-open"
            aria-label={`Send from ${trackName} to ${r.name}: ${r.db} dB, ${r.post ? 'post' : 'pre'}-fader`} title={`Send to ${r.name}: ${r.db} dB ${r.post ? 'post' : 'pre'}-fader — click for its level`}
            onClick={() => onOpen(r.key)}>
            <span className="mx-send-dest">{r.name}</span>
            <span className="mx-send-db">{r.db}</span>
          </Button>
          <div className="mx-send-line">
            <Button kind="ghost" className="mx-send-pp" data-testid="mixer-send-prepost" disabled={locked}
              aria-label={`${r.post ? 'Post' : 'Pre'}-fader send from ${trackName} to ${r.name}`}
              title={locked ? `${trackName} is locked: unlock it to change its sends` : r.post ? 'Post-fader (follows the fader): click for pre-fader' : 'Pre-fader (cue-safe): click for post-fader'}
              onClick={() => run(prePostCommand(trackId, r.send))}>
              {r.post ? 'Post' : 'Pre'}
            </Button>
            <span className="mx-sendbar" aria-hidden="true"><i style={{ width: `${Math.round(r.fill * 100)}%` }} /></span>
          </div>
        </div>
      ))}
    </>
  )
}
