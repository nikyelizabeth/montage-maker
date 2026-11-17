/**
 * Mixer snapshots / mix versions (MX-8). A snapshot is the mix part of the project at one moment: per strip fader, pan,
 * mute, solo, polarity, input trim, solo-safe, output, sends and built-in inserts; the master fader and master inserts; VCA
 * level / mute / solo. Arrangement data (clips, automation, MIDI) and hosted plugin slots are not part of a mix version.
 *
 *  - Stored as `MusicSection.mixSnapshots` (written only through the `setMixSnapshots` command, validated with
 *    `mixSnapshotStoreProblem` in `mixerSnapshotModel.ts`). A store this build cannot read is kept unchanged, read-only.
 *  - Recall never writes the section directly: it is a batch of the ordinary mixer commands (`setTrack`, `setSend`,
 *    `setOutput`, `setInserts`, `setMaster`, `setVcas`), so it is one undo step and every value goes through the same
 *    validation as a hand edit. Locked strips and strips that cannot take the change are skipped and reported, never forced.
 *  - A/B: two unnamed slots for the whole mix and two per strip. Switching stores the current mix in the active slot and
 *    recalls the other one (an empty slot starts as a copy of the current mix, so the first switch changes nothing).
 * Control plane only: pure functions, no IO.
 */
import type { MusicInsert } from '../audioInserts'
import { applyMusicCommand, type MusicCommand, type MusicOutput, type MusicSection, type MusicSend, type MusicTrack } from './model'
import { MIX_SNAPSHOT_CAPS, readMixSnapshotStore, mixSnapshotStoreProblem, type AbSide, type MixSnapshot, type MixSnapshotStore, type MixState, type StripMix } from './mixerSnapshotModel'
import { readVcas } from './vca'

export * from './mixerSnapshotModel'

/** The section's snapshot store, validated (none or unreadable: an empty store). */
export const readMixSnapshots = (s: MusicSection): MixSnapshotStore => readMixSnapshotStore((s as Record<string, unknown>).mixSnapshots)

/** True when the section holds snapshots this build cannot read (kept as they are; the snapshot list is read-only). */
export function mixSnapshotsUnreadable(s: MusicSection): boolean {
  const raw = (s as Record<string, unknown>).mixSnapshots
  return raw !== undefined && mixSnapshotStoreProblem(raw) !== null
}

// ---- capture -------------------------------------------------------------------------------------------------------

/** Tracks that have a mixer strip (folders only organise tracks). */
const hasStrip = (t: MusicTrack): boolean => t.type !== 'folder'

/** One strip's mix. Values equal to the model default are left out, so two equal mixes capture identically. */
export function captureStrip(t: MusicTrack): StripMix {
  const out: StripMix = { gainDb: t.gainDb, pan: t.pan, mute: t.mute, solo: t.solo }
  if (t.invert) out.invert = true
  if (t.inputTrimDb) out.inputTrimDb = t.inputTrimDb
  if (switchValue(t, 'soloSafe', t.soloSafe) !== switchValue(t, 'soloSafe', undefined)) out.soloSafe = switchValue(t, 'soloSafe', t.soloSafe)
  if (t.sends?.length) out.sends = structuredClone(t.sends)
  out.output = t.output ? structuredClone(t.output) : null
  if (t.inserts?.length) out.inserts = structuredClone(t.inserts)
  return out
}

/** The current mix of the section (a deep copy). */
export function captureMix(s: MusicSection): MixState {
  const tracks: Record<string, StripMix> = {}
  for (const t of s.tracks) if (hasStrip(t)) tracks[t.id] = captureStrip(t)
  const master: MixState['master'] = { gainDb: s.master.gainDb }
  if (s.master.inserts?.length) master.inserts = structuredClone(s.master.inserts)
  const vcas = readVcas(s).map((v) => ({ id: v.id, gainDb: v.gainDb, mute: v.mute, solo: v.solo }))
  return vcas.length ? { tracks, master, vcas } : { tracks, master }
}

// ---- recall --------------------------------------------------------------------------------------------------------

export interface SkippedStrip { id: string; name: string; reason: string }
export interface RecallPlan {
  /** The mixer commands, already checked to apply together (empty = nothing to change or nothing could change). */
  commands: MusicCommand[]
  skipped: SkippedStrip[]
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
const outTo = (o: MusicOutput | null | undefined): string => o?.to ?? 'master'
const MASTER = '@master'
/** Model defaults of the optional switches (solo-safe is on for aux returns when absent). */
const switchValue = (t: MusicTrack, k: 'invert' | 'soloSafe', v: boolean | undefined): boolean => v ?? (k === 'soloSafe' && t.type === 'aux')

function stripCommands(t: MusicTrack, m: StripMix): MusicCommand[] {
  const cmds: MusicCommand[] = []
  const set: Extract<MusicCommand, { op: 'setTrack' }> = { op: 'setTrack', id: t.id }
  if (m.gainDb !== t.gainDb) set.gainDb = m.gainDb
  if (m.pan !== t.pan) set.pan = m.pan
  if (m.mute !== t.mute) set.mute = m.mute
  if (m.solo !== t.solo) set.solo = m.solo
  if ((m.inputTrimDb ?? 0) !== (t.inputTrimDb ?? 0)) set.inputTrimDb = m.inputTrimDb ?? 0
  for (const k of ['invert', 'soloSafe'] as const) {
    const want = switchValue(t, k, m[k])
    if (want !== switchValue(t, k, t[k])) set[k] = want
  }
  if (Object.keys(set).length > 2) cmds.push(set)
  const want = m.output ?? null
  if (outTo(want) !== outTo(t.output) || (want?.matrix && t.output && !same(want.matrix, t.output.matrix))) {
    cmds.push(want?.matrix ? { op: 'setOutput', id: t.id, to: want.to, matrix: structuredClone(want.matrix) } : { op: 'setOutput', id: t.id, to: outTo(want) })
  }
  const wantSends = m.sends ?? []
  for (const s of t.sends ?? []) if (!wantSends.some((x) => x.id === s.id)) cmds.push({ op: 'removeSend', trackId: t.id, sendId: s.id })
  for (const s of wantSends) if (!same(s, t.sends?.find((x) => x.id === s.id))) cmds.push({ op: 'setSend', trackId: t.id, send: structuredClone(s) })
  if (!same(m.inserts ?? [], t.inserts ?? [])) cmds.push({ op: 'setInserts', target: t.id, inserts: structuredClone(m.inserts ?? []), label: 'Recall inserts' })
  return cmds
}

const tryApply = (s: MusicSection, cmd: MusicCommand): MusicSection | string => {
  const r = applyMusicCommand(s, cmd)
  return r.ok ? r.section : r.reason
}

/**
 * Commands that bring the section's mix to `mix`. `only` limits it to one strip (per-strip A/B). The whole set is tried at
 * once; when something is refused (a send to a return that is gone, an output that would loop, ...), each strip's commands
 * are tried one strip at a time and a strip that cannot be recalled is skipped with the reason. Strips the snapshot does not
 * know (added later) are left as they are.
 */
export function recallPlan(s: MusicSection, mix: MixState, only?: string): RecallPlan {
  const skipped: SkippedStrip[] = []
  const groups: Array<{ id: string; name: string; cmds: MusicCommand[] }> = []
  for (const t of s.tracks) {
    if (only !== undefined && t.id !== only) continue
    const m = mix.tracks[t.id]
    if (!m || !hasStrip(t)) continue
    const cmds = stripCommands(t, m)
    if (cmds.length === 0) continue
    if (t.locked) {
      skipped.push({ id: t.id, name: t.name, reason: 'locked' })
      continue
    }
    groups.push({ id: t.id, name: t.name, cmds })
  }
  if (only === undefined) {
    const masterCmds: MusicCommand[] = []
    if (mix.master.gainDb !== s.master.gainDb) masterCmds.push({ op: 'setMaster', gainDb: mix.master.gainDb })
    if (!same(mix.master.inserts ?? [], s.master.inserts ?? [])) masterCmds.push({ op: 'setInserts', target: MASTER, inserts: structuredClone(mix.master.inserts ?? []), label: 'Recall inserts' })
    if (masterCmds.length) groups.push({ id: MASTER, name: 'Master', cmds: masterCmds })
    const cur = readVcas(s)
    if (mix.vcas && cur.length) {
      let changed = false
      const next = cur.map((v) => {
        const w = mix.vcas!.find((x) => x.id === v.id)
        if (!w || (w.gainDb === v.gainDb && w.mute === v.mute && w.solo === v.solo)) return v
        changed = true
        return { ...v, gainDb: w.gainDb, mute: w.mute, solo: w.solo }
      })
      if (changed) groups.push({ id: '@vca', name: 'VCAs', cmds: [{ op: 'setVcas', vcas: next }] })
    }
  }
  const all = groups.flatMap((g) => g.cmds)
  if (all.length === 0) return { commands: [], skipped }
  if (typeof tryApply(s, { op: 'batch', label: 'Recall mix', commands: all }) !== 'string') return { commands: all, skipped }
  let at = s
  const commands: MusicCommand[] = []
  for (const g of groups) {
    const r = tryApply(at, { op: 'batch', label: 'Recall strip', commands: g.cmds })
    if (typeof r === 'string') {
      skipped.push({ id: g.id, name: g.name, reason: r })
      continue
    }
    at = r
    commands.push(...g.cmds)
  }
  return { commands, skipped }
}

// ---- store commands ------------------------------------------------------------------------------------------------

/** The command that writes the store (an empty store removes the key). */
const storeCommand = (store: MixSnapshotStore, label: string): MusicCommand => ({ op: 'setMixSnapshots', store: store.list.length || store.ab || store.strips ? store : null, label })

/** The command to run (one undo step) and the strips it had to skip, or the reason it cannot run. */
export type StoreResult = { ok: true; command: MusicCommand; skipped: SkippedStrip[] } | { ok: false; reason: string }
const ok = (command: MusicCommand, skipped: SkippedStrip[] = []): StoreResult => ({ ok: true, command, skipped })
const refuse = (reason: string): StoreResult => ({ ok: false, reason })
const notWritable = (s: MusicSection): string | null => (mixSnapshotsUnreadable(s) ? 'These mix snapshots were made with another version and cannot be changed here.' : null)
const nameProblem = (nm: string): string | null => (!nm || nm.length > MIX_SNAPSHOT_CAPS.name ? `Give the snapshot a name of 1 to ${MIX_SNAPSHOT_CAPS.name} characters.` : null)

export function saveSnapshotCommand(s: MusicSection, id: string, name: string, at?: string): StoreResult {
  const nm = name.trim()
  const why = notWritable(s) ?? nameProblem(nm)
  if (why) return refuse(why)
  const st = readMixSnapshots(s)
  if (st.list.length >= MIX_SNAPSHOT_CAPS.snapshots) return refuse(`A project holds at most ${MIX_SNAPSHOT_CAPS.snapshots} mix snapshots. Remove one first.`)
  if (st.list.some((x) => x.id === id)) return refuse('A snapshot with this id exists.')
  const snap: MixSnapshot = { id, name: nm, mix: captureMix(s), ...(at ? { at } : {}) }
  return ok(storeCommand({ ...st, list: [...st.list, snap] }, `Save mix "${nm}"`))
}

/** Replaces a snapshot's mix with the current mix (keeps its name and place). */
export function updateSnapshotCommand(s: MusicSection, id: string, at?: string): StoreResult {
  const why = notWritable(s)
  if (why) return refuse(why)
  const st = readMixSnapshots(s)
  const old = st.list.find((x) => x.id === id)
  if (!old) return refuse('That snapshot is gone.')
  return ok(storeCommand({ ...st, list: st.list.map((x) => (x.id === id ? { ...x, mix: captureMix(s), ...(at ? { at } : {}) } : x)) }, `Update mix "${old.name}"`))
}

export function renameSnapshotCommand(s: MusicSection, id: string, name: string): StoreResult {
  const nm = name.trim()
  const why = notWritable(s) ?? nameProblem(nm)
  if (why) return refuse(why)
  const st = readMixSnapshots(s)
  if (!st.list.some((x) => x.id === id)) return refuse('That snapshot is gone.')
  return ok(storeCommand({ ...st, list: st.list.map((x) => (x.id === id ? { ...x, name: nm } : x)) }, 'Rename mix snapshot'))
}

export function removeSnapshotCommand(s: MusicSection, id: string): StoreResult {
  const why = notWritable(s)
  if (why) return refuse(why)
  const st = readMixSnapshots(s)
  const old = st.list.find((x) => x.id === id)
  if (!old) return refuse('That snapshot is gone.')
  return ok(storeCommand({ ...st, list: st.list.filter((x) => x.id !== id) }, `Remove mix "${old.name}"`))
}

export const skippedText = (sk: readonly SkippedStrip[]): string => sk.map((x) => `${x.name} (${x.reason})`).join(', ')

/** Brings the mix to `mix` (one undo step). Used for saved snapshots and imported templates. */
export function recallMixCommand(s: MusicSection, mix: MixState, label: string): StoreResult {
  const plan = recallPlan(s, mix)
  if (plan.commands.length === 0) return refuse(plan.skipped.length ? `Nothing could be recalled: ${skippedText(plan.skipped)}.` : 'The mix already matches.')
  return ok({ op: 'batch', label, commands: plan.commands }, plan.skipped)
}

/** Brings the mix to a saved snapshot (one undo step; the snapshot list does not change). */
export function recallSnapshotCommand(s: MusicSection, id: string): StoreResult {
  const snap = readMixSnapshots(s).list.find((x) => x.id === id)
  if (!snap) return refuse('That snapshot is gone.')
  return recallMixCommand(s, snap.mix, `Recall mix "${snap.name}"`)
}

const otherSide = (x: AbSide): AbSide => (x === 'a' ? 'b' : 'a')

/** Whole-mix A/B: keeps the current mix in the active slot and switches to the other slot's mix (one undo step). */
export function abToggleCommand(s: MusicSection): StoreResult {
  const why = notWritable(s)
  if (why) return refuse(why)
  const st = readMixSnapshots(s)
  const ab = st.ab ?? { active: 'a' as AbSide }
  const to = otherSide(ab.active)
  const now = captureMix(s)
  const target = ab[to] ?? now
  const plan = recallPlan(s, target)
  const next: MixSnapshotStore = { ...st, ab: { ...ab, active: to, [ab.active]: now, [to]: target } }
  return ok({ op: 'batch', label: `Switch to mix ${to.toUpperCase()}`, commands: [...plan.commands, storeCommand(next, '')] }, plan.skipped)
}

/** Per-strip A/B on one track (its fader, pan, switches, output, sends and inserts; one undo step). */
export function stripAbToggleCommand(s: MusicSection, trackId: string): StoreResult {
  const why = notWritable(s)
  if (why) return refuse(why)
  const t = s.tracks.find((x) => x.id === trackId)
  if (!t || !hasStrip(t)) return refuse('That strip is gone.')
  if (t.locked) return refuse(`${t.name} is locked. Unlock the strip to change it.`)
  const st = readMixSnapshots(s)
  const slots = st.strips?.[trackId] ?? { active: 'a' as AbSide }
  const to = otherSide(slots.active)
  const now = captureStrip(t)
  const target = slots[to] ?? now
  const plan = recallPlan(s, { tracks: { [trackId]: target }, master: { gainDb: s.master.gainDb } }, trackId)
  if (plan.skipped.length) return refuse(`${t.name} could not switch: ${plan.skipped[0].reason}.`)
  const next: MixSnapshotStore = { ...st, strips: { ...(st.strips ?? {}), [trackId]: { ...slots, active: to, [slots.active]: now, [to]: target } } }
  return ok({ op: 'batch', label: `Switch ${t.name} to ${to.toUpperCase()}`, commands: [...plan.commands, storeCommand(next, '')] })
}

/** Which A/B slot is active for the whole mix, or for one strip. */
export function abActive(s: MusicSection, trackId?: string): AbSide {
  const st = readMixSnapshots(s)
  return (trackId === undefined ? st.ab?.active : st.strips?.[trackId]?.active) ?? 'a'
}

// ---- diff ----------------------------------------------------------------------------------------------------------

export interface MixChange {
  /** Track id, "@master" or a VCA id. */
  target: string
  /** Strip name shown to the user. */
  name: string
  /** What changes ("Fader", "Pan", "Mute", "Send to Verb", "Inserts", "Output", ...). */
  field: string
  from: string
  to: string
}

const db = (v: number): string => `${v > 0 ? '+' : ''}${(Math.round(v * 10) / 10).toFixed(1)} dB`
const panText = (p: number): string => (Math.abs(p) < 0.005 ? 'C' : `${Math.round(Math.abs(p) * 100)}${p < 0 ? 'L' : 'R'}`)
const onOff = (b: boolean): string => (b ? 'on' : 'off')
const chainText = (c: readonly MusicInsert[] | undefined): string => (c?.length ? c.map((x) => String(x.type) + (x.bypass ? ' (bypassed)' : '')).join(', ') : 'none')
const sendText = (x: MusicSend | undefined): string => (x ? `${db(x.level)} ${x.post ? 'post' : 'pre'}` : 'none')

function stripDiff(out: MixChange[], t: { id: string; name: string; type: string }, nameOf: (id: string) => string, from: StripMix, to: StripMix): void {
  const push = (field: string, a: string, b: string): void => {
    if (a !== b) out.push({ target: t.id, name: t.name, field, from: a, to: b })
  }
  const sw = (k: 'invert' | 'soloSafe', v: boolean | undefined): boolean => v ?? (k === 'soloSafe' && t.type === 'aux')
  push('Fader', db(from.gainDb), db(to.gainDb))
  push('Pan', panText(from.pan), panText(to.pan))
  push('Mute', onOff(from.mute), onOff(to.mute))
  push('Solo', onOff(from.solo), onOff(to.solo))
  push('Polarity', sw('invert', from.invert) ? 'inverted' : 'normal', sw('invert', to.invert) ? 'inverted' : 'normal')
  push('Input trim', db(from.inputTrimDb ?? 0), db(to.inputTrimDb ?? 0))
  push('Solo safe', onOff(sw('soloSafe', from.soloSafe)), onOff(sw('soloSafe', to.soloSafe)))
  push('Output', nameOf(outTo(from.output)), nameOf(outTo(to.output)))
  const ids = new Set([...(from.sends ?? []).map((x) => x.id), ...(to.sends ?? []).map((x) => x.id)])
  for (const sid of ids) {
    const a = from.sends?.find((x) => x.id === sid)
    const b = to.sends?.find((x) => x.id === sid)
    push(`Send to ${nameOf((b ?? a)!.to)}`, sendText(a), sendText(b))
  }
  if (!same(from.inserts ?? [], to.inserts ?? [])) {
    const a = chainText(from.inserts)
    const b = chainText(to.inserts)
    out.push({ target: t.id, name: t.name, field: 'Inserts', from: a, to: a === b ? 'settings changed' : b })
  }
}

/**
 * What changes when going from mix `from` to mix `to` (for "recall snapshot" pass the current mix as `from`). Strips only
 * in `from` are listed as "not in snapshot" (recall leaves them as they are); strips only in `to` as skipped.
 */
export function mixDiff(s: MusicSection, from: MixState, to: MixState): MixChange[] {
  const byId = new Map(s.tracks.map((t) => [t.id, t]))
  const nameOf = (id: string): string => (id === 'master' ? 'Master' : byId.get(id)?.name ?? id)
  const out: MixChange[] = []
  const order = [...new Set([...s.tracks.map((t) => t.id), ...Object.keys(from.tracks), ...Object.keys(to.tracks)])]
  for (const id of order) {
    const a = from.tracks[id]
    const b = to.tracks[id]
    if (!a && !b) continue
    const t = byId.get(id) ?? { id, name: id, type: 'audio' }
    if (!b) out.push({ target: id, name: t.name, field: 'Strip', from: 'present', to: 'not in snapshot' })
    else if (!a) out.push({ target: id, name: t.name, field: 'Strip', from: 'not in this project', to: 'skipped' })
    else stripDiff(out, t, nameOf, a, b)
  }
  if (from.master.gainDb !== to.master.gainDb) out.push({ target: MASTER, name: 'Master', field: 'Fader', from: db(from.master.gainDb), to: db(to.master.gainDb) })
  if (!same(from.master.inserts ?? [], to.master.inserts ?? [])) {
    const a = chainText(from.master.inserts)
    const b = chainText(to.master.inserts)
    out.push({ target: MASTER, name: 'Master', field: 'Inserts', from: a, to: a === b ? 'settings changed' : b })
  }
  const vn = new Map(readVcas(s).map((v) => [v.id, v.name]))
  for (const b of to.vcas ?? []) {
    const a = from.vcas?.find((x) => x.id === b.id)
    const name = vn.get(b.id)
    if (!a || name === undefined) continue
    if (a.gainDb !== b.gainDb) out.push({ target: b.id, name, field: 'VCA level', from: db(a.gainDb), to: db(b.gainDb) })
    if (a.mute !== b.mute) out.push({ target: b.id, name, field: 'VCA mute', from: onOff(a.mute), to: onOff(b.mute) })
    if (a.solo !== b.solo) out.push({ target: b.id, name, field: 'VCA solo', from: onOff(a.solo), to: onOff(b.solo) })
  }
  return out
}

/** Diff between the current mix and a saved snapshot (what recalling it changes); null when the snapshot is gone. */
export function snapshotDiff(s: MusicSection, id: string): MixChange[] | null {
  const snap = readMixSnapshots(s).list.find((x) => x.id === id)
  return snap ? mixDiff(s, captureMix(s), snap.mix) : null
}
