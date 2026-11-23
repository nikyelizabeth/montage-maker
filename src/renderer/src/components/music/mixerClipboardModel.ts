/**
 * MIX-v3-customize-clipboard (Mixer V3.2 items 322-323): pure model for the strip settings clipboard and Paste special.
 * No React, no DOM, no engine. Copy takes the settings of one strip; paste writes the chosen parts onto other strips as ONE
 * `batch` command (one undo step). Every part is tried against the real music model first: a part that a target cannot take
 * (a locked strip, a type without sends, an output that would loop, ...) is left out for that strip and listed with the reason.
 * The strip note is never copied (it is private text). Hosted plug-in state and automation are not pasted yet (`LATER_PARTS`).
 */
import { applyMusicCommand, type MusicCommand, type MusicSection, type MusicTrack } from '../../../../shared/music/model'
import type { MusicInsert } from '../../../../shared/audioInserts'

export const PASTE_PARTS = ['volume', 'pan', 'trim', 'inserts', 'sends', 'output', 'look'] as const
export type PastePart = (typeof PASTE_PARTS)[number]

export const PART_LABEL: Record<PastePart, string> = {
  volume: 'Volume',
  pan: 'Pan',
  trim: 'Input trim & polarity',
  inserts: 'Built-in effects',
  sends: 'Sends',
  output: 'Output',
  look: 'Colour & icon',
}

/** Shown in Paste special as disabled rows with a truthful reason (not clickable). */
export const LATER_PARTS: readonly { label: string; title: string }[] = [
  { label: 'Plug-ins', title: 'Pasting hosted plug-ins and their state is not built yet; open the strip’s effects to add plug-ins' },
  { label: 'Automation', title: 'Pasting automation lanes is not built yet' },
]

export interface StripClipboard {
  /** Track id of the strip the settings came from (pasting onto it again is skipped). */
  from: string
  fromName: string
  gainDb: number
  pan: number
  inputTrimDb: number
  invert: boolean
  inserts: MusicInsert[]
  sends: Array<{ to: string; level: number; post: boolean }>
  output: string
  color: string | null
  icon: string | null
}

const MASTER = 'master'

/** The settings of one strip (deep copies; the note is never taken). */
export function copyStrip(t: MusicTrack): StripClipboard {
  return {
    from: t.id,
    fromName: t.name,
    gainDb: t.gainDb,
    pan: t.pan,
    inputTrimDb: typeof t.inputTrimDb === 'number' ? t.inputTrimDb : 0,
    invert: t.invert === true,
    inserts: structuredClone(t.inserts ?? []),
    sends: (t.sends ?? []).map((s) => ({ to: s.to, level: s.level, post: s.post })),
    output: t.output?.to ?? MASTER,
    color: t.color ?? null,
    icon: t.icon ?? null,
  }
}

/** The commands that write one part of `clip` onto `target`. Empty when there is nothing to write. */
export function partCommands(clip: StripClipboard, target: MusicTrack, part: PastePart, newId: () => string): MusicCommand[] {
  const id = target.id
  switch (part) {
    case 'volume': return [{ op: 'setTrack', id, gainDb: clip.gainDb }]
    case 'pan': return [{ op: 'setTrack', id, pan: clip.pan }]
    case 'trim': return [{ op: 'setTrack', id, inputTrimDb: clip.inputTrimDb, invert: clip.invert }]
    case 'inserts': return [{ op: 'setInserts', target: id, inserts: clip.inserts.map((x) => ({ ...structuredClone(x), id: newId() })), label: 'Paste effects' }]
    case 'sends': {
      const cmds: MusicCommand[] = (target.sends ?? []).map((s) => ({ op: 'removeSend', trackId: id, sendId: s.id }))
      // A return never sends to itself; that one send is left out, the rest still paste.
      for (const s of clip.sends) if (s.to !== id) cmds.push({ op: 'setSend', trackId: id, send: { id: newId(), to: s.to, level: s.level, post: s.post } })
      return cmds
    }
    case 'output': return [{ op: 'setOutput', id, to: clip.output }]
    case 'look': return [{ op: 'setTrack', id, color: clip.color, icon: clip.icon }]
  }
}

export interface PasteSkip { id: string; name: string; part: PastePart; reason: string }
export interface PastePlan {
  /** One batch command (one undo step), or null when nothing can be pasted. */
  command: MusicCommand | null
  /** Strips that received at least one part. */
  pasted: string[]
  skipped: PasteSkip[]
}

/**
 * Plans a paste of `parts` from `clip` onto `targets` (track ids, in order). The source strip and ids that are not tracks are
 * ignored. Each part is applied to a working copy; a refused part is skipped for that strip only.
 */
export function pastePlan(s: MusicSection, clip: StripClipboard, targets: readonly string[], parts: ReadonlySet<PastePart>, newId: () => string): PastePlan {
  let work = s
  const commands: MusicCommand[] = []
  const pasted: string[] = []
  const skipped: PasteSkip[] = []
  for (const tid of targets) {
    if (tid === clip.from) continue
    let any = false
    for (const part of PASTE_PARTS) {
      if (!parts.has(part)) continue
      const t = work.tracks.find((x) => x.id === tid)
      if (!t) break
      const cmds = partCommands(clip, t, part, newId)
      if (cmds.length === 0) continue
      const r = applyMusicCommand(work, cmds.length === 1 ? cmds[0] : { op: 'batch', label: 'Paste', commands: cmds })
      if (!r.ok) {
        skipped.push({ id: tid, name: t.name, part, reason: r.reason })
        continue
      }
      work = r.section
      commands.push(...cmds)
      any = true
    }
    if (any) pasted.push(tid)
  }
  if (commands.length === 0) return { command: null, pasted, skipped }
  const label = pasted.length === 1 ? 'Paste strip settings' : `Paste strip settings to ${pasted.length} strips`
  return { command: { op: 'batch', label, commands }, pasted, skipped }
}

/** Short words for a skip ("Snare: Sends (a send would make a loop)"). Track names are shown; notes never are. */
export function skipLine(k: PasteSkip): string {
  return `${k.name}: ${PART_LABEL[k.part]} (${k.reason})`
}
