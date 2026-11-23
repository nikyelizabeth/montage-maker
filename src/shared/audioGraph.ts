/**
 * Audio graph description for the native engine (task DAW-B3): audio clips on tracks -> track gain/pan/mute/solo -> master.
 * Pure and deterministic: no Node or Electron imports. The native service re-checks every rule (parseGraph in Main.cpp);
 * a bad description is rejected as a whole and the previous graph stays active.
 *
 * Sources: `sine`, `click`, `dc` are built-in signal sources used by the engine tests and the device test. Audio files
 * arrive with the playback task (DAW-B7) as another source kind; the music project model (DAW-B5) maps its section onto
 * `MusicSectionInput` below (that task owns the adapter, this file owns the graph).
 */

export const MAX_TRACKS = 64
export const MAX_CLIPS_PER_TRACK = 256
export const MAX_CLIPS_TOTAL = 2048
export const MAX_GAIN = 4
/** MX-1b2: input trim is linear, +24 dB at most (matches native kMaxTrim 15.9). */
export const MAX_TRIM = 15.9
/** Samples: keeps every position an exact integer in a double and inside the engine's int64. */
export const MAX_SAMPLE = 2 ** 40
/** How far before timeline 0 a locate or click may reach (count-in); equals the native kMaxCountIn. */
export const MAX_COUNT_IN_SAMPLES = 2 ** 27
export const MAX_ID_LENGTH = 128

export type SourceKind = 'sine' | 'click' | 'dc' | 'audio'
export type FadeShape = 'linear' | 'equalPower'
/**
 * `audio` (DAW-B7b, protocol v3): decoded audio streamed under an opaque `handle`. `offset` = first source frame played;
 * `loopFrames` > 0 repeats [offset, offset+loopFrames) for the whole clip; `gain` = clip gain (0..4); fades in frames
 * (0..clip length) with a shape. A handle that is not loaded plays silence (media missing), it is not an error.
 */
export interface ClipSource {
  kind: SourceKind
  freq?: number
  amp?: number
  handle?: number
  offset?: number
  loopFrames?: number
  gain?: number
  fadeIn?: number
  fadeOut?: number
  fadeInShape?: FadeShape
  fadeOutShape?: FadeShape
  /** MX-3: clip gain envelope `[frame, linearGain]` pairs (frame inside the clip, ascending, 1..64, gain 0..MAX_GAIN); absent = none. */
  env?: Array<[number, number]>
}
const AUDIO_SOURCE_KEYS = ['handle', 'offset', 'loopFrames', 'gain', 'fadeIn', 'fadeOut', 'fadeInShape', 'fadeOutShape', 'env'] as const
const MAX_ENV = 64
export interface GraphClip { id?: string; start: number; length: number; source: ClipSource }
/**
 * 3589a: one built-in insert position of a chain (the `setInsert` fields). `kind` = native type id (audioInserts.ts
 * INSERT_TYPE_ID, 0 = empty position); `params` in the native order (missing ones keep the type's defaults).
 */
/** `ir` (protocol 28): a convolution reverb's user impulse response as loaded clip handles (see graphIrProblem). */
export interface GraphIr { clip: number; clip2?: number; channels: 1 | 2 | 4 }
/**
 * `key` (protocol 31, compressor 4 and gate 6 only): graph index of the track whose post-fader output feeds this position's
 * detector (sidechain). Must be an earlier track (mix order), never on the master chain. Absent = the position's own input.
 */
export interface GraphInsert { kind: number; bypass: boolean; mix: number; params: number[]; ir?: GraphIr; key?: number }
/** Insert kinds that accept a `key` (native compressor and gate). */
export const KEY_INSERT_KINDS: readonly number[] = [4, 6]
/** Mirrors native mmdsp::kMaxInserts, kParams, kTypeCount - 1 and kHeavyBuffers (delay/reverb buffers per engine). */
export const MAX_GRAPH_INSERTS = 6
export const MAX_GRAPH_INSERT_PARAMS = 32
export const MAX_INSERT_KIND = 24
/** Wire ids reserved for types that do not exist yet (G4 format note): refused. None at the moment. */
export const RESERVED_INSERT_KINDS: readonly number[] = []
/** Kinds and parameter counts a protocol 22 service knows; more needs protocol 23 (BUILTIN_FX_V2_PROTOCOL). */
export const V1_MAX_INSERT_KIND = 8
export const V1_MAX_INSERT_PARAMS = 16
export const MAX_HEAVY_INSERTS = 8
/** Native type ids that need a delay/reverb buffer (delay 7, reverb 8, chorus 12, flanger 13). */
export const HEAVY_INSERT_KINDS: readonly number[] = [7, 8, 12, 13]
/** DAW-CARRY-2b: a send tap; `to` is a later track of the graph, `level` linear. */
export interface GraphSend { to: string; level: number; post?: boolean }
export interface GraphTrack {
  id: string
  gain?: number
  pan?: number
  /** MX-1b2: linear input gain before the inserts; absent = 1 (0 dB). */
  trim?: number
  mute?: boolean
  solo?: boolean
  clips?: GraphClip[]
  /** Routing (DAW-CARRY-2b); tracks must be in mix order. `outputTo` absent = master; `noOutput` = folder (no own output). */
  outputTo?: string
  noOutput?: boolean
  invert?: boolean
  folderGain?: number
  sends?: GraphSend[]
  /**
   * 3589a: the track's built-in chain (index = position). Every graph is authoritative for every chain: a track without
   * `inserts` plays with an empty chain. Written only when non-empty, so graphs without inserts stay byte-equal.
   */
  inserts?: GraphInsert[]
  /** Protocol 33: audio followers this track's volume / pan listen to (see GraphFollow). Written only when non-empty. */
  follow?: GraphFollow[]
  /**
   * R12b surround panner of the track's post-fader stereo pair into the wide master (music/surroundPan.ts). Written only when
   * the graph has a `masterFormat`; a master-bound track without it plays at the default (front centre). Every field required.
   */
  surroundPan?: GraphSurroundPan
}
/** Same units and ranges as music/surroundPan.ts SurroundPan (degrees / linear); native mmsurround::sanitize mirrors them. */
export interface GraphSurroundPan { azimuth: number; elevation: number; spread: number; width: number; lfe: number }
export const GRAPH_SURROUND_RANGES: Readonly<Record<keyof GraphSurroundPan, readonly [number, number]>> = {
  azimuth: [-180, 180], elevation: [0, 90], spread: [0, 1], width: [0, 180], lfe: [0, 1]
}
/** Wide master formats (music/surroundPan.ts SURROUND_PAN_FORMATS); absent = stereo. Native ids 1..4 in this order. */
export const GRAPH_MASTER_FORMATS = ['lcr', '5.1', '7.1', '7.1.4'] as const
export type GraphMasterFormat = typeof GRAPH_MASTER_FORMATS[number]
/**
 * Protocol 33 audio follower (EP-2): the engine follows the post-fader peak of an EARLIER track (`from` = its graph index) and
 * moves this track's volume (`prop` 0) or pan (1). attack / release in seconds 0..30; out = the level in dBFS mapped -60..0 ->
 * 0..1 (bipolar: -1..1); value = clamp(lo, hi, centre + sum depth * response(out)) in the parameter's normalised 0..1 range
 * (volume -60..24 dB, pan -1..1); centre = its automation lane, else 0 dB / the track pan. curve 0 linear, 1 exp, 2 log.
 * Protocol 34: `prop` 2 = the built-in insert dry/wet (0..1) at chain position `pos`, 3 = that insert's parameter `param`
 * normalised over min..max in its own unit (`log`: log(v / min) / log(max / min), min > 0); centre = its lane, else the
 * insert's current value; the engine applies it on the chain's 64-sample parameter grid. A graph's `masterFollow` takes
 * the same entries for the master (volume 0, master insert 2 / 3; any track may be the source).
 */
export interface GraphFollow {
  from: number; prop: 0 | 1 | 2 | 3; attack: number; release: number; bipolar: boolean; depth: number; curve: 0 | 1 | 2; lo: number; hi: number
  pos?: number; param?: number; min?: number; max?: number; log?: boolean
}
/** Magnitude bound of a built-in parameter value (native kInsertParamBound). */
export const FOLLOW_PARAM_BOUND = 1e6
/** Follow entries per track / per graph (native kMaxFollowPerTrack / kMaxFollowTotal). */
export const MAX_FOLLOW_PER_TRACK = 8
export const MAX_FOLLOW_TOTAL = 64
const MAX_SENDS_PER_TRACK = 16
/** MX-4: project pan law in dB for mono sources (default and pre-MX-4 behaviour: -3, constant power). */
export const PAN_LAWS_DB = [0, -3, -4.5, -6] as const
export const DEFAULT_PAN_LAW_DB = -3
/** MU-7b metronome clicks: [timeline sample, level] with level 0 accent, 1 beat, 2 subdivision; sorted by sample (planClicks output). */
export type GraphClick = [number, number]
export const MAX_GRAPH_CLICKS = 100_000
/**
 * Tempo map for tempo-synced inserts (delay, chorus, flanger): [timeline sample, BPM]; the BPM holds from that sample on
 * (the first segment also covers earlier samples). Samples whole and strictly increasing, BPM 20..999, 1..4096 segments
 * (native mmdsp::kMinBpm/kMaxBpm/kMaxTempoSegs). Absent = no map: synced inserts use their manual time / rate.
 */
export type GraphTempoSeg = [number, number]
export const MIN_GRAPH_BPM = 20
export const MAX_GRAPH_BPM = 999
export const MAX_GRAPH_TEMPO_SEGS = 4096
/** Index of the tempo `sync` parameter (0 off, 1 on) per insert kind that can follow the tempo: delay 7, chorus 12, flanger 13, phaser 20, auto-filter 21. */
export const TEMPO_SYNC_PARAM: Readonly<Record<number, number>> = { 7: 4, 12: 5, 13: 5, 20: 6, 21: 6 }
/** True when a chain position follows the tempo map (a synced delay / chorus / flanger, bypassed or not). */
export const insertUsesTempo = (x: GraphInsert): boolean => TEMPO_SYNC_PARAM[x.kind] !== undefined && x.params[TEMPO_SYNC_PARAM[x.kind]] === 1
/**
 * IMM-objects (protocol 45): a point source fed by the graph track `track` (post-fader), panned into the wide master by the
 * shared constant-power law (music/objectAudio.ts objectMatrix; units are the same, `gainDb` in dB). Every field required.
 */
export interface GraphObject { id: string; track: string; azimuth: number; elevation: number; distance: number; size: number; gainDb: number }
/** Mirrors music/objectAudio.ts OBJECT_RANGES (a test keeps them equal); native mmobject::sanitize will mirror them too. */
export const GRAPH_OBJECT_RANGES: Readonly<Record<'azimuth' | 'elevation' | 'distance' | 'size' | 'gainDb', readonly [number, number]>> = {
  azimuth: [-180, 180], elevation: [0, 90], distance: [0.1, 100], size: [0, 1], gainDb: [-96, 12]
}
export const MAX_GRAPH_OBJECTS = 128
export interface GraphDescription {
  master?: number; panLaw?: number; clicks?: GraphClick[]; clickGain?: number; tracks: GraphTrack[]; masterInserts?: GraphInsert[]; tempo?: GraphTempoSeg[]; masterFollow?: GraphFollow[]
  /** R12b: the mix into the master is this surround format, folded to stereo before the master gain. Absent = stereo. */
  masterFormat?: GraphMasterFormat
  /** IMM-objects: only with a `masterFormat` (an object has nowhere to go in a stereo master). Absent = none; the graph is then byte-equal to before. */
  objects?: GraphObject[]
}

export type Checked<T> = { ok: true; value: T } | { ok: false; error: string }
const bad = (error: string): { ok: false; error: string } => ({ ok: false, error })
const isPlain = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const inRange = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi
const isInt = (v: unknown, lo: number, hi: number): v is number => inRange(v, lo, hi) && Number.isInteger(v)
const onlyKeys = (o: Record<string, unknown>, keys: readonly string[]): boolean => Object.keys(o).every((k) => keys.includes(k))

/** Same rule as the id check of the protocol: 1..128 characters, no control characters. */
export function isValidId(v: unknown): v is string {
  return typeof v === 'string' && v.length >= 1 && v.length <= MAX_ID_LENGTH && !/[\u0000-\u001f\u007f]/.test(v)
}

/** Click list on a graph (metronome). Returns an error string or null. */
function validateClicks(cl: unknown): string | null {
  if (!Array.isArray(cl) || cl.length > MAX_GRAPH_CLICKS) return 'bad or too many clicks'
  let prev = -MAX_COUNT_IN_SAMPLES
  for (const c of cl) {
    if (!Array.isArray(c) || c.length !== 2 || !isInt(c[0], -MAX_COUNT_IN_SAMPLES, Number.MAX_SAFE_INTEGER) || !isInt(c[1], 0, 2) || c[0] < prev) return 'bad click'
    prev = c[0]
  }
  return null
}

/** Tempo map (same rules as native parseGraph / Controller::setGraph). Returns an error string or null. */
function validateTempo(tm: unknown): string | null {
  if (!Array.isArray(tm) || tm.length < 1 || tm.length > MAX_GRAPH_TEMPO_SEGS) return 'bad or too many tempo segments'
  let prev = -Infinity
  for (const s of tm) {
    if (!Array.isArray(s) || s.length !== 2 || !isInt(s[0], -MAX_COUNT_IN_SAMPLES, Number.MAX_SAFE_INTEGER) || !inRange(s[1], MIN_GRAPH_BPM, MAX_GRAPH_BPM) || s[0] <= prev) return 'bad tempo segment'
    prev = s[0]
  }
  return null
}

/** Send taps on one track. Returns an error string or null. */
function validateSends(sends: unknown): string | null {
  if (!Array.isArray(sends) || sends.length > MAX_SENDS_PER_TRACK) return 'bad or too many sends'
  for (const sd of sends as unknown[]) {
    if (!isPlain(sd) || !onlyKeys(sd, ['to', 'level', 'post']) || !isValidId(sd['to'])) return 'bad send'
    if (!inRange(sd['level'], 0, MAX_GAIN)) return 'send level out of range'
    if (sd['post'] !== undefined && typeof sd['post'] !== 'boolean') return 'bad send post flag'
  }
  return null
}

/**
 * The `ir` field of a convolution reverb position (protocol 28, native parseInsertFields): loaded clip handles of the user
 * impulse response and its layout; `clip2` (R->L, R->R) only and always for 4-channel true stereo. Error or null.
 */
export function graphIrProblem(ir: unknown, kind: number): string | null {
  if (kind !== CONV_REVERB_GRAPH_KIND || !isPlain(ir) || !onlyKeys(ir, ['clip', 'clip2', 'channels'])) return 'bad impulse response'
  if (!isInt(ir['clip'], 1, 0xffffffff) || !isInt(ir['channels'], 1, 4) || ir['channels'] === 3) return 'bad impulse response'
  if ((ir['clip2'] !== undefined) !== (ir['channels'] === 4) || (ir['clip2'] !== undefined && !isInt(ir['clip2'], 1, 0xffffffff))) return 'bad impulse response'
  return null
}
const CONV_REVERB_GRAPH_KIND = 14

/**
 * A built-in chain (same rules as native parseChain / setInsert). Adds its delay/reverb positions to `heavy`. `trackIndex`:
 * the chain's track in the graph (a `key` must name an earlier one); null for the master chain (no key). Error or null.
 */
function validateChain(list: unknown, heavy: { n: number }, trackIndex: number | null): string | null {
  if (!Array.isArray(list) || list.length > MAX_GRAPH_INSERTS) return 'bad or too many inserts'
  for (const x of list as unknown[]) {
    if (!isPlain(x) || !onlyKeys(x, ['kind', 'bypass', 'mix', 'params', 'ir', 'key'])) return 'bad insert'
    if (x['key'] !== undefined) {
      if (trackIndex === null || !KEY_INSERT_KINDS.includes(x['kind'] as number)) return 'bad key input'
      if (!isInt(x['key'], 0, MAX_TRACKS) || (x['key'] as number) >= trackIndex) return 'routing cycle or tracks not in mix order'
    }
    if (!isInt(x['kind'], 0, MAX_INSERT_KIND) || RESERVED_INSERT_KINDS.includes(x['kind'] as number)) return 'unknown processor type'
    if (typeof x['bypass'] !== 'boolean') return 'bad bypass flag'
    if (!inRange(x['mix'], 0, 1)) return 'dry/wet out of range'
    const p = x['params']
    if (!Array.isArray(p) || p.length > MAX_GRAPH_INSERT_PARAMS || !p.every((v) => inRange(v, -1e6, 1e6))) return 'parameter out of range'
    if (x['ir'] !== undefined && graphIrProblem(x['ir'], x['kind'] as number)) return 'bad impulse response'
    if (HEAVY_INSERT_KINDS.includes(x['kind'] as number)) heavy.n++
  }
  return null
}

/** Audio-kind clip source fields (handle, fades, envelope). Returns an error string or null. */
function validateAudioClipSource(s: Record<string, unknown>, len: number): string | null {
  if (!isInt(s['handle'], 1, 0xffffffff)) return 'bad clip handle'
  if (s['offset'] !== undefined && !isInt(s['offset'], 0, MAX_SAMPLE)) return 'source offset out of range'
  if (s['loopFrames'] !== undefined && !isInt(s['loopFrames'], 1, MAX_SAMPLE)) return 'source loop length out of range'
  if (s['gain'] !== undefined && !inRange(s['gain'], 0, MAX_GAIN)) return 'clip gain out of range'
  for (const k of ['fadeIn', 'fadeOut'] as const) if (s[k] !== undefined && !isInt(s[k], 0, len)) return 'fade longer than the clip'
  for (const k of ['fadeInShape', 'fadeOutShape'] as const) if (s[k] !== undefined && s[k] !== 'linear' && s[k] !== 'equalPower') return 'bad fade shape'
  if (s['env'] !== undefined) {
    const env = s['env']
    if (!Array.isArray(env) || env.length < 1 || env.length > MAX_ENV) return 'bad clip envelope'
    let prev = 0
    for (const p of env as unknown[]) {
      if (!Array.isArray(p) || p.length !== 2 || !isInt(p[0], 0, len) || p[0] < prev || !inRange(p[1], 0, MAX_GAIN)) return 'bad clip envelope point'
      prev = p[0]
    }
  }
  return null
}

/** One clip on a track. Returns an error string or null. */
function validateClip(c: unknown): string | null {
  if (!isPlain(c) || !onlyKeys(c, ['id', 'start', 'length', 'source'])) return 'bad clip'
  if (c['id'] !== undefined && !isValidId(c['id'])) return 'bad clip id'
  if (!isInt(c['start'], 0, MAX_SAMPLE)) return 'clip start out of range'
  if (!isInt(c['length'], 1, MAX_SAMPLE)) return 'clip length out of range'
  const s = c['source']
  if (!isPlain(s) || !onlyKeys(s, ['kind', 'freq', 'amp', ...AUDIO_SOURCE_KEYS])) return 'bad clip source'
  if (s['kind'] !== 'sine' && s['kind'] !== 'click' && s['kind'] !== 'dc' && s['kind'] !== 'audio') return 'unknown source kind'
  if (s['freq'] !== undefined && !inRange(s['freq'], 1, 20000)) return 'frequency out of range'
  if (s['amp'] !== undefined && !inRange(s['amp'], 0, 1)) return 'amplitude out of range'
  if (s['kind'] === 'audio') return validateAudioClipSource(s, c['length'] as number)
  if (AUDIO_SOURCE_KEYS.some((k) => s[k] !== undefined)) return 'bad clip source'
  return null
}

/**
 * Follow entries of the track at graph index `index` (sources must be earlier), or of the master (`index` null: any track of
 * `trackCount`, no pan). Mutates `count`. Error or null.
 */
function validateFollow(f: unknown, index: number | null, count: { n: number }, trackCount = MAX_TRACKS): string | null {
  if (!Array.isArray(f) || f.length > MAX_FOLLOW_PER_TRACK) return 'bad or too many followers'
  count.n += f.length
  if (count.n > MAX_FOLLOW_TOTAL) return 'too many followers'
  for (const x of f as unknown[]) {
    if (!isPlain(x) || !onlyKeys(x, ['from', 'prop', 'attack', 'release', 'bipolar', 'depth', 'curve', 'lo', 'hi', 'pos', 'param', 'min', 'max', 'log'])) return 'bad follower'
    if (index === null ? !isInt(x['from'], 0, trackCount - 1) : !isInt(x['from'], 0, MAX_TRACKS) || (x['from'] as number) >= index) return index === null ? 'bad follower' : 'routing cycle or tracks not in mix order'
    if (!isInt(x['prop'], 0, 3) || (index === null && x['prop'] === 1) || !isInt(x['curve'], 0, 2) || typeof x['bipolar'] !== 'boolean') return 'bad follower'
    if (!inRange(x['attack'], 0, 30) || !inRange(x['release'], 0, 30) || !inRange(x['depth'], -1, 1)) return 'follower value out of range'
    if (!inRange(x['lo'], 0, 1) || !inRange(x['hi'], 0, 1) || (x['lo'] as number) > (x['hi'] as number)) return 'follower value out of range'
    const ins = (x['prop'] as number) >= 2
    const par = x['prop'] === 3
    if ((x['pos'] !== undefined) !== ins || [x['param'], x['min'], x['max'], x['log']].some((v) => (v !== undefined) !== par)) return 'bad follower'
    if (ins && !isInt(x['pos'], 0, MAX_GRAPH_INSERTS - 1)) return 'bad follower'
    if (par) {
      if (!isInt(x['param'], 0, MAX_GRAPH_INSERT_PARAMS - 1) || typeof x['log'] !== 'boolean') return 'bad follower'
      const lo = x['min']
      const hi = x['max']
      if (!inRange(lo, -FOLLOW_PARAM_BOUND, FOLLOW_PARAM_BOUND) || !inRange(hi, -FOLLOW_PARAM_BOUND, FOLLOW_PARAM_BOUND) || (lo as number) >= (hi as number) || (x['log'] === true && !((lo as number) > 0))) return 'follower value out of range'
    }
  }
  return null
}

/** One track (fields + clips). Mutates `seen` / `total`. Returns an error string or null. */
function validateTrack(t: unknown, seen: Set<string>, total: { n: number }, heavy: { n: number }, follow: { n: number } = { n: 0 }): string | null {
  if (!isPlain(t) || !onlyKeys(t, ['id', 'gain', 'pan', 'trim', 'mute', 'solo', 'clips', 'outputTo', 'noOutput', 'invert', 'folderGain', 'sends', 'inserts', 'follow', 'surroundPan'])) return 'bad track'
  if (t['surroundPan'] !== undefined) {
    const sp = t['surroundPan']
    const keys = Object.keys(GRAPH_SURROUND_RANGES) as (keyof GraphSurroundPan)[]
    if (!isPlain(sp) || !onlyKeys(sp, keys) || keys.some((k) => !inRange(sp[k], GRAPH_SURROUND_RANGES[k][0], GRAPH_SURROUND_RANGES[k][1]))) return 'surround pan out of range'
  }
  if (t['inserts'] !== undefined) {
    const ie = validateChain(t['inserts'], heavy, seen.size)
    if (ie) return ie
  }
  if (t['follow'] !== undefined) {
    const fe = validateFollow(t['follow'], seen.size, follow)
    if (fe) return fe
  }
  if (!isValidId(t['id'])) return 'bad track id'
  if (seen.has(t['id'])) return 'duplicate track id'
  seen.add(t['id'])
  if (t['outputTo'] !== undefined && !isValidId(t['outputTo'])) return 'bad output target'
  if (t['noOutput'] !== undefined && typeof t['noOutput'] !== 'boolean') return 'bad noOutput flag'
  if (t['invert'] !== undefined && typeof t['invert'] !== 'boolean') return 'bad invert flag'
  if (t['folderGain'] !== undefined && !inRange(t['folderGain'], 0, MAX_GAIN)) return 'folder gain out of range'
  if (t['sends'] !== undefined) {
    const se = validateSends(t['sends'])
    if (se) return se
  }
  if (t['gain'] !== undefined && !inRange(t['gain'], 0, MAX_GAIN)) return 'gain out of range'
  if (t['pan'] !== undefined && !inRange(t['pan'], -1, 1)) return 'pan out of range'
  if (t['trim'] !== undefined && !inRange(t['trim'], 0, MAX_TRIM)) return 'trim out of range'
  if (t['mute'] !== undefined && typeof t['mute'] !== 'boolean') return 'bad mute flag'
  if (t['solo'] !== undefined && typeof t['solo'] !== 'boolean') return 'bad solo flag'
  const clips = t['clips']
  if (clips !== undefined && (!Array.isArray(clips) || clips.length > MAX_CLIPS_PER_TRACK)) return 'bad or too many clips'
  total.n += Array.isArray(clips) ? clips.length : 0
  if (total.n > MAX_CLIPS_TOTAL) return 'too many clips'
  for (const c of (Array.isArray(clips) ? clips : []) as unknown[]) {
    const ce = validateClip(c)
    if (ce) return ce
  }
  return null
}

/** Validates a graph description (untrusted input). Returns it unchanged on success. */
export function validateGraphDescription(v: unknown): Checked<GraphDescription> {
  if (!isPlain(v) || !onlyKeys(v, ['master', 'panLaw', 'tracks', 'clicks', 'clickGain', 'masterInserts', 'tempo', 'masterFollow', 'masterFormat', 'objects'])) return bad('bad graph')
  if (v['masterFormat'] !== undefined && !(GRAPH_MASTER_FORMATS as readonly unknown[]).includes(v['masterFormat'])) return bad('unknown master format')
  if (v['tempo'] !== undefined) {
    const te = validateTempo(v['tempo'])
    if (te) return bad(te)
  }
  const heavy = { n: 0 }
  if (v['masterInserts'] !== undefined) {
    const me = validateChain(v['masterInserts'], heavy, null)
    if (me) return bad(me)
  }
  if (v['clickGain'] !== undefined && !inRange(v['clickGain'], 0, 1)) return bad('click gain out of range')
  if (v['clicks'] !== undefined) {
    const ce = validateClicks(v['clicks'])
    if (ce) return bad(ce)
  }
  if (v['panLaw'] !== undefined && !(PAN_LAWS_DB as readonly unknown[]).includes(v['panLaw'])) return bad('pan law out of range')
  if (v['master'] !== undefined && !inRange(v['master'], 0, MAX_GAIN)) return bad('master gain out of range')
  const tracks = v['tracks']
  if (!Array.isArray(tracks) || tracks.length > MAX_TRACKS) return bad('bad or too many tracks')
  const seen = new Set<string>()
  const total = { n: 0 }
  const follow = { n: 0 }
  for (const t of tracks) {
    const te = validateTrack(t, seen, total, heavy, follow)
    if (te) return bad(te)
  }
  if (v['masterFollow'] !== undefined) {
    const fe = validateFollow(v['masterFollow'], null, follow, tracks.length)
    if (fe) return bad(fe)
  }
  if (v['objects'] !== undefined) {
    const oe = validateObjects(v['objects'], v['masterFormat'] !== undefined, seen)
    if (oe) return bad(oe)
  }
  if (heavy.n > MAX_HEAVY_INSERTS) return bad(`more than ${MAX_HEAVY_INSERTS} delay or reverb inserts`)
  return { ok: true, value: v as unknown as GraphDescription }
}

/** IMM-objects: the `objects` list. `tracks` = the graph's track ids; an object must name one of them and have a wide master. */
function validateObjects(list: unknown, wide: boolean, tracks: ReadonlySet<string>): string | null {
  if (!wide) return 'objects need a master format'
  if (!Array.isArray(list) || list.length === 0 || list.length > MAX_GRAPH_OBJECTS) return 'bad or too many objects'
  const keys = ['id', 'track', 'azimuth', 'elevation', 'distance', 'size', 'gainDb']
  const ids = new Set<string>()
  for (const o of list) {
    if (!isPlain(o) || !onlyKeys(o, keys)) return 'bad object'
    if (!isValidId(o['id']) || ids.has(o['id'])) return 'bad or duplicate object id'
    ids.add(o['id'])
    if (!isValidId(o['track']) || !tracks.has(o['track'])) return 'object track is not in the graph'
    for (const k of Object.keys(GRAPH_OBJECT_RANGES) as (keyof typeof GRAPH_OBJECT_RANGES)[]) {
      if (!inRange(o[k], GRAPH_OBJECT_RANGES[k][0], GRAPH_OBJECT_RANGES[k][1])) return `object ${k} out of range`
    }
  }
  return null
}

// ---- building from a project's music section ----

/**
 * Map clip fade lengths + optional shapes onto graph `ClipSource` fade fields.
 * Absent / unknown shape → `linear` (engine default). Used by the music→graph
 * adapter and by Labs crossfade round-trip tests; keep call sites in sync when
 * `sectionToGraph` copies fades.
 */
export function clipSourceFadeFields(clip: {
  fadeIn: number
  fadeOut: number
  length: number
  fadeInShape?: unknown
  fadeOutShape?: unknown
}): Pick<ClipSource, 'fadeIn' | 'fadeOut' | 'fadeInShape' | 'fadeOutShape'> {
  const shape = (v: unknown): FadeShape => (v === 'equalPower' ? 'equalPower' : 'linear')
  const len = Math.max(0, Math.floor(clip.length))
  return {
    fadeIn: Math.min(Math.max(0, Math.floor(clip.fadeIn)), len),
    fadeOut: Math.min(Math.max(0, Math.floor(clip.fadeOut)), len),
    fadeInShape: shape(clip.fadeInShape),
    fadeOutShape: shape(clip.fadeOutShape)
  }
}

export interface MusicClipInput { id: string; startSample: number; lengthSamples: number; source: ClipSource }
export interface MusicTrackInput {
  id: string; gain?: number; pan?: number; trim?: number; mute?: boolean; solo?: boolean; clips: MusicClipInput[]
  /** Routing (DAW-CARRY-2b), passed through unchanged; absent fields keep the graph byte-equal to an unrouted one. */
  outputTo?: string; noOutput?: boolean; invert?: boolean; folderGain?: number; sends?: GraphSend[]
  /** 3589a: built-in chain; written only when non-empty. */
  inserts?: GraphInsert[]
  /** Protocol 33 audio followers; written only when non-empty. */
  follow?: GraphFollow[]
  /** R12b: written only when the section has a `masterFormat` (already validated, in range). */
  surroundPan?: GraphSurroundPan
}
/** What the music section of a project provides (DAW-B5 maps its model to this). Sample positions are at `sampleRate`. */
export interface MusicSectionInput {
  sampleRate: number; masterGain?: number; panLawDb?: number; clicks?: GraphClick[]; clickGain?: number; tracks: MusicTrackInput[]; masterInserts?: GraphInsert[]
  /** Protocol 34 followers on the master; written only when non-empty. */
  masterFollow?: GraphFollow[]
  /** The project tempo map in timeline samples (music/graphTempo.ts). Written only when a chain has a synced insert, so every
   *  other graph stays byte-equal and keeps working with a protocol 23 service. */
  tempo?: GraphTempoSeg[]
  /** R12b: surround master format; absent = stereo (no surround field is written, the graph stays byte-equal). */
  masterFormat?: GraphMasterFormat
  /** IMM-objects: written only with a `masterFormat` and a non-empty list (the caller gates it with planObjectRender). */
  objects?: GraphObject[]
}

/**
 * MX-clip-launcher-playback: launched clips as EXTRA placements of a section's tracks (export / offline graph only; the arrangement
 * is never written). `placements` are `launchPlacements(...)` output on the same tempo map; `sourceOf` gives the clip's source for a
 * track (undefined = dangling / not loaded: skipped, plays silence). A clip longer than the run is cut by `lengthSamples`; fades are
 * the clip's own. Ids are `launch:<track>:<clip>:<startSample>`, so the same plan always yields the same graph text. Pure.
 */
export function withLauncherClips(
  section: MusicSectionInput,
  placements: ReadonlyArray<{ trackId: string; clipId: string; startSample: number; lengthSamples: number }>,
  sourceOf: (trackId: string, clipId: string) => ClipSource | undefined
): MusicSectionInput {
  const extra = new Map<string, MusicClipInput[]>()
  for (const p of placements) {
    const source = sourceOf(p.trackId, p.clipId)
    if (!source || !(p.lengthSamples > 0)) continue
    const list = extra.get(p.trackId) ?? []
    list.push({ id: `launch:${p.trackId}:${p.clipId}:${Math.round(p.startSample)}`, startSample: p.startSample, lengthSamples: p.lengthSamples, source })
    extra.set(p.trackId, list)
  }
  if (extra.size === 0) return section
  return { ...section, tracks: section.tracks.map((t) => (extra.has(t.id) ? { ...t, clips: [...t.clips, ...extra.get(t.id)!] } : t)) }
}

const copyChain = (c: readonly GraphInsert[]): GraphInsert[] => c.map((x) => ({ kind: x.kind, bypass: x.bypass, mix: x.mix, params: x.params.slice(), ...(x.ir ? { ir: { ...x.ir } } : {}), ...(x.key !== undefined ? { key: x.key } : {}) }))

const r6 = (n: number): number => Math.round(n * 1e6) / 1e6
// Insert-target fields only when present (protocol 33 entries stay byte-equal); min / max keep their full precision.
const followTail = (f: GraphFollow): Partial<GraphFollow> => ({
  ...(f.pos !== undefined ? { pos: f.pos } : {}),
  ...(f.param !== undefined ? { param: f.param, min: f.min, max: f.max, log: f.log } : {})
})
const copySurround = (s: GraphSurroundPan): GraphSurroundPan => ({ azimuth: r6(s.azimuth), elevation: r6(s.elevation), spread: r6(s.spread), width: r6(s.width), lfe: r6(s.lfe) })
const copyObject = (o: GraphObject): GraphObject => ({ id: o.id, track: o.track, azimuth: r6(o.azimuth), elevation: r6(o.elevation), distance: r6(o.distance), size: r6(o.size), gainDb: r6(o.gainDb) })
const copyFollow = (f: GraphFollow): GraphFollow => ({ from: f.from, prop: f.prop, attack: r6(f.attack), release: r6(f.release), bipolar: f.bipolar, depth: r6(f.depth), curve: f.curve, lo: r6(f.lo), hi: r6(f.hi), ...followTail(f) })

/**
 * Pure function: the same section always yields the same description (and the same JSON text, see `serializeGraph`).
 * Track order is the mix order. Clips are sorted by start then id. Numbers are normalised (integers for samples, 6 decimals
 * for levels) and every optional field is written explicitly, so equal projects produce byte-equal descriptions.
 */
export function buildGraphDescription(section: MusicSectionInput): Checked<GraphDescription> {
  const tracks: GraphTrack[] = section.tracks.map((t) => ({
    id: t.id,
    gain: r6(t.gain ?? 1),
    pan: r6(t.pan ?? 0),
    mute: t.mute === true,
    solo: t.solo === true,
    ...(t.outputTo !== undefined ? { outputTo: t.outputTo } : {}),
    ...(t.trim !== undefined && r6(t.trim) !== 1 ? { trim: r6(t.trim) } : {}),
    ...(t.noOutput ? { noOutput: true } : {}),
    ...(t.invert ? { invert: true } : {}),
    ...(t.folderGain !== undefined ? { folderGain: r6(t.folderGain) } : {}),
    ...(t.sends && t.sends.length > 0 ? { sends: t.sends.map((x) => ({ to: x.to, level: r6(x.level), post: x.post === true })) } : {}),
    ...(t.inserts && t.inserts.length > 0 ? { inserts: copyChain(t.inserts) } : {}),
    ...(t.follow && t.follow.length > 0 ? { follow: t.follow.map(copyFollow) } : {}),
    ...(section.masterFormat !== undefined && t.surroundPan !== undefined ? { surroundPan: copySurround(t.surroundPan) } : {}),
    clips: [...t.clips]
      .sort((a, b) => a.startSample - b.startSample || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
      .map((c) => ({
        id: c.id,
        start: Math.round(c.startSample),
        length: Math.round(c.lengthSamples),
        source:
          c.source.kind === 'audio'
            ? {
                kind: 'audio' as const,
                handle: c.source.handle,
                offset: Math.round(c.source.offset ?? 0),
                ...(c.source.loopFrames ? { loopFrames: Math.round(c.source.loopFrames) } : {}),
                gain: r6(c.source.gain ?? 1),
                fadeIn: Math.round(c.source.fadeIn ?? 0),
                fadeOut: Math.round(c.source.fadeOut ?? 0),
                fadeInShape: c.source.fadeInShape ?? 'linear',
                fadeOutShape: c.source.fadeOutShape ?? 'linear',
                ...(c.source.env && c.source.env.length > 0 ? { env: c.source.env.map((p): [number, number] => [Math.round(p[0]), r6(p[1])]) } : {})
              }
            : { kind: c.source.kind, freq: r6(c.source.freq ?? 440), amp: r6(c.source.amp ?? 0.5) }
      }))
  }))
  // The default law (-3 dB) is left out, so every graph of an untouched project stays byte-equal to before MX-4.
  const law = section.panLawDb !== undefined && section.panLawDb !== DEFAULT_PAN_LAW_DB ? { panLaw: section.panLawDb } : {}
  const click = section.clicks && section.clicks.length > 0 ? { clicks: section.clicks, ...(section.clickGain !== undefined ? { clickGain: r6(section.clickGain) } : {}) } : {}
  const masterChain = section.masterInserts && section.masterInserts.length > 0 ? { masterInserts: copyChain(section.masterInserts) } : {}
  const synced = [section.masterInserts ?? [], ...tracks.map((t) => t.inserts ?? [])].some((c) => c.some(insertUsesTempo))
  const tempo = synced && section.tempo && section.tempo.length > 0 ? { tempo: section.tempo.map((s): GraphTempoSeg => [s[0], s[1]]) } : {}
  const mf = section.masterFollow && section.masterFollow.length > 0 ? { masterFollow: section.masterFollow.map(copyFollow) } : {}
  const wide = section.masterFormat !== undefined ? { masterFormat: section.masterFormat } : {}
  const objs = section.masterFormat !== undefined && section.objects && section.objects.length > 0 ? { objects: section.objects.map(copyObject) } : {}
  return validateGraphDescription({ master: r6(section.masterGain ?? 1), ...law, ...click, ...masterChain, ...tempo, ...mf, ...wide, ...objs, tracks })
}

/** One chain position to send with `setInsert` (`track` = graph track id or "@master"; `insert` null = empty position). */
export interface InsertPositionChange { track: string; pos: number; insert: GraphInsert | null }

/**
 * 3589a: when `next` differs from `prev` ONLY in built-in chains (same tracks in the same order, every other field equal),
 * the positions to update with `setInsert` (no graph swap, no crossfade); otherwise null (send the whole graph).
 * An empty list means the graphs are equal. Positions compare by value; a chain that got shorter empties its tail.
 */
export function insertOnlyChanges(prev: GraphDescription, next: GraphDescription): InsertPositionChange[] | null {
  // A sidechain key is a routing edge (engine schedule and key buffers): any key change needs the whole graph. Unchanged
  // keys stay in the engine across `setInsert`, which never carries one.
  const strip = (g: GraphDescription): string => {
    const { masterInserts: _m, tracks, ...rest } = g
    return JSON.stringify({ ...rest, tracks: tracks.map(({ inserts, ...t }) => ({ ...t, keys: (inserts ?? []).flatMap((x, i) => (x.key !== undefined ? [[i, x.key]] : [])) })) })
  }
  if (strip(prev) !== strip(next)) return null
  const out: InsertPositionChange[] = []
  const diff = (track: string, a: readonly GraphInsert[] = [], b: readonly GraphInsert[] = []): void => {
    for (let pos = 0; pos < Math.max(a.length, b.length); pos++) {
      const x = a[pos] && a[pos].kind !== 0 ? a[pos] : null
      const y = b[pos] && b[pos].kind !== 0 ? b[pos] : null
      if (JSON.stringify(x) !== JSON.stringify(y)) out.push({ track, pos, insert: y ? { kind: y.kind, bypass: y.bypass, mix: y.mix, params: y.params.slice(), ...(y.ir ? { ir: { ...y.ir } } : {}) } : null })
    }
  }
  diff('@master', prev.masterInserts, next.masterInserts)
  next.tracks.forEach((t, i) => diff(t.id, prev.tracks[i].inserts, t.inserts))
  return out
}

/** Deterministic JSON text of a description: fixed key order, no whitespace. */
export function serializeGraph(g: GraphDescription): string {
  const src = (s: ClipSource): Record<string, unknown> =>
    s.kind === 'audio'
      ? { kind: s.kind, handle: s.handle, offset: s.offset, loopFrames: s.loopFrames, gain: s.gain, fadeIn: s.fadeIn, fadeOut: s.fadeOut, fadeInShape: s.fadeInShape, fadeOutShape: s.fadeOutShape, ...(s.env !== undefined ? { env: s.env } : {}) }
      : { kind: s.kind, freq: s.freq, amp: s.amp }
  const clip = (c: GraphClip): Record<string, unknown> => ({ id: c.id, start: c.start, length: c.length, source: src(c.source) })
  // Routing keys are written only when present, so a graph without routing serialises exactly as before.
  const track = (t: GraphTrack): Record<string, unknown> => ({
    id: t.id, gain: t.gain, pan: t.pan, mute: t.mute, solo: t.solo, clips: (t.clips ?? []).map(clip),
    ...(t.trim !== undefined ? { trim: t.trim } : {}),
    ...(t.outputTo !== undefined ? { outputTo: t.outputTo } : {}),
    ...(t.noOutput !== undefined ? { noOutput: t.noOutput } : {}),
    ...(t.invert !== undefined ? { invert: t.invert } : {}),
    ...(t.folderGain !== undefined ? { folderGain: t.folderGain } : {}),
    ...(t.sends !== undefined ? { sends: t.sends.map((x) => ({ to: x.to, level: x.level, post: x.post })) } : {}),
    ...(t.inserts !== undefined && t.inserts.length > 0 ? { inserts: t.inserts.map(ins) } : {}),
    ...(t.follow !== undefined && t.follow.length > 0 ? { follow: t.follow.map(fol) } : {}),
    ...(t.surroundPan !== undefined ? { surroundPan: copySurround(t.surroundPan) } : {})
  })
  const fol = (f: GraphFollow): Record<string, unknown> => ({ from: f.from, prop: f.prop, attack: f.attack, release: f.release, bipolar: f.bipolar, depth: f.depth, curve: f.curve, lo: f.lo, hi: f.hi, ...followTail(f) })
  const ins = (x: GraphInsert): Record<string, unknown> => ({
    kind: x.kind, bypass: x.bypass, mix: x.mix, params: x.params,
    ...(x.ir ? { ir: { clip: x.ir.clip, ...(x.ir.clip2 !== undefined ? { clip2: x.ir.clip2 } : {}), channels: x.ir.channels } } : {}),
    ...(x.key !== undefined ? { key: x.key } : {})
  })
  return JSON.stringify({
    master: g.master, ...(g.panLaw !== undefined ? { panLaw: g.panLaw } : {}),
    ...(g.clicks !== undefined && g.clicks.length > 0 ? { clicks: g.clicks, ...(g.clickGain !== undefined ? { clickGain: g.clickGain } : {}) } : {}),
    ...(g.masterInserts !== undefined && g.masterInserts.length > 0 ? { masterInserts: g.masterInserts.map(ins) } : {}),
    ...(g.tempo !== undefined && g.tempo.length > 0 ? { tempo: g.tempo } : {}),
    ...(g.masterFollow !== undefined && g.masterFollow.length > 0 ? { masterFollow: g.masterFollow.map(fol) } : {}),
    ...(g.masterFormat !== undefined ? { masterFormat: g.masterFormat } : {}),
    ...(g.objects !== undefined && g.objects.length > 0 ? { objects: g.objects.map(copyObject) } : {}),
    tracks: g.tracks.map(track)
  })
}

// ---- comps (DAW-CARRY-3d) ----

/** Structural subset of a take / comp (src/shared/music/comping.ts) so this file stays free of project-model imports. */
export interface CompTakeInput { id: string; sourceId: string; sourceStart: number; start: number; length: number }
export interface CompInput {
  id: string
  regions: { takeId: string; start: number; end: number }[]
  fadeLength: number
  fadeCurve: FadeShape
}

/**
 * Maps a comp onto ordinary audio clips of one track, so playback and offline render (the same mmrt::Engine) need no new
 * native path: a region is one clip (`offset` = take.sourceStart + clipStart - take.start), and a take change is an overlap
 * of the outgoing clip (fadeOut) and the incoming clip (fadeIn) over the crossfade window, using the engine's fade rule.
 * The window is centred on the edge (it starts floor(fadeLength / 2) before it, as `autoCrossfades`) and is shortened per
 * side to what the takes can supply (never past a take's audio) and to half of the adjacent region, down to a hard cut.
 * Where regions do not touch (a gap) the incoming clip fades in before its start and the outgoing clip is not extended.
 * Touching regions of one take need no fade. `handleOf` gives the loaded clip handle of a source id; a take without one
 * yields no clip (media missing). Pure and deterministic; clips come back sorted by start.
 */
export function compToClips(takes: readonly CompTakeInput[], comp: CompInput, handleOf: (sourceId: string) => number | undefined): MusicClipInput[] {
  const byId = new Map(takes.map((t) => [t.id, t]))
  // DAW-CARRY-4b cp3: sort by start and clamp each region to its take's bounds, so a hand-edited section can never give a
  // negative source offset or read past the take; regions that end up empty are dropped.
  const regs = comp.regions
    .map((r) => {
      const t = byId.get(r.takeId)
      return t ? { takeId: r.takeId, start: Math.max(r.start, t.start), end: Math.min(r.end, t.start + t.length) } : undefined
    })
    .filter((r): r is { takeId: string; start: number; end: number } => r !== undefined && r.end > r.start)
    .sort((a, b) => a.start - b.start || a.end - b.end)
  const F = Math.max(0, Math.floor(comp.fadeLength))
  const before = Math.floor(F / 2)
  const after = F - before
  const lead = regs.map(() => 0) // samples a clip starts before its region (fade in)
  const tail = regs.map(() => 0) // samples a clip runs past its region (fade out)
  for (let i = 1; i < regs.length; i++) {
    const a = regs[i - 1]
    const b = regs[i]
    if (F === 0 || (a.takeId === b.takeId && a.end === b.start)) continue
    const ta = byId.get(a.takeId)!
    const tb = byId.get(b.takeId)!
    lead[i] = Math.max(0, Math.min(before, Math.floor((a.end - a.start) / 2), b.start - tb.start))
    if (a.end === b.start) tail[i - 1] = Math.max(0, Math.min(after, Math.floor((b.end - b.start) / 2), ta.start + ta.length - b.start))
  }
  const out: MusicClipInput[] = []
  regs.forEach((r, i) => {
    const t = byId.get(r.takeId)!
    const handle = handleOf(t.sourceId)
    if (handle === undefined) return
    const start = r.start - lead[i]
    const len = r.end + tail[i] - start
    out.push({
      id: `${comp.id}:${i}`,
      startSample: start,
      lengthSamples: len,
      source: {
        kind: 'audio',
        handle,
        offset: t.sourceStart + (start - t.start),
        gain: 1,
        fadeIn: lead[i],
        fadeOut: tail[i],
        fadeInShape: comp.fadeCurve,
        fadeOutShape: comp.fadeCurve
      }
    })
  })
  return out.sort((a, b) => a.startSample - b.startSample || (a.id < b.id ? -1 : 1))
}
