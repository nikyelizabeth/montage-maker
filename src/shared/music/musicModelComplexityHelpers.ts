/**
 * Pure helpers extracted from music/model.ts::run so the command dispatcher stays
 * under the health complexity ratchet. Behaviour must match the prior switch.
 */

export const MUSIC_OP_MIDI = [
  'addMidiTrack',
  'removeEmptyMidiTrack',
  'midi',
  'moveMidiClip',
  'duplicateMidiClip',
] as const

export const MUSIC_OP_DRUM = [
  'addDrumPattern',
  'addDrumRow',
  'setDrumStep',
  'addDrumTrack',
  'drumPatternToMidiClip',
  'midiClipToDrumPattern',
  'consolidateDrumClips',
] as const

export const MUSIC_OP_TRACK = [
  'addTrack',
  'removeTrack',
  'renameTrack',
  'reorderTrack',
  'setFrozen',
  'setTrack',
  'setInstrument',
] as const

export const MUSIC_OP_ROUTING = ['setParent', 'setSend', 'removeSend', 'setOutput'] as const

export const MUSIC_OP_TRANSPORT = [
  'setLoop',
  'setPunch',
  'setInserts',
  'setMaster',
  'setPanLaw',
  'setTempo',
  'setTimeSig',
  'addMarker',
  'renameMarker',
  'removeMarker',
] as const

export const MUSIC_OP_CLIP = [
  'addClip',
  'moveClip',
  'trimClip',
  'removeClip',
  'splitClip',
  'slipClip',
  'duplicateClip',
  'setClipGain',
  'setClipAnchor',
  'setClipFades',
  'setClipEnvelope',
] as const

export const MUSIC_OP_COMP = ['addTakes', 'setComp', 'clearComp'] as const

export const MUSIC_OP_AUTOMATION = [
  'automationAddPoint',
  'automationSetPoint',
  'automationMovePoint',
  'automationRemovePoint',
] as const

export type MusicOpFamily =
  | 'midi'
  | 'drum'
  | 'track'
  | 'routing'
  | 'instrumentOutput'
  | 'transport'
  | 'pluginSlots'
  | 'spaces'
  | 'rack'
  | 'midiFx'
  | 'expressionMap'
  | 'launcher'
  | 'vcas'
  | 'modulation'
  | 'mixSnapshots'
  | 'clip'
  | 'clipStretch'
  | 'clipOffline'
  | 'recordSafe'
  | 'inactive'
  | 'comp'
  | 'automation'
  | 'batch'

const FAMILY_OPS: ReadonlyArray<{ family: MusicOpFamily; ops: readonly string[] }> = [
  { family: 'midi', ops: MUSIC_OP_MIDI },
  { family: 'drum', ops: MUSIC_OP_DRUM },
  { family: 'track', ops: MUSIC_OP_TRACK },
  { family: 'routing', ops: MUSIC_OP_ROUTING },
  { family: 'instrumentOutput', ops: ['setInstrumentOutput'] },
  { family: 'rack', ops: ['setRack'] },
  { family: 'midiFx', ops: ['setMidiFx'] },
  { family: 'expressionMap', ops: ['setExpressionMap'] },
  { family: 'launcher', ops: ['setLauncher'] },
  { family: 'transport', ops: MUSIC_OP_TRANSPORT },
  { family: 'pluginSlots', ops: ['setPluginSlots'] },
  { family: 'spaces', ops: ['setSpaces'] },
  { family: 'vcas', ops: ['setVcas', 'setMacros'] },
  { family: 'modulation', ops: ['setModulation', 'setVisualModulation', 'setExprBindings'] },
  { family: 'mixSnapshots', ops: ['setMixSnapshots'] },
  { family: 'clip', ops: MUSIC_OP_CLIP },
  { family: 'clipStretch', ops: ['setClipStretch'] },
  { family: 'clipOffline', ops: ['setClipOffline'] },
  { family: 'recordSafe', ops: ['setRecordSafe', 'setRecordOnSignal'] },
  { family: 'inactive', ops: ['setTrackInactive'] },
  { family: 'comp', ops: MUSIC_OP_COMP },
  { family: 'automation', ops: MUSIC_OP_AUTOMATION },
  { family: 'batch', ops: ['batch'] },
]

const OP_TO_FAMILY = new Map<string, MusicOpFamily>()
for (const { family, ops } of FAMILY_OPS) {
  for (const op of ops) OP_TO_FAMILY.set(op, family)
}

/** Which run* family handles this command op (null = unknown / unsupported). */
export function musicOpFamily(op: string): MusicOpFamily | null {
  return OP_TO_FAMILY.get(op) ?? null
}

/** Sorted list of every op the dispatcher knows (for covering tests). */
export function allMusicDispatchOps(): string[] {
  return [...OP_TO_FAMILY.keys()].sort()
}

/** True when each listed op maps to exactly one family (no duplicate registrations). */
export function musicDispatchOpsUnique(): boolean {
  let n = 0
  for (const { ops } of FAMILY_OPS) n += ops.length
  return n === OP_TO_FAMILY.size
}

/**
 * automationOps returns a section or a plain refusal string; model::run wraps the string
 * as `{ ok: false, reason }` via `refuse`.
 */
export function wrapAutomationRunResult<S extends object>(
  r: S | string,
  refuse: (reason: string) => { ok: false; reason: string }
): S | { ok: false; reason: string } {
  return typeof r === 'string' ? refuse(r) : r
}

/**
 * Applies nested non-batch commands left-to-right; nested `batch` is refused with the
 * historical reason. `isSection` distinguishes a successful section from a refusal.
 */
export function runMusicBatchCommands<S, C extends { op: string }, Refusal>(
  start: S,
  commands: readonly C[],
  runOne: (s: S, c: C) => S | Refusal,
  isSection: (r: S | Refusal) => r is S,
  refuse: (reason: string) => Refusal
): S | Refusal {
  let cur = start
  for (const c of commands) {
    if (c.op === 'batch') return refuse('batches do not nest')
    const next = runOne(cur, c)
    if (!isSection(next)) return next
    cur = next
  }
  return cur
}
