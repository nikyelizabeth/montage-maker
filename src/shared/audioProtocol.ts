/**
 * Audio service protocol (ADR docs/spec/2026-11-04-daw-engine-adr.md §4). Source of truth for TypeScript; the native
 * service validates the same rules. Frames: 4-byte little-endian length of (type byte + payload), 1 type byte
 * (0 = JSON control message, 1 = binary PCM, reserved), payload. Pure: no Node or Electron imports.
 */
import { isBackendId, validateChoice, type BackendId, type DeviceChoice } from './audioDevices'
import { MAX_INSERTS, MAX_INSERT_PARAMS } from './audioInserts'
import { validMidiBatch, type MidiWireEvent } from './audioMidi'
import { validMidiDeviceId, validMidiInputIds } from './midiDevices'
import { MAX_GAIN, MAX_TRIM, MAX_SAMPLE, MAX_COUNT_IN_SAMPLES, MAX_INSERT_KIND, RESERVED_INSERT_KINDS, V1_MAX_INSERT_KIND, V1_MAX_INSERT_PARAMS, graphIrProblem, isValidId, validateGraphDescription, type GraphDescription } from './audioGraph'

import { SAMPLE_RATES as SHARED_SAMPLE_RATES, MAX_SUPPORTED_SAMPLE_RATE } from './music/timebase'
import { automationPartProblem, type AutomationPart } from './music/automationWire'
import { recordOnSignalProblem, type RecordOnSignalSettings } from './music/recordSafe'
import { HOST_GROUP_PROTOCOL, INSTRUMENT_SLOT, INSTRUMENT_SLOT_PROTOCOL, RACK_SLOT_PROTOCOL, PLUGIN_SLOT_FIELDS, validatePluginSlotRequest, type PluginSlotRequest } from './plugins/pluginSlotProtocol'
import { PLUGIN_STATE_FIELDS, PLUGIN_STATE_PROTOCOL, validatePluginStateRequest, type PluginStateRequest } from './plugins/pluginStateProtocol'
import { PLUGIN_EDITOR_FIELDS, PLUGIN_EDITOR_PROTOCOL, validatePluginEditorRequest, type PluginEditorRequest } from './plugins/pluginEditorProtocol'
import { MONITOR_FIELDS, MONITOR_PROTOCOL, validateMonitorRequest, type MonitorRequest } from './monitorProtocol'
import { LTC_FIELDS, LTC_PROTOCOL, validateLtcRequest, type LtcRequest } from './ltcProtocol'
import { sanitizeScopes, type ScopesReading } from './meterScopes'
import { NOTE_REPEAT_RATES, type NoteRepeatRate } from './music/noteRepeat'

const SAMPLE_RATES: readonly number[] = SHARED_SAMPLE_RATES

/**
 * Version 2 (ARCH-1) adds transport reports, latency, clock master, the null device and the `renderOffline` shape. Version 1
 * peers keep working: `hello` carries the client's highest version, the service answers with min(client, its own), and a
 * request that needs a newer version than the negotiated one is refused with "needs protocol N" (the validators here and in
 * the native service are version-independent; the version gate is a separate step, `requiredVersion`).
 * Version7 adds retry-safe MIDI input leases/acknowledgements; version6 peers retain prior requests.
 * Version9 (DAW-ASIO2) adds `deviceControlPanel` (the open ASIO driver's own settings window).
 * Version10 (DAW-ASIO2c) adds `measureRoundTrip` (§5) and the optional `outputChannelStart` of `openDevice` (§4).
 * Version11 (DAW-GAP-MT1) adds `loudnessTap` / `loudnessRead` / `loudnessReset` and the optional `loudness` object of `meters`.
 * Version12 (DAW-MC2) adds `setEngineWorkers` (multicore mixer graph: graph worker threads besides the audio thread).
 * Version13 (DAW-E3a2) adds the hosted plugin slot requests `pluginSlot*` and the `pluginSlot` event (shared/plugins/pluginSlotProtocol.ts).
 * Version14 (DAW-E3b) adds the instrument slot (`slot: -1` in `pluginSlot*` and the event) and the instrument track field
 * `plugin: true` (`instrumentPrepare`, `renderOffline` instruments): the track's hosted plugin instrument is its source.
 * Version15 (DAW-E4a) adds the plugin state requests `pluginState*` and the `pluginState` event (shared/plugins/pluginStateProtocol.ts).
 * Version16 (DAW-E5a) adds the plugin editor request `pluginEditor` and the `pluginEditor` event (shared/plugins/pluginEditorProtocol.ts).
 * Version17 (DAW-E6) adds `getPdc`: the engine's plugin delay compensation report (see PdcReport).
 * Version18 (DAW-E6c) adds `getPerf`: per-track/bus/master and per-core load for the performance panel
 * (reply checked by shared/music/perfDiagnostics.ts validPerfReport). A call switches per-node timing on; the service
 * switches it off 3 s after the last call.
 * Version19 (DAW-E6b) adds the optional `hostGroup` of `pluginSlotAdd` (hosting modes: plugins with the same token share a
 * host process), the `shared` flag and the `host-shared` restart reason of the `pluginSlot` event.
 * Version20 (DAW-E7c) adds `setAutomation`: the automation snapshot in ordered parts (shared/music/automationWire.ts,
 * design docs/spec/2026-11-12-automation-native-apply.md).
 * Version21 (DAW-G2) adds multi-output instruments: the optional `outputs` (1..8 stereo buses) of an instrument slot's
 * `pluginSlotAdd`, the optional `outputs: [{ id, bus }]` of a `plugin: true` instrument track (the graph tracks that play
 * its extra output buses), the `outputs` field of the `pluginSlot` event and `plugin.linkedOutputs` of instrumentStatus.
 * Version22 (MX-2b) adds input monitoring, cue mixes and talkback: monitorSource, monitorCue, monitorSend, monitorTalkback and
 * monitorStatus (shared/monitorProtocol.ts). Monitoring never enters the track graph.
 * Version23 (3589c, G4 format note) adds built-in insert kind 9 (parametricEq) and up to 32 insert params, in `setInsert`
 * and in graph chains. Field-level: only a request that uses them needs 23, so an older service never gets one it would refuse.
 * Version24 adds the graph `tempo` map (GraphTempoSeg: timeline samples + BPM, read by tempo-synced inserts) and the chorus /
 * flanger insert kinds 12 / 13. Field-level like 23.
 * Version25 adds the saturation / utility insert kinds 10 / 11. Field-level like 23.
 * Version26 adds `midiOutputSystem` (MTC leader: quarter frames and full frames sent by the MIDI output worker).
 * Version27 adds the convolution reverb insert kind 14. Field-level like 23.
 * Version28 adds the optional `ir` field on a convolution reverb position (setInsert and graph chains): the user impulse
 * response as loaded clip handles { clip, clip2?, channels }. Field-level like 23.
 * Version29 adds `measureSweep` (Acoustic Space Designer room measurement: plays an exponential sweep, records one input).
 * Version30 adds the stereo mode (0 stereo, 1 mid only, 2 side only) of the compressor (p9), gate (p10) and parametricEq
 * (p29). Field-level: only an insert whose stereo mode is not 0 needs 30 (an older service would ignore it and play stereo).
 */
export const PROTOCOL_VERSION = 45
/**
 * Version45 (IMM-objects) adds the graph `objects` list (audioGraph.ts GraphObject; native ObjectRenderer.h). Field-level: only a
 * graph with objects needs 45 (an older service would refuse the unknown graph field). The `object*` automation lanes are not in
 * the native engine yet: they stay TS-only until the follow-up checkpoint, so objects play at their base position.
 */
export const OBJECT_PROTOCOL = 45
/**
 * Version44 (MX-effects-pack) adds the phaser (kind 20), auto-filter (21), transient shaper (22), stereo imager (23) and bitcrusher
 * (24) inserts. Field-level: only a chain holding a kind 20..24 needs 44 (an older service would refuse the unknown processor type).
 * No new request type.
 */
export const CREATIVE_FX_PROTOCOL = 44
const FIRST_CREATIVE_KIND = 20
/**
 * Version43 (AU-creative-fx) adds the amp (kind 18) and cabinet (kind 19) inserts. Field-level: only a chain holding kind 18 or 19
 * needs 43 (an older service would refuse the unknown processor type). No new request type.
 */
export const AMP_CAB_PROTOCOL = 43
const AMP_KIND = 18
const CABINET_KIND = 19
/**
 * Version42 (R12b-disk-streaming-sampler) adds disk-streamed sampler samples. `streamBudget { bytes }` fixes the stream
 * pool's RAM budget (only before the first streamed sample plays). `streamClip { handle, sampleRate, frames, headFrames }`
 * announces a sample of `frames` frames of which only the head (headFrames rounded up to whole 4096-frame blocks; the reply's
 * `headFrames`) is streamed in like a clip (binary chunks + endClip with that length). A sampler zone using the handle then
 * asks main for further blocks with `streamNeed { handle, frame, frames }` events; main answers each with a binary chunk whose
 * flags = 1 (offset = frame; no clipAck). Unanswered asks time out on the service side. The service never opens media files:
 * main decodes (and decrypts) and answers from its own cache. Offline renders refuse streamed zones (load the sample fully).
 * `instrumentStatus` gains `stream { budgetBytes, samples, inFlight, loadedBlocks, evictedBlocks, starved, readFailures }`.
 */
export const STREAM_PROTOCOL = 42
/** Service-side limits of protocol 42 (native SampleStream.h / SampleStreamBroker.h). */
export const STREAM_BLOCK_FRAMES = 4096
export const STREAM_MIN_BUDGET_BYTES = 4 * 1024 * 1024
export const STREAM_MAX_BUDGET_BYTES = 8 * 1024 * 1024 * 1024
export const STREAM_MAX_HEAD_FRAMES = STREAM_BLOCK_FRAMES * 64
export const STREAM_MAX_FRAMES = 48000 * 3600
/** Binary chunk flags: 0 = clip chunk (credit-counted, clipAck), 1 = answer to a streamNeed ask (protocol 42). */
export const CHUNK_FLAG_STREAM_ANSWER = 1
/**
 * Version41 (R12b-low-latency-record-mode) adds `pdcLowLatency { on, tracks }`: while on, the listed graph tracks (armed /
 * monitored) and everything their signal reaches are never delayed to line up with slower tracks, so a live signal is late
 * only by its own path's plugin latency. Refused during a take; off restores the normal plan exactly. The reply (and every
 * getPdc reply from 41 on) carries `lowLatency` and `liveSamples`.
 */
export const LOW_LATENCY_PROTOCOL = 41
/**
 * Version40 (R12b-retrospective-midi-record) adds `midiRetroSet` / `midiRetroRead` / `midiRetroClear`: a per-input RAM ring
 * (native MidiRetroRing.h, 8192 packets, overwrite-oldest, wait-free for the MIDI callback) the control side reads without
 * consuming, so Capture MIDI can turn the last phrase into a clip. Independent of capture takes and leases.
 */
export const RETRO_MIDI_PROTOCOL = 40
/**
 * Version39 (R12b-resampling-b) lets a `recConfigure` track record an internal source instead of device inputs:
 * `{ source: 'track' | 'bus', id }` (that graph track's post-fader output) or `{ source: 'master', silence? }` (the master mix;
 * `silence` = the graph track left out of the mix while the take runs). Field-level: only a configuration with a source needs 39.
 * The status then reports per such track `source` and `tapLatency` (samples the recorded signal is late: its placement
 * compensation) and `sourceLost` when a recorded source left the project mid-take.
 */
export const RECORD_SOURCE_PROTOCOL = 39
/**
 * Version38 (R12b-hardware-inserts) adds the hardware insert kind 17 (send pair out, return pair in, measured round trip as
 * its latency) and the optional `outputChannel` of `measureRoundTrip` (the ping on that insert's send pair). Field-level: only
 * a chain with kind 17, or a ping on another pair than 1-2, needs 38.
 */
export const HARDWARE_INSERT_PROTOCOL = 38
const HARDWARE_INSERT_KIND = 17
/**
 * Version46 (IMM-calibration) adds `monitorCalibration`: trim, delay and output of every speaker of a non-stereo layout (N parallel
 * arrays, speakerCalibration.ts) plus the capped test burst. New request only; stereo keeps `monitorSpeakers` (37). PROTOCOL_VERSION
 * itself moves to 46 with the native handler (checkpoint 2); until then no service negotiates 46, so the request is never sent.
 */
export const MONITOR_CALIBRATION_PROTOCOL = 46
/**
 * Version37 (R12b-monitoring) adds `monitorSpeakers`: the active speaker set of the monitor section (speaker map, trim, distance
 * delay, bass management) applied at the device write only (src/shared/monitorSpeakers.ts). Older services simply never get it.
 */
export const MONITOR_SPEAKERS_PROTOCOL = 37
/**
 * Version36 (R12b) adds the surround master: the graph `masterFormat` and track `surroundPan` (audioGraph.ts), and the
 * surround automation lane kinds `surround*` of `setAutomation`. Field-level: only a graph that uses them, or a part with such a
 * lane, needs 36 (an older service would refuse the whole graph or part), so stereo projects keep working with older services.
 */
export const SURROUND_PROTOCOL = 36
/** Version35 adds the multiband compressor insert kind 16. Field-level like 23. */
export const MULTIBAND_PROTOCOL = 35
const MULTIBAND_KIND = 16
/**
 * Version34 adds follower targets on built-in inserts (`prop` 2 dry/wet, 3 parameter with `pos` / `param` / `min` / `max` /
 * `log`) and the graph's `masterFollow` list (master volume / master inserts). Field-level: only a graph that uses either
 * needs 34; plain volume / pan followers still need 33.
 */
export const FOLLOWER_TARGETS_PROTOCOL = 34
/**
 * Version33 adds the optional `follow` list on a graph track (audio followers: the engine follows an earlier track's
 * post-fader level and moves this track's volume / pan, audioGraph.ts GraphFollow). Field-level: only a graph with a
 * follower needs 33 (an older service refuses the unknown field).
 */
export const FOLLOWER_PROTOCOL = 33
/** Version32 adds the de-esser insert kind 15. Field-level like 23. */
export const DE_ESSER_PROTOCOL = 32
const DE_ESSER_KIND = 15
/**
 * Version31 adds the optional `key` field on a compressor / gate position of a graph chain (sidechain key input: graph index
 * of an earlier track). Field-level: only a graph with a key needs 31 (an older service would key from the insert's own input).
 */
export const STRIP_KEY_PROTOCOL = 31
/** First protocol version with a non-stereo mode on the compressor, gate or parametric EQ. */
export const STRIP_STEREO_MODE_PROTOCOL = 30
/** Insert kind -> index of its stereo mode parameter (native stereoModeIndex). */
const STEREO_MODE_PARAM: Readonly<Record<number, number>> = { 4: 9, 6: 10, 9: 29 }
/** First protocol version with `measureSweep`. */
export const MEASURE_SWEEP_PROTOCOL = 29
/** Longest sweep and tail `measureSweep` accepts, seconds (native mmdev::kSweepMaxSeconds / kSweepMaxTailSeconds). */
export const MAX_SWEEP_SECONDS = 30
export const MAX_SWEEP_TAIL_SECONDS = 15
/** Longest `measureSweep` recording in frames (sweep + tail at 192 kHz, +2 for rounding); chunk offsets stay below it. */
export const MAX_SWEEP_FRAMES = (MAX_SWEEP_SECONDS + MAX_SWEEP_TAIL_SECONDS) * 192_000 + 2
/**
 * Reply deadline of a measuring `measureSweep` (ms): the service plays and records sweep + tail before it answers, plus
 * 5 s of margin for the device to start (the native wait gives up 2.5 s after the expected end).
 */
export function sweepRequestMs(req: { seconds?: number; tailSeconds?: number }): number {
  const s = typeof req.seconds === 'number' && Number.isFinite(req.seconds) ? Math.min(MAX_SWEEP_SECONDS, Math.max(0, req.seconds)) : 6
  const t = typeof req.tailSeconds === 'number' && Number.isFinite(req.tailSeconds) ? Math.min(MAX_SWEEP_TAIL_SECONDS, Math.max(0, req.tailSeconds)) : 3
  return Math.ceil((s + t) * 1000) + 5000
}
/** First protocol version with the `ir` insert field (user impulse responses). */
export const CONV_USER_IR_PROTOCOL = 28
/** First protocol version with insert kind 14 (convolution reverb). */
export const CONV_REVERB_PROTOCOL = 27
const CONV_REVERB_KIND = 14
/** First protocol version with `midiOutputSystem`. */
export const MTC_SEND_PROTOCOL = 26
/** Most system messages in one `midiOutputSystem` request. */
export const MAX_MIDI_SYSTEM_PACKETS = 64
/** One MTC message for the output worker. bytes: [0xF1, dd] or the 10-byte full frame F0 7F dev 01 01 hr mn sc fr F7.
 *  dueNs: when to send it, on the service host clock (the clock of ltcPull nowHostNs / transport hostTimeNs), 0..2^53 ns. */
export interface MidiSystemPacket { bytes: number[]; dueNs: number }
/** `midiOutputSystem` reply: queued = accepted from this request; refused / sent = running totals for the port;
 *  nowHostNs = service host clock when the request was handled. */
export interface MidiOutputSystemReply { queued: number; refused: number; sent: number; nowHostNs: number }
/** Exactly the two MTC shapes the native validMtcSystemMessage accepts. */
export function validMtcSystemBytes(b: unknown): b is number[] {
  if (!Array.isArray(b) || !b.every((x) => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= 255)) return false
  if (b.length === 1) return b[0] === 0xf8 || b[0] === 0xfa || b[0] === 0xfb || b[0] === 0xfc // ST6a MIDI clock, start, continue, stop
  if (b.length === 3) return b[0] === 0xf2 && b[1] < 0x80 && b[2] < 0x80 // ST6a song position pointer
  if (b.length === 2) return b[0] === 0xf1 && b[1] < 0x80
  if (b.length !== 10 || b[0] !== 0xf0 || b[1] !== 0x7f || b[3] !== 0x01 || b[4] !== 0x01 || b[9] !== 0xf7) return false
  return b.slice(2, 9).every((x) => x < 0x80)
}
export function validMidiSystemPackets(v: unknown): v is MidiSystemPacket[] {
  return Array.isArray(v) && v.length <= MAX_MIDI_SYSTEM_PACKETS && v.every((p) => {
    if (typeof p !== 'object' || p === null || Array.isArray(p)) return false
    const o = p as Record<string, unknown>
    return Object.keys(o).length === 2 && validMtcSystemBytes(o['bytes']) && typeof o['dueNs'] === 'number' && Number.isInteger(o['dueNs']) && o['dueNs'] >= 0 && o['dueNs'] <= 2 ** 53
  })
}
export function parseMidiOutputSystemReply(v: unknown): MidiOutputSystemReply | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null
  const o = v as Record<string, unknown>
  const n = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0
  return n(o['queued']) && n(o['refused']) && n(o['sent']) && n(o['nowHostNs']) ? { queued: o['queued'], refused: o['refused'], sent: o['sent'], nowHostNs: o['nowHostNs'] } : null
}
/** First protocol version with insert kinds 10 / 11 (saturation, utility). */
export const SAT_UTILITY_PROTOCOL = 25
/** First protocol version with a graph `tempo` map and insert kinds 12 / 13 (chorus, flanger). */
export const TEMPO_MAP_PROTOCOL = 24
const V23_MAX_INSERT_KIND = 9
const SAT_UTILITY_KINDS: readonly number[] = [10, 11]
/** 3589c: first protocol version with insert kinds > 8 or more than 16 insert params. */
export const BUILTIN_FX_V2_PROTOCOL = 23
/** DAW-G2: first protocol version with multi-output instruments. */
export const MULTI_OUTPUT_PROTOCOL = 21
/** DAW-E7c: first protocol version with `setAutomation`. */
export const AUTOMATION_PROTOCOL = 20
/** DAW-E6c: first protocol version with `getPerf`. */
export const PERF_PROTOCOL = 18
/** DAW-E6: first protocol version with `getPdc`. */
export const PDC_PROTOCOL = 17
/** DAW-E6 `getPdc` reply: total = samples the master is late by after compensation (add to the output latency for video
 *  sync); limited = a compensating delay was clamped (65536 samples); tracks = own latency per graph track id (ids only). */
export type PdcReport = {
  totalSamples: number; limited: boolean; replans: number; tracks: Array<{ track: string; latencySamples: number }>
  /** 3589aa: master chain look-ahead + master plugin latency (samples). Absent from older services (= 0). */
  masterSamples?: number
  /** 3589aa: the whole live mix's delay against the timeline = totalSamples + masterSamples. Absent from older services
   *  (= totalSamples). totalSamples keeps its meaning (track PDC total, mixer display). */
  outputSamples?: number
  /** Protocol 41: low-latency record mode on. Absent from older services (= off). */
  lowLatency?: boolean
  /** Protocol 41: samples a live (monitored) signal is late by at the master, before the master chain and the device: the
   *  live path's own plugin latency in low-latency mode, totalSamples otherwise. */
  liveSamples?: number
}
/** Checks a `getPdc` reply (extra keys tolerated: newer service). The optional 3589aa fields must be valid when present. */
export function validPdcReport(v: unknown): v is PdcReport {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false
  const o = v as Record<string, unknown>
  const int = (x: unknown): boolean => typeof x === 'number' && Number.isInteger(x) && x >= 0
  const optInt = (x: unknown): boolean => x === undefined || int(x)
  return int(o['totalSamples']) && typeof o['limited'] === 'boolean' && int(o['replans']) && Array.isArray(o['tracks']) &&
    optInt(o['masterSamples']) && optInt(o['outputSamples']) && optInt(o['liveSamples']) &&
    (o['lowLatency'] === undefined || typeof o['lowLatency'] === 'boolean') &&
    (o['tracks'] as unknown[]).every((t) => typeof t === 'object' && t !== null && typeof (t as Record<string, unknown>)['track'] === 'string' &&
      int((t as Record<string, unknown>)['latencySamples']))
}
/** The report with the 3589aa fields filled in for older services (master 0, output = track total). */
export function pdcOutputFigures(r: PdcReport): { masterSamples: number; outputSamples: number } {
  return { masterSamples: r.masterSamples ?? 0, outputSamples: r.outputSamples ?? r.totalSamples }
}
/** DAW-E6-2 `pdcChanged` event (protocol 17 services built from DAW-E6-2 on): sent once per PDC re-plan (a hosted plugin
 *  changed its latency, a slot came or went, a look-ahead insert). `duringRecording` = a take was being recorded: the UI warns
 *  that the alignment changed mid-take (3560c). Same ids-and-numbers-only body as PdcReport. */
export type PdcChangedEvent = PdcReport & { duringRecording: boolean }
export function validPdcChangedEvent(v: unknown): v is PdcChangedEvent {
  return validPdcReport(v) && typeof (v as Record<string, unknown>)['duringRecording'] === 'boolean'
}
/** DAW-MC2: most graph worker threads the service runs besides the audio thread (native kMaxWorkers). */
export const MAX_ENGINE_WORKERS = 15
/** Frames per `measureRoundTrip` reply chunk (32 000 bytes of float32 = 42.7 KiB of base64, inside one JSON frame). */
export const ROUND_TRIP_CHUNK_FRAMES = 8000
/** Test hook: the largest simulated cable delay of `openNullDevice` (`loopbackDelayFrames`). */
export const MAX_LOOPBACK_DELAY_FRAMES = 4096
/** Highest 1-based input channel `measureRoundTrip` may record (mirrors mmrec::kMaxDeviceInputs). */
export const MAX_ROUND_TRIP_INPUT = 64
/** Highest 1-based first output of the pair a `measureRoundTrip` ping plays on (protocol 38; mirrors mmdsp::kHwCh). */
export const MAX_ROUND_TRIP_OUTPUT = 32
/** Frames per `renderPull` at most (32 KiB of float32 stereo = 43.7 KiB of base64, inside one JSON frame). */
export const MAX_RENDER_PULL_FRAMES = 4096
/** Largest `recPull` request; the service also limits a reply to about 45 KB of samples so the JSON frame stays under 64 KiB. */
export const MAX_REC_PULL_FRAMES = 4096
/** Largest `tunerRead` (the service ring holds 8192 frames and returns at most half of it). */
export const MAX_TUNER_READ_FRAMES = 4096
export const MIN_PROTOCOL_VERSION = 1
export const MAX_JSON_BYTES = 64 * 1024
export const MAX_BINARY_BYTES = 4 * 1024 * 1024
export const FRAME_JSON = 0
export const FRAME_BINARY = 1

export type AudioRequest =
  | { type: 'midiOutputSelect'; id: number; ids: string[] }
  | { type: 'midiOutputState' | 'midiClock'; id: number }
  | { type: 'midiOutputTestRead' | 'midiOutputDisconnect'; id: number; deviceId: string }
  | { type: 'midiOutputTestHold'; id: number; deviceId: string; on: boolean }
  /** cancel = drop this port's not-yet-sent system messages first (locate/stop). */
  | { type: 'midiOutputSystem'; id: number; deviceId: string; cancel: boolean; packets: MidiSystemPacket[] }
  | { type: 'midiBatch'; id: number; events: MidiWireEvent[] }
  | { type: 'midiStatus'; id: number }
  | { type: 'midiDevices'; id: number }
  | { type: 'midiCancel'; id: number }
  | { type: 'midiInputSelect'; id: number; ids: string[] }
  | { type: 'midiInputState'; id: number }
  | { type: 'midiInputPull'; id: number; deviceId: string }
  | { type: 'midiInputLease'; id: number; deviceId: string }
  | { type: 'midiInputAck'; id: number; deviceId: string; leaseId: number }
  | { type: 'midiInputCapture'; id: number; deviceId: string; on: boolean }
  | { type: 'midiSyncSet'; id: number; deviceId: string; on: boolean } // ST6a: MIDI clock/MTC bytes on or off for one input
  | { type: 'midiSyncPull'; id: number; deviceId: string } // ST6a: drain queued clock/MTC packets {data, receivedHostNs}
  /** Protocol 40: retrospective MIDI history of one input (RAM only). `on` true or false always starts an empty history. */
  | { type: 'midiRetroSet'; id: number; deviceId: string; on: boolean }
  /** Protocol 40: non-destructive read of up to 256 history packets with seq >= since (src/shared/music/retrospectiveMidiWire.ts). */
  | { type: 'midiRetroRead'; id: number; deviceId: string; since: number }
  /** Protocol 40: forget the history (locate, loop wrap, lock, project close); the history stays on. */
  | { type: 'midiRetroClear'; id: number; deviceId: string }
  | { type: 'midiInputDisconnect'; id: number; deviceId: string }
  | { type: 'midiInputInject'; id: number; deviceId: string; messages: number[][] }
  /** DAW-D8c checkpoint 4. Test-hooks services only: no production caller until checkpoint 7 lifts the refusal. */
  | { type: 'instrumentPrepare'; id: number; tracks: WireInstrumentTrack[] }
  | { type: 'instrumentActivate' | 'instrumentRetire' | 'instrumentStatus'; id: number }
  /**
   * Protocol 42 (R14xb/R14xbb): Labs note-repeat settings for the engine-clock repeater. Every field required.
   * Ranges match native + sanitizeNoteRepeat: swing 0..100, gate 1..100, fixedVelocity 1..127, bpm 1..999,
   * track uint32 (must be != 0 when enabled). Offline renders never receive a cell (live only).
   */
  /** MX-racksd (protocol 42, no bump): publish a compiled rack snapshot to the live rack on graph track `track` (control plane: macro changes). */
  | { type: 'rackSet'; id: number; track: string; snapshot: WireRackSnapshot }
  | { type: 'noteRepeatSet'; id: number; enabled: boolean; track: number; rate: NoteRepeatRate; swing: number; gate: number; velocityFollow: boolean; fixedVelocity: number; bpm: number }
  /** Test-only observer. Normal services refuse batches until a sound/output consumer is implemented. */
  | { type: 'midiTestRead'; id: number }
  | { type: 'hello'; id: number; version: number }
  | { type: 'ping'; id: number }
  | { type: 'getState'; id: number }
  | { type: 'shutdown'; id: number }
  | { type: 'selfTest'; id: number }
  // Device setup (DAW-B2)
  | { type: 'listBackends'; id: number }
  | { type: 'listDevices'; id: number; backend: BackendId }
  | ({ type: 'openDevice'; id: number } & DeviceChoice)
  | { type: 'closeDevice'; id: number }
  | { type: 'getDeviceState'; id: number }
  | { type: 'testTone'; id: number; on: boolean }
  /** Test hook only: the service accepts it just when started with `--test-hooks`. Simulates removing/re-plugging the output. */
  | { type: 'debugUnplug'; id: number; plugged: boolean }
  /** DAW-ASIO2 (v9): shows the open ASIO driver's settings window; the device is re-read afterwards. */
  | { type: 'deviceControlPanel'; id: number }
  /**
   * DAW-ASIO2c (v10): without `offset` plays the round-trip impulse once on the open output pair and records input 1 for
   * impulse + 1 s, then replies with the first chunk; with `offset` returns a further chunk of that last recording.
   */
  | { type: 'measureRoundTrip'; id: number; offset?: number; /** 1-based input to record, default 1 (HW-SCARLETT-2d). */ inputChannel?: number; /** Protocol 38: 1-based first output of the impulse pair, default 1. */ outputChannel?: number }
  /**
   * Protocol 29: no `offset` = play the room sweep (Hz, seconds, linear level 0..1; defaults 20 / 20000 / 6 / 0.5, tail 3 s)
   * on the open output pair and record `inputChannel`; the reply is the first chunk. `offset` = read the recording from there.
   */
  | { type: 'measureSweep'; id: number; offset?: number; inputChannel?: number; startHz?: number; endHz?: number; seconds?: number; level?: number; tailSeconds?: number }
  // Real-time engine (DAW-B3)
  | { type: 'setGraph'; id: number; graph: GraphDescription }
  /** DAW-E7c (protocol 20): one ordered part of the automation snapshot (see shared/music/automationWire.ts). */
  | ({ type: 'setAutomation'; id: number } & AutomationPart)
  | ({ type: 'transport'; id: number } & TransportAction)
  | { type: 'setTrack'; id: number; track: string; gain?: number; pan?: number; trim?: number; mute?: boolean; solo?: boolean; tap?: 0 | 1 | 2 }
  | { type: 'setMaster'; id: number; gain: number }
  /** DAW-C8: one insert position of a track chain (`track` = a graph track id, or "@master"). `kind` 0 empties the position. */
  | { type: 'setInsert'; id: number; track: string; pos: number; kind: number; bypass: boolean; mix: number; params: number[] }
  | { type: 'getEngineState'; id: number }
  /** Test hook only (`--test-hooks`, no device open): renders on a fixed clock and returns a checksum of the exact output. */
  | { type: 'renderBlocks'; id: number; sampleRate: number; frames: number; blockSize: number }
  // Protocol v2 (ARCH-1)
  /** Output/input latency in samples plus the sample rate (the same numbers as a transportState event, on demand). */
  | { type: 'getLatency'; id: number }
  | { type: 'getPdc'; id: number }
  /** Protocol 41: low-latency record mode; `tracks` = the live graph track ids (0..256, unique). Reply = a PdcReport. */
  | { type: 'pdcLowLatency'; id: number; on: boolean; tracks: string[] }
  | { type: 'getPerf'; id: number }
  | MonitorRequest // MX-2b (protocol 22)
  | LtcRequest // ST6b LTC reader / leader (protocol 22)
  /** The latest transportState snapshot, on demand. */
  | { type: 'getTransportState'; id: number }
  /** Who is the playback clock: 'audio' = the service (Music/Combined with a working device), 'video' = the preview clock (the service only follows). */
  | { type: 'setClockMaster'; id: number; master: ClockMaster }
  /** Rate of `transportState` events while playing; 0 = off. Default 30. Coalesced in the service; never touches the audio thread. */
  | { type: 'setTransportReports'; id: number; hz: number }
  /** Device-free clock: no audio device is opened; a fixed-rate clock drives the engine (silent). `manual` (test hooks only) = it only moves with `advanceNull`. */
  /** `loopbackDelayFrames` (test hooks only, DAW-ASIO2c): input 1 = output 1 delayed by that many frames for measureRoundTrip. */
  | { type: 'openNullDevice'; id: number; sampleRate: number; bufferFrames: number; manual?: boolean; loopbackDelayFrames?: number }
  /** Test hook (`--test-hooks`, manual null clock): advance the clock by `frames`, exactly. */
  | { type: 'advanceNull'; id: number; frames: number }
  /** Offline mix to a file: shape fixed now, implemented by DAW-B8 (the service answers "not implemented"). */
  | ({ type: 'renderOffline'; id: number } & OfflineRenderSpec)
  /** Facts about the pipe and the process for the security tests and diagnostics (DACL as SDDL, only-current-user flag). */
  | { type: 'getSecurity'; id: number }
  // Protocol v3 (DAW-B7a): decoded clip audio streamed from main. Chunks travel as binary frames (type 1, see shared/audioStream.ts).
  /** Announces an empty stereo float buffer of at most `frames` frames at the project rate under an opaque numeric `handle` (chosen by main; never a path). */
  | { type: 'loadClip'; id: number; handle: number; sampleRate: number; frames: number }
  /** Finishes a clip: `frames` is the real decoded length (<= the announced one). */
  | { type: 'endClip'; id: number; handle: number; frames: number }
  /** Frees a clip and everything streamed for it. */
  | { type: 'unloadClip'; id: number; handle: number }
  /** Frees a frame range of a clip (cache limit); the range can be streamed again later. */
  | { type: 'dropClipRange'; id: number; handle: number; offset: number; frames: number }
  /** Protocol 42: a disk-streamed sampler sample; only the head is streamed as a clip, the rest is asked for (streamNeed). */
  | { type: 'streamClip'; id: number; handle: number; sampleRate: number; frames: number; headFrames: number }
  /** Protocol 42: RAM budget of the stream pool (bytes); fixed once streaming started. */
  | { type: 'streamBudget'; id: number; bytes: number }
  // Protocol v4 (DAW-B8): offline render is pull based. `renderOffline` starts a session over the current graph (own engine, playback is
  // untouched); `renderPull` returns the next PCM (base64 in the reply, formatted per the spec); `renderCancel` ends the session.
  | { type: 'renderPull'; id: number; frames: number }
  | { type: 'renderCancel'; id: number }
  /** Test hooks only: record the real-time path's float output (headless fixed clock), then read its hash. */
  | { type: 'captureStart'; id: number; frames: number }
  | { type: 'captureRead'; id: number }
  /**
   * Protocol v8 (DAW-D16b) real-time bounce: arms a capture of the engine mix for the timeline range [startSample, startSample +
   * lengthSamples) while the transport plays it (lengthSamples 0 disarms). `bounceRead` drains up to `frames` captured frames:
   * `{ armed, frames, captured, done, broken, data }` with data = base64 float32 stereo interleaved. `broken` = a locate/loop or a
   * full ring interrupted the range (the bounce must fail).
   */
  | { type: 'bounceArm'; id: number; startSample: number; lengthSamples: number }
  | { type: 'bounceRead'; id: number; frames: number }
  // Protocol v5 (DAW-C2b): multitrack input recording. Track = index into the configured list (not a graph track id).
  /** Declares the recording tracks: per track the device input channel index of each of its 1..8 channels. Refused while recording; resets arm/gain/monitor. */
  | { type: 'recConfigure'; id: number; tracks: RecTrackSpec[] }
  /**
   * Arm, input gain (clamped 0..4 by the service) and software monitor for one recording track.
   * recordSafe: the service refuses to arm while set (turning it on disarms). recordOnSignal (refused while recording):
   * thresholdDb -96..0 dBFS, preRollSamples 0..480000; the service keeps nothing until the input (after gain) reaches the
   * threshold, then keeps from trigger − pre-roll. recConfigure resets both.
   */
  | { type: 'recTrack'; id: number; track: number; armed?: boolean; gain?: number; monitor?: RecMonitor; recordSafe?: boolean; recordOnSignal?: RecordOnSignalSettings }
  /**
   * Starts every armed track at the next block. DAW-C11 record window (timeline samples, from `planRecording`/`toNativeWindow`):
   * `origin` is the timeline sample of the first recorded block (default: the transport position, may be negative for a count-in),
   * `punchIn`/`punchOut` (exclusive) the kept range, `loopStart`/`loopEnd` a loop (every pass is a take). All optional.
   */
  | { type: 'recStart'; id: number; origin?: number; punchIn?: number; punchOut?: number; loopStart?: number; loopEnd?: number }
  /** Stops the audio side, drains the rings, replies with the final per-track counts. */
  | { type: 'recStop'; id: number }
  /** The `recStatus` event payload on demand (does not reset the peak). */
  | { type: 'recStatus'; id: number }
  /** Test hook: the null device receives a deterministic input signal on `channels` channels (0 = none). */
  | { type: 'setNullInput'; id: number; channels: number }
  /** Test hook: size, FNV hash and peak of what the in-memory test sink holds for one recording track. */
  | { type: 'recSinkRead'; id: number; track: number }
  /**
   * DAW-C5 pull model (like `renderPull`): takes up to `frames` captured frames of one track from the service's bounded queue.
   * Reply `{offset, frames, channels, data (base64 float32 LE, interleaved), remaining, dropped, recording}`; `offset` is the take
   * frame index of the first returned frame, so main can check the stream is gapless. The service never writes the audio anywhere.
   */
  | { type: 'recPull'; id: number; track: number; frames: number }
  /**
   * MU-7b tuner tap. `on` copies device input channel 0 into a bounded ring in the service (analysis only: never monitored,
   * never stored). `tunerRead` replies `{on, sampleRate, frames, position, data (base64 float32 LE mono)}` with the newest frames.
   */
  | { type: 'tunerTap'; id: number; on: boolean }
  | { type: 'tunerRead'; id: number; frames: number }
  /**
   * DAW-GAP-MT1 master loudness (protocol 11). `loudnessTap {on}` lets the audio thread copy its final output into a ring that
   * the service's control thread analyses (BS.1770-4: momentary, short-term, integrated, LRA, true peak); `on` starts a new
   * measurement. `loudnessRead` and `loudnessReset` (new measurement, tap stays on) reply with a {@link LoudnessReading};
   * while the tap is on every `meters` event carries the same object as `loudness`.
   */
  | { type: 'loudnessTap'; id: number; on: boolean }
  | { type: 'loudnessRead'; id: number }
  | { type: 'loudnessReset'; id: number }
  /**
   * DAW-MC2 (protocol 12). Graph worker threads besides the audio thread (0 = single thread, the default). Applied at once when no
   * device runs, otherwise at the next device (re)open; output is bit-identical for every count. Reply: `{workers, requested}`
   * (`workers` = threads running now; fewer than requested when the system refused some).
   */
  | { type: 'setEngineWorkers'; id: number; workers: number }
  /** DAW-E3a2 (protocol 13): hosted plugin slots (design section 14). */
  | PluginSlotRequest
  /** DAW-E4a (protocol 15): plugin state get/set (design section 10). */
  | PluginStateRequest
  /** DAW-E5a (protocol 16): plugin editor window (design section 15). */
  | PluginEditorRequest

/**
 * DAW-GAP-MT1 loudness reading. LUFS / LU / dB values; `null` = nothing measurable yet (silence, or not enough audio for the
 * window or the gates). Peaks are the maxima since the last reset. `drops` / `droppedFrames`: blocks the audio thread could not
 * copy because the analysis fell behind (that audio is missing from the measurement; never affects playback).
 */
export interface LoudnessReading {
  on: boolean
  sampleRate: number
  oversampling: number
  momentary: number | null
  shortTerm: number | null
  integrated: number | null
  lra: number | null
  momentaryMax: number | null
  shortTermMax: number | null
  truePeakL: number | null
  truePeakR: number | null
  samplePeakL: number | null
  samplePeakR: number | null
  frames: number
  drops: number
  droppedFrames: number
  /** Mastering scopes from the same tap (see meterScopes.ts); null when absent (older service) or malformed. */
  scopes: ScopesReading | null
}

/** Validates the `loudness` object of a `meters` event or a loudness reply; anything malformed gives null (never throws). */
export function sanitizeLoudness(v: unknown): LoudnessReading | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null
  const o = v as Record<string, unknown>
  const level = (k: string, lo: number, hi: number): number | null | undefined => {
    const x = o[k]
    if (x === null || x === undefined) return null
    return typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi ? x : undefined
  }
  const count = (k: string): number | undefined => {
    const x = o[k]
    return typeof x === 'number' && Number.isInteger(x) && x >= 0 ? x : undefined
  }
  if (typeof o['on'] !== 'boolean') return null
  const out: Record<string, unknown> = { on: o['on'] }
  for (const k of ['sampleRate', 'oversampling', 'frames', 'drops', 'droppedFrames']) {
    const c = count(k)
    if (c === undefined) return null
    out[k] = c
  }
  for (const k of ['momentary', 'shortTerm', 'integrated', 'momentaryMax', 'shortTermMax']) {
    const x = level(k, -200, 50)
    if (x === undefined) return null
    out[k] = x
  }
  const lra = level('lra', 0, 200)
  if (lra === undefined) return null
  out['lra'] = lra
  for (const k of ['truePeakL', 'truePeakR', 'samplePeakL', 'samplePeakR']) {
    const x = level(k, -400, 100)
    if (x === undefined) return null
    out[k] = x
  }
  out['scopes'] = sanitizeScopes(o['scopes'])
  return out as unknown as LoudnessReading
}

export type RecMonitor = 'off' | 'software'
export const REC_MONITORS: readonly RecMonitor[] = ['off', 'software']
export const MAX_REC_TRACKS = 32
export const MAX_REC_TRACK_CHANNELS = 8
export const MAX_REC_DEVICE_INPUTS = 64
export const MAX_REC_INPUT_GAIN = 4

/** The deterministic test input of `setNullInput` for frame `n` (counted from the request) of channel `ch`; exact in float32. */
export function nullInputSample(n: number, ch: number): number {
  return (((n * 7 + ch * 13) % 2048) - 1024) / 2048
}

/** `recStatus` event / reply. peak = max |sample| since the last event (the UI keeps the hold). */
export interface RecStatusReport {
  recording: boolean
  deviceInputs: number
  samplePosition: number
  startPosition: number
  /** DAW-C11: the recorder's own timeline position (next frame; negative during a count-in), its origin and the loop pass in progress. */
  recPosition?: number
  recOrigin?: number
  loopCycle?: number
  sinkDroppedFrames: number
  /** Protocol 39: a recorded internal source left the project during the take (that part of the take is silent). */
  sourceLost?: boolean
  tracks: {
    armed: boolean; gain: number; monitor: RecMonitor; peak: number; clipped: boolean; clippedSamples: number; recordedFrames: number; lostFrames: number
    /** Protocol 39: present on a track recording an internal source; tapLatency = samples it is late (latched at recStart). */
    source?: 'track' | 'master'; tapLatency?: number
    /** Present (true) only when set on the track; waitingForSignal only with recordOnSignal (armed and below the threshold). */
    recordSafe?: boolean; recordOnSignal?: boolean; waitingForSignal?: boolean
  }[]
}

/** Protocol 39: one `recConfigure` track recording an internal source (ids are graph track ids, never names or paths). */
export type RecSourceSpec = { source: 'track' | 'bus'; id: string } | { source: 'master'; silence?: string }
export type RecTrackSpec = number[] | RecSourceSpec
const MAX_REC_SOURCE_ID = 128

export function validateRecStatus(v: unknown): Checked<RecStatusReport> {
  if (!isPlain(v) || typeof v['recording'] !== 'boolean' || !Array.isArray(v['tracks']) || v['tracks'].length > MAX_REC_TRACKS) return bad('bad recording status')
  if (!whole(v['deviceInputs'], 0, MAX_REC_DEVICE_INPUTS) || !whole(v['samplePosition'], -MAX_COUNT_IN_SAMPLES, MAX_SAMPLE * 4) || !whole(v['startPosition'], -MAX_COUNT_IN_SAMPLES, MAX_SAMPLE * 4)) return bad('bad recording status')
  if (!whole(v['sinkDroppedFrames'], 0, Number.MAX_SAFE_INTEGER)) return bad('bad recording status')
  for (const k of ['recPosition', 'recOrigin']) if (v[k] !== undefined && !whole(v[k], -(2 ** 60), 2 ** 60)) return bad('bad recording status')
  if (v['loopCycle'] !== undefined && !whole(v['loopCycle'], 0, Number.MAX_SAFE_INTEGER)) return bad('bad recording status')
  for (const t of v['tracks'] as unknown[]) {
    if (!isPlain(t) || typeof t['armed'] !== 'boolean' || typeof t['clipped'] !== 'boolean' || !REC_MONITORS.includes(t['monitor'] as never)) return bad('bad recording track')
    if (!num(t['gain'], 0, MAX_REC_INPUT_GAIN) || !num(t['peak'], 0, 1e6)) return bad('bad recording track')
    for (const k of ['clippedSamples', 'recordedFrames', 'lostFrames']) if (!whole(t[k], 0, Number.MAX_SAFE_INTEGER)) return bad('bad recording track')
    if (t['source'] !== undefined && t['source'] !== 'track' && t['source'] !== 'master') return bad('bad recording track')
    if (t['tapLatency'] !== undefined && !whole(t['tapLatency'], 0, 2 ** 31 - 1)) return bad('bad recording track')
    for (const k of ['recordSafe', 'recordOnSignal', 'waitingForSignal']) if (t[k] !== undefined && typeof t[k] !== 'boolean') return bad('bad recording track')
  }
  if (v['sourceLost'] !== undefined && typeof v['sourceLost'] !== 'boolean') return bad('bad recording status')
  return { ok: true, value: v as unknown as RecStatusReport }
}

export type ClockMaster = 'audio' | 'video'
export const CLOCK_MASTERS: readonly ClockMaster[] = ['audio', 'video']

/** One timed audio event in integer samples (the sample-domain form of `AudioEvent` from `shared/montage/audio.ts`, whose times are float seconds). */
export interface OfflineMixEvent {
  /** 'music' or `panel:<index>`. */
  channel: string
  /** Opaque source id registered with the service (B7/B8); never a path, so protected media can stay inside the service. */
  source: string
  atSample: number
  inSample: number
  lengthSamples: number
  /** Source length in samples when the event loops, else absent. */
  loopSamples?: number
  gain: number
  fades?: { type: 'in' | 'out'; startSample: number; lengthSamples: number }[]
  /** Source samples played per output sample (clip speed). Absent = 1. */
  rate?: number
}

/** Deterministic offline render: same inputs and seed give byte-identical output. */
export interface OfflineRenderSpec {
  sampleRate: number
  startSample: number
  lengthSamples: number
  format: 'wav'
  bitDepth: 16 | 24 | 32
  dither: 'none' | 'tpdf'
  /** Seed of the dither generator (uint32). Required, so a render never depends on a clock. */
  seed: number
  /** Optional timed event list (the "mix migration" form); absent = render the current graph. */
  events?: OfflineMixEvent[]
  /** Test-hooks only (DAW-D8c 6b): render instrument tracks from a MIDI score; score sample times are relative to the render start. */
  instruments?: { tracks: WireInstrumentTrack[]; score: MidiWireEvent[] }
}

/** Lowest protocol version that understands a request type (1 for everything that existed before v2). */
export function requiredVersion(type: string, msg?: Record<string, unknown>): number {
  return (msg ? fieldLevelVersion(type, msg) : 0) || requestTypeVersion(type, msg) || baseTypeVersion(type)
}
/** Field-level rules for a request that carries a body (first match wins; 0 = none). Order is part of the contract. */
function fieldLevelVersion(type: string, msg: Record<string, unknown>): number {
  if (type === 'recConfigure' && Array.isArray(msg['tracks']) && (msg['tracks'] as unknown[]).some((t) => !Array.isArray(t))) return RECORD_SOURCE_PROTOCOL
  if (anyInsert(type, msg, (x) => typeof x['kind'] === 'number' && x['kind'] >= FIRST_CREATIVE_KIND)) return CREATIVE_FX_PROTOCOL
  if (anyInsert(type, msg, (x) => x['kind'] === AMP_KIND || x['kind'] === CABINET_KIND)) return AMP_CAB_PROTOCOL
  if (anyInsert(type, msg, (x) => x['kind'] === HARDWARE_INSERT_KIND)) return HARDWARE_INSERT_PROTOCOL
  if (type === 'measureRoundTrip' && msg['outputChannel'] !== undefined && msg['outputChannel'] !== 1) return HARDWARE_INSERT_PROTOCOL
  if (usesObjects(type, msg)) return OBJECT_PROTOCOL
  if (usesSurround(type, msg)) return SURROUND_PROTOCOL
  if (anyInsert(type, msg, (x) => x['kind'] === MULTIBAND_KIND)) return MULTIBAND_PROTOCOL
  if (usesFollowerTargets(type, msg)) return FOLLOWER_TARGETS_PROTOCOL
  if (usesFollow(type, msg)) return FOLLOWER_PROTOCOL
  if (anyInsert(type, msg, (x) => x['kind'] === DE_ESSER_KIND)) return DE_ESSER_PROTOCOL
  if (anyInsert(type, msg, (x) => x['key'] !== undefined)) return STRIP_KEY_PROTOCOL
  if (anyInsert(type, msg, usesStereoMode)) return STRIP_STEREO_MODE_PROTOCOL
  if (anyInsert(type, msg, (x) => x['ir'] !== undefined)) return CONV_USER_IR_PROTOCOL
  if (anyInsert(type, msg, (x) => x['kind'] === CONV_REVERB_KIND)) return CONV_REVERB_PROTOCOL
  if (anyInsert(type, msg, (x) => SAT_UTILITY_KINDS.includes(x['kind'] as number))) return SAT_UTILITY_PROTOCOL
  if (usesTempoMapFields(type, msg)) return TEMPO_MAP_PROTOCOL
  if (usesBuiltinFxV2(type, msg)) return BUILTIN_FX_V2_PROTOCOL // 3589c
  return 0
}
/** Type-level rules and the late field-level rules (first match wins; 0 = none). */
function requestTypeVersion(type: string, msg?: Record<string, unknown>): number {
  if (type === 'streamClip' || type === 'streamBudget') return STREAM_PROTOCOL
  if (type === 'noteRepeatSet') return STREAM_PROTOCOL // R14xb: protocol 42, new request only (no bump)
  if (type === 'rackSet') return RACK_SLOT_PROTOCOL // MX-racksd: protocol 42, new request only (no bump)
  if (msg && usesRack(type, msg)) return RACK_SLOT_PROTOCOL // MX-racksd: rack slots (-2 .. -4) and `rack` instrument tracks, field-level
  if (type === 'pdcLowLatency') return LOW_LATENCY_PROTOCOL
  if (type === 'midiRetroSet' || type === 'midiRetroRead' || type === 'midiRetroClear') return RETRO_MIDI_PROTOCOL
  if (type === 'measureSweep') return MEASURE_SWEEP_PROTOCOL
  if (type === 'midiOutputSystem') return MTC_SEND_PROTOCOL
  if (type === 'setAutomation') return AUTOMATION_PROTOCOL // DAW-E7c
  if (type === 'monitorSpeakers') return MONITOR_SPEAKERS_PROTOCOL
  if (type === 'monitorCalibration') return MONITOR_CALIBRATION_PROTOCOL
  if (Object.prototype.hasOwnProperty.call(MONITOR_FIELDS, type)) return MONITOR_PROTOCOL // MX-2b
  if (Object.prototype.hasOwnProperty.call(LTC_FIELDS, type)) return LTC_PROTOCOL // ST6b
  if (type === 'getPerf') return PERF_PROTOCOL // DAW-E6c
  if (type === 'getPdc') return PDC_PROTOCOL // DAW-E6
  if (Object.prototype.hasOwnProperty.call(PLUGIN_EDITOR_FIELDS, type)) return PLUGIN_EDITOR_PROTOCOL // DAW-E5a
  if (Object.prototype.hasOwnProperty.call(PLUGIN_STATE_FIELDS, type)) return PLUGIN_STATE_PROTOCOL // DAW-E4a
  if (msg && usesMultiOutput(type, msg)) return MULTI_OUTPUT_PROTOCOL // DAW-G2: field-level
  if (type === 'pluginSlotAdd' && msg && msg['hostGroup'] !== undefined) return HOST_GROUP_PROTOCOL // DAW-E6b: field-level
  if (msg && usesInstrumentPlugin(type, msg)) return INSTRUMENT_SLOT_PROTOCOL // DAW-E3b: field-level, same as the native gate
  return 0
}
/** Version ladder for the remaining request types (1 = existed before v2). */
function baseTypeVersion(type: string): number {
  return Object.prototype.hasOwnProperty.call(PLUGIN_SLOT_FIELDS, type) ? 13 : type === 'setEngineWorkers' ? 12 : V11_TYPES.has(type) ? 11 : type === 'measureRoundTrip' ? 10 : type === 'deviceControlPanel' ? 9 : V8_TYPES.has(type) ? 8 : V7_TYPES.has(type) ? 7 : V6_TYPES.has(type) ? 6 : V5_TYPES.has(type) ? 5 : V4_TYPES.has(type) ? 4 : V3_TYPES.has(type) ? 3 : V2_TYPES.has(type) ? 2 : 1
}
/** An insert entry (setInsert or graph chain) whose stereo mode parameter is set to mid only / side only. */
function usesStereoMode(x: Record<string, unknown>): boolean {
  const at = typeof x['kind'] === 'number' ? STEREO_MODE_PARAM[x['kind']] : undefined
  const p = x['params']
  return at !== undefined && Array.isArray(p) && p.length > at && p[at] !== 0
}
/** True when a `setInsert`, or a chain of a `setGraph`, has an entry matching `test`. */
function anyInsert(type: string, msg: Record<string, unknown>, test: (x: Record<string, unknown>) => boolean): boolean {
  if (type === 'setInsert') return test(msg)
  if (type !== 'setGraph' || !isPlain(msg['graph'])) return false
  const g = msg['graph']
  const chains: unknown[] = [g['masterInserts']]
  if (Array.isArray(g['tracks'])) for (const t of g['tracks']) if (isPlain(t)) chains.push(t['inserts'])
  return chains.some((c) => Array.isArray(c) && c.some((x) => isPlain(x) && test(x)))
}
/** IMM-objects: a `setGraph` with an `objects` list, or a `setAutomation` part with an `object*` lane. */
function usesObjects(type: string, msg: Record<string, unknown>): boolean {
  if (type === 'setAutomation') return Array.isArray(msg['lanes']) && msg['lanes'].some((l) => isPlain(l) && typeof l['kind'] === 'string' && l['kind'].startsWith('object'))
  return type === 'setGraph' && isPlain(msg['graph']) && msg['graph']['objects'] !== undefined
}
/** A `setGraph` with a non-empty `follow` list on any track. */
/** R12b: a `setGraph` with a `masterFormat` or a track `surroundPan`, or a `setAutomation` part with a surround lane. */
function usesSurround(type: string, msg: Record<string, unknown>): boolean {
  if (type === 'setAutomation') return Array.isArray(msg['lanes']) && msg['lanes'].some((l) => isPlain(l) && typeof l['kind'] === 'string' && l['kind'].startsWith('surround'))
  if (type !== 'setGraph' || !isPlain(msg['graph'])) return false
  const g = msg['graph']
  if (g['masterFormat'] !== undefined) return true
  return Array.isArray(g['tracks']) && g['tracks'].some((t) => isPlain(t) && t['surroundPan'] !== undefined)
}
function usesFollow(type: string, msg: Record<string, unknown>): boolean {
  if (type !== 'setGraph' || !isPlain(msg['graph']) || !Array.isArray(msg['graph']['tracks'])) return false
  return msg['graph']['tracks'].some((t) => isPlain(t) && Array.isArray(t['follow']) && t['follow'].length > 0)
}
/** A `setGraph` with a `masterFollow` list or a track follower on a built-in insert (prop 2 / 3). */
function usesFollowerTargets(type: string, msg: Record<string, unknown>): boolean {
  if (type !== 'setGraph' || !isPlain(msg['graph'])) return false
  const g = msg['graph']
  if (Array.isArray(g['masterFollow']) && g['masterFollow'].length > 0) return true
  return Array.isArray(g['tracks']) && g['tracks'].some((t) => isPlain(t) && Array.isArray(t['follow']) && t['follow'].some((f) => isPlain(f) && typeof f['prop'] === 'number' && f['prop'] >= 2))
}
/** 3589c: a `setInsert`, or a `setGraph` chain, with an insert kind or parameter count a protocol 22 service refuses. */
function usesBuiltinFxV2(type: string, msg: Record<string, unknown>): boolean {
  return anyInsert(type, msg, (x) => (typeof x['kind'] === 'number' && x['kind'] > V1_MAX_INSERT_KIND) || (Array.isArray(x['params']) && x['params'].length > V1_MAX_INSERT_PARAMS))
}
/** A `setGraph` with a `tempo` map, or an insert kind above 9 anywhere: a protocol 23 service refuses both. */
function usesTempoMapFields(type: string, msg: Record<string, unknown>): boolean {
  if (type === 'setGraph' && isPlain(msg['graph']) && msg['graph']['tempo'] !== undefined) return true
  return anyInsert(type, msg, (x) => typeof x['kind'] === 'number' && x['kind'] > V23_MAX_INSERT_KIND)
}
/** MX-racksd: the request addresses a rack slot (-2 .. -4) or carries a `rack` instrument track. */
function usesRack(type: string, msg: Record<string, unknown>): boolean {
  if (Object.prototype.hasOwnProperty.call(PLUGIN_SLOT_FIELDS, type)) return typeof msg['slot'] === 'number' && msg['slot'] < INSTRUMENT_SLOT
  const ins = type === 'renderOffline' ? (msg['instruments'] as Record<string, unknown> | undefined)?.['tracks'] : type === 'instrumentPrepare' ? msg['tracks'] : undefined
  return Array.isArray(ins) && ins.some((t) => isPlain(t) && 'rack' in t)
}
/** DAW-E3b: the request addresses an instrument slot (slot -1) or carries a `plugin: true` instrument track (protocol 14). */
function usesInstrumentPlugin(type: string, msg: Record<string, unknown>): boolean {
  if (Object.prototype.hasOwnProperty.call(PLUGIN_SLOT_FIELDS, type)) return msg['slot'] === INSTRUMENT_SLOT
  const ins = type === 'renderOffline' ? (msg['instruments'] as Record<string, unknown> | undefined)?.['tracks'] : type === 'instrumentPrepare' ? msg['tracks'] : undefined
  return Array.isArray(ins) && ins.some((t) => isPlain(t) && 'plugin' in t)
}
/** DAW-G2: the request asks for a multi-output instrument (slot `outputs` or an instrument track's `outputs`). */
function usesMultiOutput(type: string, msg: Record<string, unknown>): boolean {
  if (type === 'pluginSlotAdd') return msg['outputs'] !== undefined
  const ins = type === 'renderOffline' ? (msg['instruments'] as Record<string, unknown> | undefined)?.['tracks'] : type === 'instrumentPrepare' ? msg['tracks'] : undefined
  return Array.isArray(ins) && ins.some((t) => isPlain(t) && 'outputs' in t)
}
const V11_TYPES = new Set(['loudnessTap', 'loudnessRead', 'loudnessReset'])
const V8_TYPES = new Set(['bounceArm', 'bounceRead'])
/** DAW-D16b: longest real-time bounce the service arms (30 minutes at the highest rate). */
export const MAX_BOUNCE_SAMPLES = 1800 * 384000
const V7_TYPES = new Set(['midiInputLease', 'midiInputAck', 'instrumentPrepare', 'instrumentActivate', 'instrumentRetire', 'instrumentStatus'])
export const MAX_INSTRUMENT_TRACKS = 8
/** DAW-D9: synth voice for one instrument track (mirrors `mmsynth::Parameters`; all ten fields required when present). */
export interface WireVoice { attack: number; decay: number; sustain: number; release: number; filter: boolean; cutoff: number; q: number; lfoHz: number; lfoDepth: number; gain: number }
/** `plugin: true` (DAW-E3b, protocol 14): the track's hosted plugin instrument (its instrument slot -1) is the source. */
export interface WireInstrumentTrack { id: string; track: number; voice?: WireVoice; sampler?: WireSampler; plugin?: true; outputs?: WireInstrumentOutput[]; rack?: WireRack }
/**
 * MX-racksd (protocol 42): an instrument RACK track: `slots` hosted instruments (rack slot k = plugin slot -1 - k, added with
 * `pluginSlotAdd`) played by one fan-out source routed by `snapshot` (the output of `compileRackSnapshot`). Mirrors native
 * parseWireRack / mmrack::Snapshot; exclusive with voice / sampler / plugin / outputs.
 */
export interface WireRackLayer { slot: number; keyLo: number; keyHi: number; keyFade: number; velLo: number; velHi: number; velFade: number; gain: number; passThrough: boolean }
export interface WireRackSnapshot { voiceCap: number; policy: 'dropOldest' | 'dropNewest'; layers: WireRackLayer[] }
export interface WireRack { slots: number; snapshot: WireRackSnapshot }
export const MAX_RACK_SLOTS = 4
export const MAX_RACK_LAYERS = 8
export const MAX_RACK_VOICES = 64
const RACK_LAYER_KEYS = ['slot', 'keyLo', 'keyHi', 'keyFade', 'velLo', 'velHi', 'velFade', 'gain', 'passThrough']
/** Same ranges as native parseRackSnapshot; `hosted` = the rack's hosted slot count (a running layer must name one of them). */
export function validWireRackSnapshot(v: unknown, hosted: number): boolean {
  if (!isPlain(v) || Object.keys(v).some((k) => k !== 'voiceCap' && k !== 'policy' && k !== 'layers')) return false
  if (!whole(v['voiceCap'], 1, MAX_RACK_VOICES) || (v['policy'] !== 'dropOldest' && v['policy'] !== 'dropNewest')) return false
  const layers = v['layers']
  if (!Array.isArray(layers) || layers.length > MAX_RACK_LAYERS) return false
  return layers.every((l) => {
    if (!isPlain(l) || Object.keys(l).some((k) => !RACK_LAYER_KEYS.includes(k)) || RACK_LAYER_KEYS.some((k) => !(k in l))) return false
    if (!whole(l['slot'], -1, 1023) || !whole(l['keyLo'], 0, 127) || !whole(l['keyHi'], 0, 127) || !whole(l['keyFade'], 0, 127)) return false
    if (!whole(l['velLo'], 0, 127) || !whole(l['velHi'], 0, 127) || !whole(l['velFade'], 0, 127) || !num(l['gain'], 0, 16) || typeof l['passThrough'] !== 'boolean') return false
    if ((l['keyLo'] as number) > (l['keyHi'] as number) || (l['velLo'] as number) > (l['velHi'] as number)) return false
    return l['passThrough'] === true || ((l['slot'] as number) >= 0 && (l['slot'] as number) < hosted)
  })
}
function validWireRack(v: unknown): boolean {
  return isPlain(v) && Object.keys(v).every((k) => k === 'slots' || k === 'snapshot') && whole(v['slots'], 1, MAX_RACK_SLOTS) && validWireRackSnapshot(v['snapshot'], v['slots'] as number)
}
/** DAW-G2 (protocol 21): graph track `id` plays output bus `bus` (1..7) of the plugin instrument (plugin tracks only). */
export interface WireInstrumentOutput { id: string; bus: number }
/** DAW-G2: stereo output buses of one hosted instrument (native mmsynth::kPluginMaxOutputs). */
export const MAX_INSTRUMENT_OUTPUTS = 8
/** DAW-D10 cp4d: a sampler track. Zones reference already-loaded clip handles (loadClip), never paths or bytes. Mirrors native parseWireSampler. */
export interface WireSamplerZone {
  clip: number; lowNote?: number; highNote?: number; lowVel?: number; highVel?: number; rrIndex?: number; rootNote?: number
  tuneCents?: number; startOffset?: number; gain?: number; attack?: number; decay?: number; sustain?: number; release?: number
}
export interface WireSampler { voices?: number; zones: WireSamplerZone[] }
/** Capacity only (FIL-SAMPLER-1): 1024 zones. Budget: 1024 zones x ~0.5 MB typical decoded clip (many zones share one clip) stays well under the clip cache. Must equal native kSamplerMaxZones. */
export const MAX_SAMPLER_ZONES = 1024
export const MAX_SAMPLER_VOICES = 32
const SAMPLER_ZONE_RANGES: Record<string, [number, number, boolean]> = {
  lowNote: [0, 127, true], highNote: [0, 127, true], lowVel: [1, 127, true], highVel: [1, 127, true], rrIndex: [0, 1023, true], rootNote: [0, 127, true],
  tuneCents: [-4800, 4800, false], startOffset: [0, 2147483648, false], gain: [0, 4, false], attack: [0, 10, false], decay: [0, 10, false], sustain: [0, 1, false], release: [0, 10, false],
}
export function validWireSampler(v: unknown): v is WireSampler {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false
  const o = v as Record<string, unknown>
  if (Object.keys(o).some((k) => k !== 'voices' && k !== 'zones')) return false
  if ('voices' in o && !(typeof o['voices'] === 'number' && Number.isInteger(o['voices']) && o['voices'] >= 1 && o['voices'] <= MAX_SAMPLER_VOICES)) return false
  const zones = o['zones']
  if (!Array.isArray(zones) || zones.length < 1 || zones.length > MAX_SAMPLER_ZONES) return false
  return zones.every((z) => {
    if (typeof z !== 'object' || z === null || Array.isArray(z)) return false
    const zo = z as Record<string, unknown>
    if (!(typeof zo['clip'] === 'number' && Number.isInteger(zo['clip']) && zo['clip'] >= 1 && zo['clip'] <= 0xffffffff)) return false
    for (const k of Object.keys(zo)) {
      if (k === 'clip') continue
      const r = SAMPLER_ZONE_RANGES[k]
      const x = zo[k]
      if (!r || typeof x !== 'number' || !Number.isFinite(x) || x < r[0] || x > r[1] || (r[2] && !Number.isInteger(x))) return false
    }
    const lo = (zo['lowNote'] ?? 0) as number, hi = (zo['highNote'] ?? 127) as number, vl = (zo['lowVel'] ?? 1) as number, vh = (zo['highVel'] ?? 127) as number
    return lo <= hi && vl <= vh
  })
}
/** Same ranges as the native parseWireVoice (cutoff upper bound is the 96 kHz limit; the service re-checks it per sample rate). */
export const maxCutoffForRate = (sampleRate: number): number => Math.min(MAX_SUPPORTED_SAMPLE_RATE, sampleRate) * 0.45
/** `sampleRate` (when known, e.g. an offline render) tightens the cutoff limit to 0.45 x that rate. */
export function validWireVoice(v: unknown, sampleRate?: number): v is WireVoice {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false
  const o = v as Record<string, unknown>
  const keys = ['attack', 'decay', 'sustain', 'release', 'filter', 'cutoff', 'q', 'lfoHz', 'lfoDepth', 'gain']
  if (Object.keys(o).length !== keys.length || keys.some((k) => !(k in o)) || typeof o['filter'] !== 'boolean') return false
  return num(o['attack'], 0, 10) && num(o['decay'], 0, 10) && num(o['sustain'], 0, 1) && num(o['release'], 0, 10) && num(o['cutoff'], 20, sampleRate ? maxCutoffForRate(sampleRate) : MAX_SUPPORTED_SAMPLE_RATE * 0.45) &&
    num(o['q'], 0.1, 1) && num(o['lfoHz'], 0, 20) && num(o['lfoDepth'], 0, 1) && num(o['gain'], 0, 0.25)
}
export const MAX_OFFLINE_SCORE = 4096
const V6_TYPES = new Set(['midiBatch', 'midiStatus', 'midiTestRead', 'midiDevices', 'midiCancel', 'midiInputSelect', 'midiInputState', 'midiInputPull', 'midiInputInject', 'midiInputCapture', 'midiInputDisconnect', 'midiSyncSet', 'midiSyncPull'])
for (const type of ['midiOutputSelect', 'midiOutputState', 'midiOutputTestRead', 'midiOutputTestHold', 'midiOutputDisconnect', 'midiClock']) V6_TYPES.add(type)
const V5_TYPES = new Set(['recConfigure', 'recTrack', 'recStart', 'recStop', 'recStatus', 'setNullInput', 'recSinkRead', 'recPull', 'setInsert', 'tunerTap', 'tunerRead'])
const V4_TYPES = new Set(['renderPull', 'renderCancel', 'captureStart', 'captureRead'])
const V3_TYPES = new Set(['loadClip', 'endClip', 'unloadClip', 'dropClipRange'])
/** Handles are u32 >= 1; a clip holds at most 2^32-1 frames (the chunk offset is a u32). */
export const MAX_CLIP_HANDLE = 0xffffffff
export const MAX_CLIP_FRAMES_PROTOCOL = 0xffffffff
const V2_TYPES = new Set(['getLatency', 'getTransportState', 'setClockMaster', 'setTransportReports', 'openNullDevice', 'advanceNull', 'renderOffline', 'getSecurity'])

/** MX5a: the most insert positions a `meters` track entry reports gain reduction for. */
export const MAX_GR_POSITIONS = 16
/**
 * MX5a: the optional `gr` array of one `meters` track entry: gain reduction in dB per insert position (<= 0, 0 = none or bypassed).
 * Anything malformed (not an array, too long, non-finite, a positive value) is refused as a whole: null, never thrown.
 */
export function sanitizeInsertGr(raw: unknown): number[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_GR_POSITIONS) return null
  for (const v of raw) if (typeof v !== 'number' || !Number.isFinite(v) || v > 0 || v < -200) return null
  return raw.map((v) => (v === 0 ? 0 : (v as number)))
}

/**
 * MX5d: the optional `pgr` array of one `meters` track entry: gain reduction (dB, <= 0) each hosted plugin effect slot reports,
 * by slot; null = that slot reports none (distinct from 0 = nothing reduced or bypassed). Same range rule as `gr`: anything
 * malformed (not an array, too long, non-finite, a positive value, a non-null non-number) is refused as a whole, and an array with
 * no value at all is null: never thrown.
 */
export function sanitizePluginGr(raw: unknown): (number | null)[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_GR_POSITIONS) return null
  let any = false
  for (const v of raw) {
    if (v === null) continue
    if (typeof v !== 'number' || !Number.isFinite(v) || v > 0 || v < -200) return null
    any = true
  }
  return any ? raw.map((v) => (v === null ? null : v === 0 ? 0 : (v as number))) : null
}

/** The version both sides speak: the lower of the two, or null when the client is older than we support. */
export function negotiateVersion(clientVersion: number, serverVersion = PROTOCOL_VERSION): number | null {
  if (!Number.isInteger(clientVersion) || clientVersion < MIN_PROTOCOL_VERSION) return null
  return Math.min(clientVersion, serverVersion)
}

/** `atSample` = output sample at which the command takes effect (sample accurate); absent = start of the next block. */
export type TransportAction =
  | { action: 'play' | 'stop'; atSample?: number }
  | { action: 'locate'; position: number; atSample?: number }
  | { action: 'loop'; start: number; end: number; enabled: boolean; atSample?: number }

export type AudioReply =
  | { type: 'reply'; id: number; ok: true; result: Record<string, unknown> }
  | { type: 'reply'; id: number; ok: false; error: string }

/** `engineStats`: playing, position, clock, graphGen, xruns (device), callbackOverruns, lateCommands, cpuLoad, cpuPeak (fractions of the time budget);
 *  DAW-MC2: workers (graph worker threads running), parallelRuns, worstJoinUs (worst level-barrier wait of one run, microseconds). */
export type AudioEvent = { type: 'event'; name: 'state' | 'meters' | 'deviceState' | 'engineStats' | 'transportState' | 'deviceLost' | 'deviceRestored' | 'deviceReset' | 'clipAck' | 'recStatus' | 'pluginSlot' | 'pluginState' | 'pluginEditor' | 'pdcChanged' | 'streamNeed'; data: Record<string, unknown> }

/**
 * `transportState` (v2), published by the service's control thread from atomics the audio callback updates (never by the callback):
 *  - samplePosition: engine playhead (project samples) as of `hostTimeNs`;
 *  - hostTimeNs: the service's monotonic clock (ns, QueryPerformanceCounter) when that position was current. A follower extrapolates:
 *    position(now) = samplePosition + (now - hostTimeNs) * sampleRate / 1e9 while playing, then subtracts `outputLatencySamples`
 *    to get what is audible;
 *  - outputLatencySamples / inputLatencySamples: reported by the device (0 for the null device);
 *  - sampleRate, playing, xruns (device underruns since open), seq (increments per report; gaps = dropped reports);
 *  - clockSource: 'device' | 'null'; master: 'audio' | 'video'; syncState: 'locked' (device clock, master audio),
 *    'following' (master video), 'fallback' (null clock after a device loss).
 */
export interface TransportState {
  samplePosition: number
  hostTimeNs: number
  outputLatencySamples: number
  inputLatencySamples: number
  sampleRate: number
  playing: boolean
  xruns: number
  seq: number
  /** The service clock when this report was built (>= hostTimeNs). A follower's "now" in service time =
   *  reportTimeNs + (its own clock now - its own clock at arrival); see `serviceNowNs`. Absent in reports from older builds. */
  reportTimeNs?: number
  clockSource: 'device' | 'null'
  master: ClockMaster
  syncState: 'locked' | 'following' | 'fallback'
}

/** Checks the payload of a transportState event or a getTransportState/getLatency reply (extra keys are tolerated: newer service). */
export function validateTransportState(v: unknown): Checked<TransportState> {
  if (!isPlain(v)) return bad('bad transport state')
  const w = (k: string, hi: number) => whole(v[k], 0, hi)
  // samplePosition is negative during a count-in (the transport runs before timeline 0).
  if (!whole(v['samplePosition'], -MAX_COUNT_IN_SAMPLES, MAX_SAMPLE * 4) || !w('hostTimeNs', Number.MAX_SAFE_INTEGER) || !w('seq', Number.MAX_SAFE_INTEGER)) return bad('bad position or time')
  if (!w('outputLatencySamples', 2 ** 32) || !w('inputLatencySamples', 2 ** 32) || !w('xruns', 2 ** 32)) return bad('bad latency or xruns')
  if (v['reportTimeNs'] !== undefined && !w('reportTimeNs', Number.MAX_SAFE_INTEGER)) return bad('bad report time')
  if (!SAMPLE_RATES.includes(v['sampleRate'] as never)) return bad('unsupported sample rate')
  if (typeof v['playing'] !== 'boolean') return bad('bad playing flag')
  if (v['clockSource'] !== 'device' && v['clockSource'] !== 'null') return bad('bad clock source')
  if (!CLOCK_MASTERS.includes(v['master'] as never)) return bad('bad master')
  if (v['syncState'] !== 'locked' && v['syncState'] !== 'following' && v['syncState'] !== 'fallback') return bad('bad sync state')
  return { ok: true, value: v as unknown as TransportState }
}

/** The service clock "now", from a report received `sinceArrivalMs` ago on the caller's own clock (falls back to the sample's host time). */
export function serviceNowNs(s: TransportState, sinceArrivalMs: number): number {
  return (s.reportTimeNs ?? s.hostTimeNs) + Math.max(0, sinceArrivalMs) * 1e6
}

/** Position the listener hears at `nowNs` (service monotonic clock), from a report: extrapolated while playing, minus output latency. */
export function audiblePositionAt(s: TransportState, nowNs: number): number {
  const elapsed = s.playing ? Math.max(0, Math.round(((nowNs - s.hostTimeNs) * s.sampleRate) / 1e9)) : 0
  return Math.max(0, s.samplePosition + elapsed - s.outputLatencySamples)
}
export type AudioMessage = AudioRequest | AudioReply | AudioEvent

/** Request type -> the fields it may carry besides `type` and `id`. */
const REQUEST_FIELDS: Record<string, readonly string[]> = {
  hello: ['version'],
  ping: [],
  getState: [],
  shutdown: [],
  selfTest: [],
  listBackends: [],
  listDevices: ['backend'],
  openDevice: ['backend', 'outputId', 'inputId', 'sampleRate', 'bufferFrames', 'outputChannelStart'],
  closeDevice: [],
  getDeviceState: [],
  testTone: ['on'],
  debugUnplug: ['plugged'],
  deviceControlPanel: [],
  measureRoundTrip: ['offset', 'inputChannel', 'outputChannel'],
  measureSweep: ['offset', 'inputChannel', 'startHz', 'endHz', 'seconds', 'level', 'tailSeconds'],
  setGraph: ['graph'],
  setAutomation: ['gen', 'part', 'parts', 'lanes'],
  transport: ['action', 'position', 'atSample', 'start', 'end', 'enabled'],
  setTrack: ['track', 'gain', 'pan', 'trim', 'mute', 'solo', 'tap'],
  setMaster: ['gain'],
  setInsert: ['track', 'pos', 'kind', 'bypass', 'mix', 'params', 'ir'],
  getEngineState: [],
  renderBlocks: ['sampleRate', 'frames', 'blockSize'],
  getLatency: [],
  getPdc: [],
  pdcLowLatency: ['on', 'tracks'],
  getPerf: [],
  getTransportState: [],
  setClockMaster: ['master'],
  setTransportReports: ['hz'],
  openNullDevice: ['sampleRate', 'bufferFrames', 'manual', 'loopbackDelayFrames'],
  advanceNull: ['frames'],
  renderOffline: ['sampleRate', 'startSample', 'lengthSamples', 'format', 'bitDepth', 'dither', 'seed', 'events', 'instruments'],
  getSecurity: [],
  loadClip: ['handle', 'sampleRate', 'frames'],
  endClip: ['handle', 'frames'],
  unloadClip: ['handle'],
  dropClipRange: ['handle', 'offset', 'frames'],
  streamClip: ['handle', 'sampleRate', 'frames', 'headFrames'],
  streamBudget: ['bytes'],
  renderPull: ['frames'],
  renderCancel: [],
  captureStart: ['frames'],
  captureRead: [],
  bounceArm: ['startSample', 'lengthSamples'],
  bounceRead: ['frames'],
  recConfigure: ['tracks'],
  recTrack: ['track', 'armed', 'gain', 'monitor', 'recordSafe', 'recordOnSignal'],
  recStart: ['origin', 'punchIn', 'punchOut', 'loopStart', 'loopEnd'],
  recStop: [],
  recStatus: [],
  midiBatch: ['events'],
  midiStatus: [],
  midiDevices: [],
  midiCancel: [],
  midiInputSelect: ['ids'],
  midiOutputSelect: ['ids'],
  midiOutputState: [],
  midiClock: [],
  midiOutputTestRead: ['deviceId'],
  midiOutputDisconnect: ['deviceId'],
  midiOutputTestHold: ['deviceId', 'on'],
  midiOutputSystem: ['deviceId', 'cancel', 'packets'],
  midiInputState: [],
  midiInputPull: ['deviceId'],
  midiInputLease: ['deviceId'],
  midiInputAck: ['deviceId', 'leaseId'],
  midiInputCapture: ['deviceId', 'on'],
  midiSyncSet: ['deviceId', 'on'],
  midiSyncPull: ['deviceId'],
  midiRetroSet: ['deviceId', 'on'],
  midiRetroRead: ['deviceId', 'since'],
  midiRetroClear: ['deviceId'],
  midiInputDisconnect: ['deviceId'],
  midiInputInject: ['deviceId', 'messages'],
  midiTestRead: [],
  instrumentPrepare: ['tracks'],
  instrumentActivate: [],
  instrumentRetire: [],
  instrumentStatus: [],
  noteRepeatSet: ['enabled', 'track', 'rate', 'swing', 'gate', 'velocityFollow', 'fixedVelocity', 'bpm'],
  rackSet: ['track', 'snapshot'],
  setNullInput: ['channels'],
  recSinkRead: ['track'],
  recPull: ['track', 'frames'],
  tunerTap: ['on'],
  tunerRead: ['frames'],
  loudnessTap: ['on'],
  loudnessRead: [],
  loudnessReset: [],
  setEngineWorkers: ['workers'],
  ...PLUGIN_SLOT_FIELDS,
  ...PLUGIN_STATE_FIELDS,
  ...PLUGIN_EDITOR_FIELDS,
  ...MONITOR_FIELDS,
  ...LTC_FIELDS,
}
const EVENT_NAMES = new Set(['state', 'meters', 'deviceState', 'engineStats', 'transportState', 'deviceLost', 'deviceRestored', 'deviceReset', 'clipAck', 'recStatus', 'pluginSlot', 'pluginState', 'pluginEditor', 'pdcChanged', 'streamNeed'])
export const MAX_OFFLINE_EVENTS = 256
export const MAX_OFFLINE_FADES = 4
const BUFFER_SIZES: readonly number[] = [16, 32, 64, 128, 256, 512, 1024, 2048, 4096, 8192, 16384]
const num = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi
const whole = (v: unknown, lo: number, hi: number): v is number => num(v, lo, hi) && Number.isInteger(v)
const bad = (error: string): { ok: false; error: string } => ({ ok: false, error })
const isPlain = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** DAW-G2: same rules as native parseInstrumentOutputs (1..7 entries, bus 1..7, distinct ids and buses, never the track itself). */
export function validWireInstrumentOutputs(v: unknown, self: string): boolean {
  if (!Array.isArray(v) || v.length < 1 || v.length > MAX_INSTRUMENT_OUTPUTS - 1) return false
  const ids = new Set<string>(), buses = new Set<number>()
  for (const o of v) {
    if (!isPlain(o) || Object.keys(o).some((k) => k !== 'id' && k !== 'bus') || !isValidId(o['id']) || !whole(o['bus'], 1, MAX_INSTRUMENT_OUTPUTS - 1)) return false
    const id = o['id'] as string, bus = o['bus'] as number
    if (id === self || ids.has(id) || buses.has(bus)) return false
    ids.add(id); buses.add(bus)
  }
  return true
}

function validateWireInstrumentTrackList(list: unknown, err: string, sampleRate?: number): { ok: false; error: string } | null {
  if (!Array.isArray(list) || list.length < 1 || list.length > MAX_INSTRUMENT_TRACKS) return bad(err)
  const ids = new Set<string>(), numbers = new Set<number>()
  for (const t of list) {
    if (!isPlain(t) || Object.keys(t).some((k) => k !== 'id' && k !== 'track' && k !== 'voice' && k !== 'sampler' && k !== 'plugin' && k !== 'outputs' && k !== 'rack') || !isValidId(t['id']) || !whole(t['track'], 1, 0xffffffff)) return bad(err)
    if ('rack' in t && ('plugin' in t || 'voice' in t || 'sampler' in t || 'outputs' in t || !validWireRack(t['rack']))) return bad('invalid instrument rack')
    if ('voice' in t && 'sampler' in t) return bad('an instrument track is a synth or a sampler, not both')
    if ('plugin' in t && (t['plugin'] !== true || 'voice' in t || 'sampler' in t)) return bad('an instrument track is a synth, a sampler or a plugin')
    if ('outputs' in t && (!('plugin' in t) || !validWireInstrumentOutputs(t['outputs'], t['id'] as string))) return bad('invalid instrument outputs')
    if ('voice' in t && !validWireVoice(t['voice'], sampleRate)) return bad('invalid instrument voice')
    if ('sampler' in t && !validWireSampler(t['sampler'])) return bad('invalid instrument sampler')
    if (ids.has(t['id'] as string) || numbers.has(t['track'] as number)) return bad('duplicate instrument track')
    ids.add(t['id'] as string); numbers.add(t['track'] as number)
  }
  return null
}

function offlineRenderEvents(ev: unknown): { ok: false; error: string } | null {
  if (!Array.isArray(ev) || ev.length > MAX_OFFLINE_EVENTS) return bad('too many events')
  const keys = ['channel', 'source', 'atSample', 'inSample', 'lengthSamples', 'loopSamples', 'gain', 'fades', 'rate']
  for (const e of ev) {
    if (!isPlain(e) || Object.keys(e).some((k) => !keys.includes(k))) return bad('bad event')
    if (!isValidId(e['channel']) || !isValidId(e['source'])) return bad('bad event id')
    if (!whole(e['atSample'], 0, MAX_SAMPLE) || !whole(e['inSample'], 0, MAX_SAMPLE) || !whole(e['lengthSamples'], 1, MAX_SAMPLE)) return bad('event position out of range')
    if (e['loopSamples'] !== undefined && !whole(e['loopSamples'], 1, MAX_SAMPLE)) return bad('bad loop length')
    if (!num(e['gain'], 0, MAX_GAIN)) return bad('event gain out of range')
    if (e['rate'] !== undefined && !num(e['rate'], 0.25, 4)) return bad('event rate out of range')
    if (e['fades'] !== undefined) {
      const f = e['fades']
      if (!Array.isArray(f) || f.length > MAX_OFFLINE_FADES) return bad('too many fades')
      for (const x of f) {
        if (!isPlain(x) || Object.keys(x).some((k) => k !== 'type' && k !== 'startSample' && k !== 'lengthSamples')) return bad('bad fade')
        if ((x['type'] !== 'in' && x['type'] !== 'out') || !whole(x['startSample'], 0, MAX_SAMPLE) || !whole(x['lengthSamples'], 1, MAX_SAMPLE)) return bad('bad fade')
      }
    }
  }
  return null
}

function engineReqMidiInputInject(m: Record<string, unknown>): { ok: false; error: string } | null {
  if (!validMidiDeviceId(m['deviceId']) || !Array.isArray(m['messages']) || m['messages'].length > 128) return bad('invalid MIDI test input')
  for (const bytes of m['messages']) {
    if (!Array.isArray(bytes) || bytes.length < 1 || bytes.length > 4) return bad('invalid MIDI test input')
    for (const byte of bytes) if (!whole(byte, 0, 255)) return bad('invalid MIDI test input')
  }
  return null
}

function engineReqSetInsert(m: Record<string, unknown>): { ok: false; error: string } | null {
  if (m['track'] !== '@master' && !isValidId(m['track'])) return bad('bad track id')
  if (!whole(m['pos'], 0, MAX_INSERTS - 1)) return bad('insert position out of range')
  if (!whole(m['kind'], 0, MAX_INSERT_KIND) || RESERVED_INSERT_KINDS.includes(m['kind'] as number)) return bad('unknown processor type')
  if (typeof m['bypass'] !== 'boolean') return bad('bad bypass flag')
  if (!num(m['mix'], 0, 1)) return bad('dry/wet out of range')
  const p = m['params']
  if (!Array.isArray(p) || p.length > MAX_INSERT_PARAMS || !p.every((x) => num(x, -1e6, 1e6))) return bad('parameter out of range')
  if (m['ir'] !== undefined && graphIrProblem(m['ir'], m['kind'] as number)) return bad('bad impulse response')
  return null
}

function engineReqSetTrack(m: Record<string, unknown>): { ok: false; error: string } | null {
  if (!isValidId(m['track'])) return bad('bad track id')
  if (m['gain'] !== undefined && !num(m['gain'], 0, MAX_GAIN)) return bad('gain out of range')
  if (m['pan'] !== undefined && !num(m['pan'], -1, 1)) return bad('pan out of range')
  if (m['trim'] !== undefined && !num(m['trim'], 0, MAX_TRIM)) return bad('trim out of range')
  if (m['mute'] !== undefined && typeof m['mute'] !== 'boolean') return bad('bad mute flag')
  if (m['solo'] !== undefined && typeof m['solo'] !== 'boolean') return bad('bad solo flag')
  if (m['tap'] !== undefined && m['tap'] !== 0 && m['tap'] !== 1 && m['tap'] !== 2) return bad('bad solo tap') // MX-2i cp1c: 0 none, 1 AFL, 2 PFL
  return ['gain', 'pan', 'trim', 'mute', 'solo', 'tap'].some((k) => m[k] !== undefined) ? null : bad('nothing to change')
}

function engineReqTransport(m: Record<string, unknown>): { ok: false; error: string } | null {
  const a = m['action']
  if (a !== 'play' && a !== 'stop' && a !== 'locate' && a !== 'loop') return bad('bad transport action')
  if (m['atSample'] !== undefined && !whole(m['atSample'], 0, MAX_SAMPLE)) return bad('sample position out of range')
  if ((m['position'] !== undefined) !== (a === 'locate')) return bad(a === 'locate' ? 'locate needs a position' : 'unexpected field')
  if (a === 'locate' && !whole(m['position'], -MAX_COUNT_IN_SAMPLES, MAX_SAMPLE)) return bad('position out of range')
  const loopFields = ['start', 'end', 'enabled'].some((k) => m[k] !== undefined)
  if (loopFields !== (a === 'loop')) return bad(a === 'loop' ? 'loop needs start, end and enabled' : 'unexpected field')
  if (a === 'loop') {
    if (!whole(m['start'], 0, MAX_SAMPLE) || !whole(m['end'], 1, MAX_SAMPLE) || m['end'] <= m['start']) return bad('bad loop range')
    if (typeof m['enabled'] !== 'boolean') return bad('bad loop flag')
  }
  return null
}

function engineReqRecConfigure(m: Record<string, unknown>): { ok: false; error: string } | null {
  const t = m['tracks']
  if (!Array.isArray(t) || t.length > MAX_REC_TRACKS) return bad('bad or too many recording tracks')
  const idOk = (v: unknown): boolean => typeof v === 'string' && v.length > 0 && v.length <= MAX_REC_SOURCE_ID && v !== '@master'
  for (const ch of t) {
    if (isPlain(ch)) { // protocol 39 internal source (the service resolves the ids against the playing graph)
      if (Object.keys(ch).some((k) => !['source', 'id', 'silence'].includes(k))) return bad('unknown record source field')
      const s = ch['source']
      if (s === 'master') {
        if (ch['id'] !== undefined) return bad('the master source takes no id')
        if (ch['silence'] !== undefined && !idOk(ch['silence'])) return bad('bad record target id')
      } else if (s === 'track' || s === 'bus') {
        if (!idOk(ch['id'])) return bad('bad record source id')
        if (ch['silence'] !== undefined) return bad('only a master print silences its track')
      } else return bad('bad record source')
      continue
    }
    if (!Array.isArray(ch) || ch.length < 1 || ch.length > MAX_REC_TRACK_CHANNELS) return bad('bad channel count')
    if (!ch.every((x) => whole(x, 0, MAX_REC_DEVICE_INPUTS - 1))) return bad('bad input channel')
  }
  return null
}

function engineReqRecTrack(m: Record<string, unknown>): { ok: false; error: string } | null {
  if (!whole(m['track'], 0, MAX_REC_TRACKS - 1)) return bad('bad recording track')
  if (m['armed'] !== undefined && typeof m['armed'] !== 'boolean') return bad('bad arm flag')
  if (m['gain'] !== undefined && !num(m['gain'], 0, 1e6)) return bad('gain out of range') // the service clamps to 0..4
  if (m['monitor'] !== undefined && !REC_MONITORS.includes(m['monitor'] as never)) return bad('bad monitor mode')
  if (m['recordSafe'] !== undefined && typeof m['recordSafe'] !== 'boolean') return bad('bad record-safe flag')
  if (m['recordOnSignal'] !== undefined) {
    const p = recordOnSignalProblem(m['recordOnSignal'])
    if (p !== null || m['recordOnSignal'] === null) return bad(p ?? 'bad record-on-signal')
  }
  return ['armed', 'gain', 'monitor', 'recordSafe', 'recordOnSignal'].some((k) => m[k] !== undefined) ? null : bad('nothing to change')
}

/** Range checks for the engine requests (the native side repeats them). */
/** R14xbb: same ranges as native noteRepeatSet / mmrepeat::valid (track != 0 when enabled). */
function validateNoteRepeatSet(m: Record<string, unknown>): { ok: false; error: string } | null {
  if (typeof m['enabled'] !== 'boolean' || typeof m['velocityFollow'] !== 'boolean') return bad('invalid note repeat settings')
  if (!(NOTE_REPEAT_RATES as readonly string[]).includes(String(m['rate']))) return bad('invalid note repeat settings')
  if (!whole(m['track'], 0, 0xffffffff)) return bad('invalid note repeat track')
  if (!whole(m['swing'], 0, 100)) return bad('note repeat swing must be 0..100')
  if (!whole(m['gate'], 1, 100)) return bad('note repeat gate must be 1..100')
  if (!whole(m['fixedVelocity'], 1, 127)) return bad('note repeat fixed velocity must be 1..127')
  if (typeof m['bpm'] !== 'number' || !Number.isFinite(m['bpm']) || (m['bpm'] as number) < 1 || (m['bpm'] as number) > 999) {
    return bad('note repeat tempo must be 1..999 bpm')
  }
  if (m['enabled'] === true && m['track'] === 0) return bad('note repeat needs an instrument track when enabled')
  return null
}

function validateEngineRequest(m: Record<string, unknown>): { ok: false; error: string } | null {
  switch (m['type']) {
    case 'noteRepeatSet': return validateNoteRepeatSet(m)
    case 'rackSet': return isValidId(m['track']) && validWireRackSnapshot(m['snapshot'], MAX_RACK_SLOTS) ? null : bad('invalid rack snapshot')
    case 'instrumentPrepare': return validateWireInstrumentTrackList(m['tracks'], 'invalid instrument tracks')
    case 'setGraph': {
      const g = validateGraphDescription(m['graph'])
      return g.ok ? null : bad(g.error)
    }
    case 'setAutomation': {
      const e = automationPartProblem(m)
      return e ? bad(e) : null
    }
    case 'setMaster':
      return num(m['gain'], 0, MAX_GAIN) ? null : bad('master gain out of range')
    case 'setInsert': return engineReqSetInsert(m)
    case 'setTrack': return engineReqSetTrack(m)
    case 'pdcLowLatency': {
      // Same rules as the native parser: on bool, 0..256 unique graph track ids.
      const ids = m['tracks']
      if (typeof m['on'] !== 'boolean' || !Array.isArray(ids) || ids.length > 256 || !ids.every(isValidId) || new Set(ids).size !== ids.length) return bad('invalid low-latency request')
      return null
    }
    case 'transport': return engineReqTransport(m)
    case 'setEngineWorkers':
      return whole(m['workers'], 0, MAX_ENGINE_WORKERS) ? null : bad('worker count out of range')
    default:
      return validateMidiRequest(m)
  }
}

/** MIDI device and batch requests; anything else continues down the chain. */
function validateMidiRequest(m: Record<string, unknown>): { ok: false; error: string } | null {
  switch (m['type']) {
    case 'midiInputSelect': case 'midiOutputSelect': return validMidiInputIds(m['ids']) ? null : bad('invalid MIDI device selection')
    case 'midiInputPull': case 'midiSyncPull': case 'midiInputLease': case 'midiInputDisconnect': case 'midiOutputTestRead': case 'midiOutputDisconnect': return validMidiDeviceId(m['deviceId']) ? null : bad('invalid MIDI device id')
    case 'midiInputAck': return validMidiDeviceId(m['deviceId']) && whole(m['leaseId'], 1, 2 ** 40) ? null : bad('invalid MIDI input acknowledgement')
    case 'midiRetroClear': return validMidiDeviceId(m['deviceId']) ? null : bad('invalid MIDI device id')
    case 'midiRetroRead': return validMidiDeviceId(m['deviceId']) && whole(m['since'], 0, Number.MAX_SAFE_INTEGER) ? null : bad('invalid MIDI history position')
    case 'midiInputCapture': case 'midiSyncSet': case 'midiOutputTestHold': case 'midiRetroSet': return validMidiDeviceId(m['deviceId']) && typeof m['on'] === 'boolean' ? null : bad('invalid MIDI capture request')
    case 'midiOutputSystem': return validMidiDeviceId(m['deviceId']) && typeof m['cancel'] === 'boolean' && validMidiSystemPackets(m['packets']) ? null : bad('invalid MIDI system messages')
    case 'midiInputInject': return engineReqMidiInputInject(m)
    case 'midiBatch': return validMidiBatch(m['events']) ? null : bad('invalid MIDI batch')
    default:
      return validateRenderRequest(m)
  }
}

/** Null device, offline render, capture and bounce requests; anything else continues down the chain. */
function validateRenderRequest(m: Record<string, unknown>): { ok: false; error: string } | null {
  switch (m['type']) {
    case 'renderBlocks':
      if (!SAMPLE_RATES.includes(m['sampleRate'] as never)) return bad('unsupported sample rate')
      if (!whole(m['frames'], 1, 10_000_000)) return bad('frames out of range')
      return whole(m['blockSize'], 1, 4096) ? null : bad('block size out of range')
    case 'setClockMaster':
      return CLOCK_MASTERS.includes(m['master'] as never) ? null : bad('bad clock master')
    case 'setTransportReports':
      return whole(m['hz'], 0, 60) && (m['hz'] === 0 || (m['hz'] as number) >= 20) ? null : bad('report rate must be 0 or 20..60 Hz')
    case 'openNullDevice':
      if (!SAMPLE_RATES.includes(m['sampleRate'] as never)) return bad('unsupported sample rate')
      if (!BUFFER_SIZES.includes(m['bufferFrames'] as never)) return bad('unsupported buffer size')
      if (m['loopbackDelayFrames'] !== undefined && !whole(m['loopbackDelayFrames'], 0, MAX_LOOPBACK_DELAY_FRAMES)) return bad('loopback delay out of range')
      return m['manual'] === undefined || typeof m['manual'] === 'boolean' ? null : bad('bad manual flag')
    case 'measureRoundTrip':
      if (m['inputChannel'] !== undefined && !whole(m['inputChannel'], 1, MAX_ROUND_TRIP_INPUT)) return bad('input channel out of range')
      if (m['outputChannel'] !== undefined && !whole(m['outputChannel'], 1, MAX_ROUND_TRIP_OUTPUT)) return bad('output channel out of range')
      return m['offset'] === undefined || whole(m['offset'], 0, 192_000 + 64 + 4096) ? null : bad('offset out of range')
    case 'measureSweep': {
      // Outer bounds only (mirrors native parseRequest); the service checks endHz against the open device's rate.
      if (m['inputChannel'] !== undefined && !whole(m['inputChannel'], 1, MAX_ROUND_TRIP_INPUT)) return bad('input channel out of range')
      if (m['offset'] !== undefined && !whole(m['offset'], 0, MAX_SWEEP_FRAMES)) return bad('offset out of range')
      const inRange = (k: string, lo: number, hi: number): boolean => m[k] === undefined || (typeof m[k] === 'number' && (m[k] as number) >= lo && (m[k] as number) <= hi)
      if (!inRange('startHz', 10, 1000) || !inRange('endHz', 20, 92_160) || !inRange('seconds', 1, MAX_SWEEP_SECONDS) || !inRange('level', 1e-6, 1) || !inRange('tailSeconds', 0, MAX_SWEEP_TAIL_SECONDS)) return bad('sweep field out of range')
      return null
    }
    case 'advanceNull':
      return whole(m['frames'], 1, 10_000_000) ? null : bad('frames out of range')
    case 'renderOffline':
      return validateOfflineSpec(m)
    case 'renderPull':
      return whole(m['frames'], 1, MAX_RENDER_PULL_FRAMES) ? null : bad('frames out of range')
    case 'captureStart':
      return whole(m['frames'], 1, 10_000_000) ? null : bad('frames out of range')
    case 'bounceArm':
      if (!whole(m['startSample'], 0, 2 ** 40)) return bad('start out of range')
      return whole(m['lengthSamples'], 0, MAX_BOUNCE_SAMPLES) ? null : bad('length out of range')
    case 'bounceRead':
      return whole(m['frames'], 1, MAX_RENDER_PULL_FRAMES) ? null : bad('frames out of range')
    default:
      return validateRecRequest(m)
  }
}

/** Recording, tuner and loudness requests; anything else continues to the clip/slot validators. */
function validateRecRequest(m: Record<string, unknown>): { ok: false; error: string } | null {
  switch (m['type']) {
    case 'recConfigure': return engineReqRecConfigure(m)
    case 'recTrack': return engineReqRecTrack(m)
    case 'setNullInput':
      return whole(m['channels'], 0, MAX_REC_TRACK_CHANNELS) ? null : bad('bad channel count')
    case 'recStart': {
      const lim = 2 ** 60
      for (const k of ['origin', 'punchIn', 'punchOut', 'loopStart', 'loopEnd']) if (m[k] !== undefined && !whole(m[k], -lim, lim)) return bad(`${k} out of range`)
      return null
    }
    case 'recSinkRead':
      return whole(m['track'], 0, MAX_REC_TRACKS - 1) ? null : bad('bad recording track')
    case 'recPull':
      if (!whole(m['track'], 0, MAX_REC_TRACKS - 1)) return bad('bad recording track')
      return whole(m['frames'], 1, MAX_REC_PULL_FRAMES) ? null : bad('frames out of range')
    case 'tunerTap':
      return typeof m['on'] === 'boolean' ? null : bad('bad tuner flag')
    case 'tunerRead':
      return whole(m['frames'], 1, MAX_TUNER_READ_FRAMES) ? null : bad('frames out of range')
    case 'loudnessTap':
      return typeof m['on'] === 'boolean' ? null : bad('bad loudness flag')
    case 'loudnessRead':
    case 'loudnessReset':
      return null
    default:
      return validateClipOrSlotRequest(m)
  }
}

/** Clip handle requests (loadClip, endClip, unloadClip, dropClipRange) and the hosted plugin slot requests (protocol 13+). */
function validateClipOrSlotRequest(m: Record<string, unknown>): { ok: false; error: string } | null {
  switch (m['type']) {
    case 'loadClip':
      if (!whole(m['handle'], 1, MAX_CLIP_HANDLE)) return bad('bad clip handle')
      if (!SAMPLE_RATES.includes(m['sampleRate'] as never)) return bad('unsupported sample rate')
      return whole(m['frames'], 1, MAX_CLIP_FRAMES_PROTOCOL) ? null : bad('clip length out of range')
    case 'endClip':
      if (!whole(m['handle'], 1, MAX_CLIP_HANDLE)) return bad('bad clip handle')
      return whole(m['frames'], 0, MAX_CLIP_FRAMES_PROTOCOL) ? null : bad('clip length out of range')
    case 'unloadClip':
      return whole(m['handle'], 1, MAX_CLIP_HANDLE) ? null : bad('bad clip handle')
    case 'streamClip':
      if (!whole(m['handle'], 1, MAX_CLIP_HANDLE)) return bad('bad clip handle')
      if (!SAMPLE_RATES.includes(m['sampleRate'] as never)) return bad('unsupported sample rate')
      if (!whole(m['frames'], 1, STREAM_MAX_FRAMES)) return bad('stream length out of range')
      return whole(m['headFrames'], 1, STREAM_MAX_HEAD_FRAMES) ? null : bad('stream head out of range')
    case 'streamBudget':
      return whole(m['bytes'], STREAM_MIN_BUDGET_BYTES, STREAM_MAX_BUDGET_BYTES) ? null : bad('stream budget out of range')
    case 'dropClipRange':
      if (!whole(m['handle'], 1, MAX_CLIP_HANDLE)) return bad('bad clip handle')
      if (!whole(m['offset'], 0, MAX_CLIP_FRAMES_PROTOCOL) || !whole(m['frames'], 1, MAX_CLIP_FRAMES_PROTOCOL)) return bad('range out of range')
      return (m['offset'] as number) + (m['frames'] as number) <= MAX_CLIP_FRAMES_PROTOCOL ? null : bad('range out of range')
    default:
      if (Object.prototype.hasOwnProperty.call(PLUGIN_SLOT_FIELDS, m['type'] as string)) return validatePluginSlotRequest(m)
      if (Object.prototype.hasOwnProperty.call(PLUGIN_STATE_FIELDS, m['type'] as string)) return validatePluginStateRequest(m)
      if (Object.prototype.hasOwnProperty.call(PLUGIN_EDITOR_FIELDS, m['type'] as string)) return validatePluginEditorRequest(m)
      if (Object.prototype.hasOwnProperty.call(MONITOR_FIELDS, m['type'] as string)) return validateMonitorRequest(m)
      if (Object.prototype.hasOwnProperty.call(LTC_FIELDS, m['type'] as string)) return validateLtcRequest(m)
      return null
  }
}

function validateOfflineSpec(m: Record<string, unknown>): { ok: false; error: string } | null {
  if (!SAMPLE_RATES.includes(m['sampleRate'] as never)) return bad('unsupported sample rate')
  if (!whole(m['startSample'], 0, MAX_SAMPLE) || !whole(m['lengthSamples'], 1, MAX_SAMPLE)) return bad('render range out of range')
  if (m['format'] !== 'wav') return bad('unsupported format')
  if (m['bitDepth'] !== 16 && m['bitDepth'] !== 24 && m['bitDepth'] !== 32) return bad('unsupported bit depth')
  if (m['dither'] !== 'none' && m['dither'] !== 'tpdf') return bad('unsupported dither')
  if (m['dither'] === 'tpdf' && m['bitDepth'] === 32) return bad('dither does not apply to 32-bit float')
  if (!whole(m['seed'], 0, 0xffffffff)) return bad('seed must be a uint32')
  if (m['instruments'] !== undefined) {
    // DAW-D8c 6b (service honours it only with test hooks): offline instrument render, never combined with the mix `events` form.
    const ins = m['instruments']
    if (!isPlain(ins) || m['events'] !== undefined || Object.keys(ins).some((k) => k !== 'tracks' && k !== 'score')) return bad('invalid instruments')
    const list = ins['tracks']
    if (!validMidiBatch(ins['score'], MAX_OFFLINE_SCORE, 0)) return bad('invalid instruments')
    return validateWireInstrumentTrackList(list, 'invalid instruments', m['sampleRate'] as number)
  }
  if (m['events'] === undefined) return null
  return offlineRenderEvents(m['events'])
}

export type Checked<T> = { ok: true; value: T } | { ok: false; error: string }
const isId = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0

/** True when every number anywhere inside is finite (NaN/Infinity are never valid) and nesting stays shallow. */
export function finiteDeep(v: unknown, depth = 0): boolean {
  if (depth > 8) return false
  if (typeof v === 'number') return Number.isFinite(v)
  if (Array.isArray(v)) return v.length <= 4096 && v.every((x) => finiteDeep(x, depth + 1))
  if (isPlain(v)) return Object.values(v).every((x) => finiteDeep(x, depth + 1))
  return true
}

function checkObject(v: unknown): Checked<Record<string, unknown>> {
  if (!isPlain(v)) return bad('message is not an object')
  if (!finiteDeep(v)) return bad('non-finite number or nesting too deep')
  return { ok: true, value: v }
}

/** Validates a request (main → service, and the native side's incoming rules). Unknown types and fields are rejected. */
export function validateRequest(v: unknown): Checked<AudioRequest> {
  const o = checkObject(v)
  if (!o.ok) return o
  const m = o.value
  if (typeof m['type'] !== 'string' || !Object.prototype.hasOwnProperty.call(REQUEST_FIELDS, m['type'])) return bad('unknown request type')
  if (!isId(m['id'])) return bad('bad id')
  const allowed = ['type', 'id', ...REQUEST_FIELDS[m['type']]!]
  if (Object.keys(m).some((k) => !allowed.includes(k))) return bad('unexpected field')
  if (m['type'] === 'hello' && (typeof m['version'] !== 'number' || !Number.isInteger(m['version']))) return bad('bad version')
  if (m['type'] === 'listDevices' && !isBackendId(m['backend'])) return bad('unknown backend')
  if (m['type'] === 'testTone' && typeof m['on'] !== 'boolean') return bad('bad tone flag')
  if (m['type'] === 'debugUnplug' && typeof m['plugged'] !== 'boolean') return bad('bad plug flag')
  if (m['type'] === 'openDevice') {
    const { type: _t, id: _i, ...choice } = m
    // Sizes beyond the fixed list were already checked against the device's reported sizes in main (AudioDevices.open).
    const c = validateChoice(choice, 'any')
    if (!c.ok) return c
  }
  const eng = validateEngineRequest(m)
  if (eng) return eng
  return { ok: true, value: m as AudioRequest }
}

/** Validates anything the service sends to main: a reply or a push event. */
export function validateIncoming(v: unknown): Checked<AudioReply | AudioEvent> {
  const o = checkObject(v)
  if (!o.ok) return o
  const m = o.value
  if (m['type'] === 'event') {
    if (typeof m['name'] !== 'string' || !EVENT_NAMES.has(m['name'])) return bad('unknown event')
    if (!isPlain(m['data'])) return bad('bad event data')
    return { ok: true, value: m as AudioEvent }
  }
  if (m['type'] === 'reply') {
    if (!isId(m['id'])) return bad('bad id')
    if (m['ok'] === true && isPlain(m['result'])) return { ok: true, value: m as AudioReply }
    if (m['ok'] === false && typeof m['error'] === 'string' && m['error'].length <= 200) return { ok: true, value: m as AudioReply }
    return bad('bad reply')
  }
  return bad('unknown message type')
}

/** Parses and validates one JSON payload (UTF-8 bytes). */
export function parseJsonPayload(buf: Uint8Array): Checked<unknown> {
  if (buf.byteLength > MAX_JSON_BYTES) return bad('json frame too large')
  try {
    return { ok: true, value: JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buf)) }
  } catch {
    return bad('json parse error')
  }
}

export function encodeFrame(type: number, payload: Uint8Array): Uint8Array {
  const out = new Uint8Array(5 + payload.byteLength)
  new DataView(out.buffer).setUint32(0, payload.byteLength + 1, true)
  out[4] = type
  out.set(payload, 5)
  return out
}

export function encodeJson(msg: AudioMessage): Uint8Array {
  const bytes = new TextEncoder().encode(JSON.stringify(msg))
  if (bytes.byteLength > MAX_JSON_BYTES) throw new Error('json frame too large')
  return encodeFrame(FRAME_JSON, bytes)
}

export type Frame = { type: number; payload: Uint8Array }

/** Incremental frame reader. `push` returns complete frames; an oversize or unknown frame sets `error` and stops reading. */
export class FrameReader {
  private buf = new Uint8Array(0)
  error: string | null = null

  push(chunk: Uint8Array): Frame[] {
    if (this.error) return []
    const joined = new Uint8Array(this.buf.byteLength + chunk.byteLength)
    joined.set(this.buf)
    joined.set(chunk, this.buf.byteLength)
    this.buf = joined
    const frames: Frame[] = []
    while (this.buf.byteLength >= 4) {
      const len = new DataView(this.buf.buffer, this.buf.byteOffset).getUint32(0, true)
      if (len < 1) return this.fail('empty frame', frames)
      if (len - 1 > MAX_BINARY_BYTES) return this.fail('frame too large', frames)
      if (this.buf.byteLength < 4 + len) break
      const type = this.buf[4]!
      const payload = this.buf.slice(5, 4 + len)
      if (type !== FRAME_JSON && type !== FRAME_BINARY) return this.fail('unknown frame type', frames)
      if (type === FRAME_JSON && payload.byteLength > MAX_JSON_BYTES) return this.fail('json frame too large', frames)
      frames.push({ type, payload })
      this.buf = this.buf.slice(4 + len)
    }
    return frames
  }

  private fail(msg: string, frames: Frame[]): Frame[] {
    this.error = msg
    this.buf = new Uint8Array(0)
    return frames
  }
}
