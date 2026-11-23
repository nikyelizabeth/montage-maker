/**
 * IPC for audio playback (DAW-B7d2), editor window only (default delivery), refused unless the `musicStudio` flag or the test
 * hooks are on. The service and the engine session are created lazily on the first call from a music workspace; a video-only
 * session never reaches this code, so it never starts the service.
 *
 *  - `audio:playback:sync`  (section, refs): loads the clips the section uses (decode in main, stream under credit) and sets the graph.
 *  - `audio:playback:import` (refs, playhead, sampleRate): by reference, no copy; returns clip descriptors placed one after another
 *    from the playhead. The renderer turns them into `addClip` commands.
 *  - `audio:playback:peaks` (ref, mediaId, channels): waveform peaks (int16 min/max pairs) from the peak cache.
 *  - `audio:transport` (action) / `audio:transportReports` (hz); `audio:transportState` is broadcast at most 60 times a second.
 * Every request is validated here again; paths are re-checked (absolute local file with a media extension), `mmlib:` references go
 * through the Library's own access (locked folders refuse). The renderer never sees handles, keys or decrypted bytes.
 */
import { app, BrowserWindow, dialog } from 'electron'
import { mkdir, stat } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { deriveAudio, encryptedDest, plainDest, type DerivablePlan, type DeriveTransform } from './derivedAudio'
import { stretchTransform } from './stretchAudio'
import { offlineTransform } from './offlineAudio'
import { planOffline } from '../shared/music/clipOffline'
import type { OfflineHistory } from '../shared/music/offlineProcess'
import { planStretch, type StretchSettings } from '../shared/music/clipStretch'
import { sweepDerivedAudio } from './derivedAudioSweep'
import { planInstrumentBounce } from '../shared/music/instrumentBounce'
import { BOUNCE_MODES, bounceLatency, chooseBounceMode, type BounceMode } from '../shared/music/realtimeBounce'
import { realtimeCapture } from './realtimeBounce'
import { planDerived, type DerivedPlan } from '../shared/music/derivedAudio'
import path from 'node:path'
import { MAX_REF_LENGTH, mediaKey, RateGate, lengthInSamples, placeSequential, playbackSoloPlan, validateImportRequest, validateMetronomeGraph, validateTransportRequest } from '../shared/audioPlayback'
import { applyVcas } from '../shared/music/vca'
import { applyModulation } from '../shared/music/modulation'
import { exportWavSizeProblem } from '../shared/channelMask'
import { withoutInactiveTracks } from '../shared/music/inactiveTracks'
import { type RenderContainer, type RenderRequest, RENDER_CHANNELS, containerExtension, containerLabel, containerOf, defaultRenderName, outputFileProblem, renderFileFilter, renderOutput, renderSpan, stemFileProblem, validateRenderRequest, wavSizeProblem } from '../shared/audioRender'
import { stemKeyPlan } from '../shared/music/stemsKey'
import { formatLabel, mixVariantFiles, planStemVariants, renderFormatRequests } from '../shared/stemVariants'
import { encodingSink, isEncoded } from './audioEncode'
import { testHooksOn } from '../shared/testHooks'
import { FLAGS } from '../shared/startup'
import { AudioRenderJobs, encryptedSink, plainSink, type RenderJobParams, type RenderSink } from './audioRender'
import { writeDmeManifest } from './dmeManifest'
import { renderSpectralRepair } from './spectralRender'
import { cueSheetFileName } from '../shared/music/postCueSheet'
import { planDmeDelivery } from '../shared/music/dmeDelivery'
import { notifyJobs, registerExternalJobs } from './jobs'
import { freeBytes } from './work'
import { MULTI_OUTPUT_PROTOCOL, validateTransportState, type TransportState, type WireRack } from '../shared/audioProtocol'
import { RACK_SLOT_PROTOCOL } from '../shared/plugins/pluginSlotProtocol'
import { rackWire } from '../shared/music/rackWire'
import { wireOutputs } from '../shared/music/instrumentOutputs'
import { isProtectedPath } from '../shared/library'
import { readMusic, type MusicSection } from '../shared/music/model'
import { musicRenderRefusal } from '../shared/music/availability'
import { audioOnlySection, buildInstrumentScore, type InstrumentScore } from '../shared/music/instrumentScore'
import { LiveInstruments, attachSamplers, faderOnlyChanges, hasInstrumentClips, rackOnlyChanges, type LiveReply, type SamplerSources } from './instrumentLive'
import { createSampleLoader } from './sampleLoader'
import { SamplerStreamer } from './samplerStream'
import { samplerFromInstrument } from '../shared/music/instrumentSampler'
import { AUDIO_EXTS, VIDEO_EXTS } from '../shared/types'
import { activeAudioProtectionDomain, getLiveSrcQuality, getSampleStreamBudgetBytes, musicAudioService, pluginSlotStaging } from './audioIpc'
import { audioOriginals, registerProtectedAudioOutput } from './audioProtectionMigration'
import { AudioEngineSession } from './audioEngine'
import { PluginSlotRelay, fileSlotStager } from './audioPluginSlots'
import { parseLowLatency, PdcPoller } from './audioPdc'
import { monitorPdcNotice, monitorSoloMode, onMonitorSoloMode, setMonitorSoloActive } from './audio/monitorBridge'
import { PerfPoller } from './audioPerf'
import type { PluginEditorEvent } from '../shared/plugins/pluginEditorProtocol'
import { hostGroupForSlot, onHostingChange, pluginHostContext, recordPluginFailure } from './pluginScanIpc'
import type { DecodeInput } from './audioDecode'
import { ClipPump, PlaybackSession, type MediaResolver } from './audioPump'
import { readableFromEncrypted } from './audioProtected'
import { peaksFor } from './audioSources'
import type { AudioService } from './audioService'
import { FFMPEG, probeMedia } from './ffmpeg'
import { broadcast } from './ipcGuard'
import { openEncrypted, resolveProtected } from './library/access'
import { isProtectedAudioRef } from '../shared/protectedAudio'
import { closeProtectedAudioReaders, protectedAudioInput, protectedAudioKey, protectedAudioMetadata } from './protectedAudioStore'

type Handle = (channel: string, fn: (e: unknown, ...args: any[]) => unknown) => void // eslint-disable-line @typescript-eslint/no-explicit-any

const MEDIA_EXTS = new Set([...AUDIO_EXTS, ...VIDEO_EXTS])
const MAX_REFS = 4096

/** Re-validates a reference from the renderer. Returns the plain absolute path, or the protected reference unchanged. */
export async function checkMediaRef(ref: unknown): Promise<{ ok: true; ref: string; protected: boolean } | { ok: false; error: string }> {
  if (typeof ref !== 'string' || ref.length < 1 || ref.length > MAX_REF_LENGTH || /[\u0000-\u001f]/.test(ref)) return { ok: false, error: 'That file reference is not valid.' }
  if (isProtectedPath(ref)) return { ok: true, ref, protected: true }
  if (isProtectedAudioRef(ref)) return { ok: true, ref, protected: true }
  if (!path.isAbsolute(ref) || /^\\\\[?.]\\/.test(ref)) return { ok: false, error: 'That file reference is not valid.' }
  const full = path.resolve(ref)
  const domain = activeAudioProtectionDomain()
  if (domain) {
    const copied = (await audioOriginals(domain)).find((original) => isProtectedAudioRef(original.ref) && path.resolve(original.source).toLowerCase() === full.toLowerCase())
    if (copied) return { ok: true, ref: copied.ref, protected: true }
  }
  if (!MEDIA_EXTS.has(path.extname(full).toLowerCase())) return { ok: false, error: 'That is not an audio or video file.' }
  const st = await stat(full).catch(() => null)
  if (!st?.isFile()) return { ok: false, error: "The file can't be found." }
  return { ok: true, ref: full, protected: false }
}

/** Decode input for a checked reference: a path, or the item decrypted in memory (never a staging file). */
async function decodeInputFor(ref: string): Promise<DecodeInput> {
  if (isProtectedAudioRef(ref)) return protectedAudioInput(ref)
  if (!isProtectedPath(ref)) return { path: ref }
  const p = await resolveProtected(ref)
  if (!p) throw new Error('This item is in a locked protected folder. Unlock it in the Library first.')
  const reader = await openEncrypted(p.file)
  return { stream: readableFromEncrypted(reader) }
}

export const resolveMedia: MediaResolver = async (ref, sampleRate) => {
  const c = await checkMediaRef(ref)
  if (!c.ok) return c
  try {
    const info = isProtectedAudioRef(c.ref) ? { ...await protectedAudioMetadata(c.ref), hasAudio: true } : await probeMedia(c.ref)
    if (!info.hasAudio || !info.channels || !info.duration) return { ok: false, error: 'The file has no audio.' }
    return { ok: true, input: () => decodeInputFor(c.ref), sourceChannels: info.channels, frames: lengthInSamples(info.duration, sampleRate) }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'The file could not be read.' }
  }
}

/** Media key -> reference map from the window, or null when it is not one (shape, count, lengths). */
function cleanRefs(refsRaw: unknown): Record<string, string> | null {
  if (typeof refsRaw !== 'object' || refsRaw === null || Array.isArray(refsRaw)) return null
  const entries = Object.entries(refsRaw as Record<string, unknown>)
  if (entries.length > MAX_REFS) return null
  const refs: Record<string, string> = {}
  for (const [k, v] of entries) {
    if (typeof v !== 'string' || v.length > MAX_REF_LENGTH) return null
    refs[k] = v
  }
  return refs
}
const entriesCount = (v: unknown): number => (typeof v === 'object' && v !== null && !Array.isArray(v) ? Object.keys(v).length : 0)

/**
 * R12b: the plain path of a sample that may stream from a decoded cache file, or null when it must stay RAM-resident: a protected
 * source or folder item, or any sample while a protected project or encrypted profile is active (an encrypted decoded cache needs
 * an owner decision).
 */
async function plainSampleRef(ref: string): Promise<string | null> {
  if (activeAudioProtectionDomain()) return null
  const c = await checkMediaRef(ref)
  return c.ok && !c.protected ? c.ref : null
}

/** MX-racksd2: the protocol-42 `rack` of instrument track `trackId` (null: no readable rack, none of its plugins runs, or an older service). */
function rackOf(section: { tracks: readonly unknown[] } | null | undefined, trackId: string, protocol: number): WireRack | null {
  if (protocol < RACK_SLOT_PROTOCOL || !section) return null
  const t = section.tracks.find((x) => (x as { id?: unknown }).id === trackId)
  return t ? rackWire(t as never, pluginSlots?.rackSlots(trackId) ?? new Set()) : null
}

const LOCATE_GAP_MS = 10
let session: PlaybackSession | null = null
let sampleStreamer: SamplerStreamer | null = null
let pluginSlots: PluginSlotRelay | null = null
let pdcPoller: PdcPoller | null = null
/** DAW-E6-3: the editor's Mix view is open (kept across sessions; never creates one). */
let pdcWatch = false
/** DAW-E6c: the Performance panel is open (kept across sessions; never creates one). */
let perfPoller: PerfPoller | null = null
let perfWatch = false
let gate: RateGate<TransportState> | null = null
let hz = 30

function playback(): { s: PlaybackSession } | { error: string } {
  const k = musicAudioService()
  if ('error' in k) return k
  if (!session || session.service !== k.svc) {
    gate?.dispose()
    const svc: AudioService = k.svc
    gate = new RateGate<TransportState>((st) => broadcast('audio:transportState', st))
    const g = gate
    svc.addEventListener((e) => {
      if (e.name !== 'transportState') return
      const v = validateTransportState(e.data)
      if (v.ok) { lastTransport = v.value; g.push(v.value) }
    })
    lastTransport = null
    session = new PlaybackSession(svc, new AudioEngineSession(svc), new ClipPump(svc, { bin: FFMPEG, srcQuality: getLiveSrcQuality }), resolveMedia)
    // DAW-E3a2: hosted plugin slots follow each synced section; notices (ids, plugin names, fixed texts) go to the editor only.
    const staging = pluginSlotStaging() // DAW-E3d: sandboxed slots run from a staged copy
    pluginSlots = new PluginSlotRelay({
      service: svc, hostContext: pluginHostContext, emit: (n) => broadcast('plugins:slot', n), ...(staging ? { stager: fileSlotStager(staging.root, staging.hostExe) } : {}),
      editorEvent: (chain, slotId, e) => editorHooks?.event(chain, slotId, e), // DAW-E5a
      editorsLost: () => editorHooks?.lost(),
      // DAW-E6b hosting modes: group token per slot (protocol 19 services only) and the crash/hang history
      hostGroup: (s) => hostGroupForSlot(svc.protocolVersion, s),
      multiOutput: () => svc.protocolVersion >= MULTI_OUTPUT_PROTOCOL, // DAW-G2
      pluginFailed: recordPluginFailure,
    })
    const relay = pluginSlots
    session.automationPos = (chain, slotId) => relay.positionOf(chain, slotId) // DAW-E7c: plugin automation lanes
    onHostingChange(() => { void relay.resync() })
    // DAW-E6-3: PDC figures for the Mix view (ids and numbers only); polls only while the Mix view says it is open.
    pdcPoller?.dispose()
    pdcPoller = new PdcPoller({ service: svc, emit: (n) => { monitorPdcNotice(n); broadcast('audio:pdc', n) } })
    pdcPoller.watch(pdcWatch)
    // DAW-E6c: performance figures (ids and numbers only); getPerf only while the Performance panel is open.
    perfPoller?.dispose()
    perfPoller = new PerfPoller({ service: svc, emit: (r) => broadcast('audio:perf', r) })
    perfPoller.watch(perfWatch)
    void live?.stop()
    const eng = session.engine
    // #8: a host that fails while playing is already retired; stop the transport too and tell the window (never silent playback).
    // DAW-D10 cp4d-3c: sampler tracks. The plan comes from the section last synced (an optional `sampler` key inside the track's
    // instrument; invalid = null = synth voice); samples stream through this session's pump and resolver (protected media in memory).
    const pump = session.pump
    // R12b: big unprotected samples stream from a private per-session cache under userData (never the shared cache).
    void sampleStreamer?.dispose()
    sampleStreamer = new SamplerStreamer({ service: svc, bin: FFMPEG, root: path.join(app.getPath('userData'), 'tmp', 'sampler-stream'), srcQuality: getLiveSrcQuality, budgetBytes: getSampleStreamBudgetBytes })
    const streamer = sampleStreamer
    const samplers: SamplerSources = {
      plan: (trackId) => {
        const t = liveSection?.tracks.find((x) => x.id === trackId)
        return samplerFromInstrument(t?.instrument as { [k: string]: unknown } | undefined)
      },
      loader: createSampleLoader({ pump, resolve: resolveMedia, sampleRate: () => liveSection?.sampleRate ?? 48000, ref: (media) => liveRefs[media], stream: { streamer, plainRef: plainSampleRef } }),
      plugin: (trackId) => pluginSlots?.instrumentTracks().has(trackId) ?? false, // DAW-E3b: the hosted instrument is the track's source
      outputs: (trackId) => (svc.protocolVersion >= MULTI_OUTPUT_PROTOCOL ? wireOutputs(liveSection, trackId) : undefined), // DAW-G2
      rack: (trackId) => rackOf(liveSection, trackId, svc.protocolVersion), // MX-racksd2
    }
    live = new LiveInstruments({ request: (r) => svc.request(r as never) as Promise<LiveReply> }, (message) => {
      void eng.transport({ action: 'stop' }).catch(() => undefined)
      broadcast('audio:instrument:notice', { message })
    }, samplers)
    liveSection = null
  }
  return { s: session }
}

/** DAW-D8c 7a (test hooks only): the live instrument route. `liveSection` is the section last synced to the graph. */
let live: LiveInstruments | null = null
let liveSection: MusicSection | null = null
let liveRefs: Record<string, string> = {} // media id -> reference from the last sync (sampler zones name media by id)
let bouncesRunning = 0
/** DAW-D16b: the render job of the bounce being made (for `audio:derive:cancel`). */
let deriveJobId: string | null = null
/** DAW-D3: main's own view of the transport and of the section last synced by the editor; the MIDI capture host reads these
 * (the renderer never supplies routes, tempo or position). Cleared with the session on lock/logout/quit. */
let lastTransport: TransportState | null = null
let lastSyncedSection: MusicSection | null = null
let lastMetronomeKey = 'null' // the metronome extra of the last full sync (a change needs a new graph)
export const midiCaptureSources = {
  /** Status-only: never creates the service or the session (video-only projects stay service-free). */
  service: (): AudioService | null => session?.service ?? null,
  engine: { get passId(): number { return session?.engine.passId ?? -1 } },
  transport: (): 'stopped' | 'playing' => (lastTransport?.playing ? 'playing' : 'stopped'),
  position: (): number => lastTransport?.samplePosition ?? 0,
  section: (): MusicSection | null => lastSyncedSection
}
/** ST6c: the last transport report (service clock) for the timecode chase; null without a session. Never creates one. */
export const transportSnapshot = (): { playing: boolean; samplePosition: number; sampleRate: number; hostTimeNs: number } | null =>
  lastTransport ? { playing: lastTransport.playing, samplePosition: lastTransport.samplePosition, sampleRate: lastTransport.sampleRate, hostTimeNs: lastTransport.hostTimeNs } : null

/** DAW-E5a: plugin editor hooks (index.ts wires the PluginEditorBroker). Ids and validated events only. */
export interface PluginEditorHooks {
  event(chain: string, slotId: string, e: PluginEditorEvent): void
  /** The service or the session went: every editor window went with its host. */
  lost(): void
  /** The section's plugin slots were synced to the service (restore / dropped slots). */
  synced(section: MusicSection): void
}
let editorHooks: PluginEditorHooks | null = null
export const setPluginEditorHooks = (h: PluginEditorHooks): void => { editorHooks = h }
/** The current session's slot relay, or null (never creates the session or starts the service). */
export const pluginEditorRelay = (): PluginSlotRelay | null => pluginSlots

/** Lock, logout, quit: drop the session (the service itself is stopped by `stopAudioService`). */
export function resetPlayback(): void {
  if (pluginSlots) editorHooks?.lost() // DAW-E5a
  void live?.stop()
  live = null
  liveSection = null
  liveRefs = {}
  lastTransport = null
  lastSyncedSection = null
  lastSyncArgs = null // MX2j: no project data is kept after a lock
  setMonitorSoloActive(false)
  lastMetronomeKey = 'null'
  void closeProtectedAudioReaders()
  void sampleStreamer?.dispose() // R12b: stop answering asks and delete the session's decoded cache files
  sampleStreamer = null
  session?.pump.dispose()
  gate?.dispose()
  session = null
  pluginSlots = null // the service (and with it every plugin host, job kill-on-close) is stopped by stopAudioService
  pdcPoller?.dispose() // DAW-E6-3: nothing more is sent after a lock or close
  pdcPoller = null
  perfPoller?.dispose() // DAW-E6c
  perfPoller = null
  gate = null
}

// ---- transport with live instruments (helpers of 'audio:transport') ----
type TransportAction = Extract<ReturnType<typeof validateTransportRequest>, { ok: true }>['value']
type TransportReply = { ok: true; result: unknown } | { ok: false; error: string }
interface InstrumentRun { live: LiveInstruments; section: MusicSection }

/**
 * A playing locate must pause the audio graph while the replacement host is seeded.
 * Otherwise audio advances during prepare and then runs ahead by the MIDI lookahead lead.
 */
async function locateWithInstruments(s: PlaybackSession, inst: InstrumentRun, t: TransportAction & { action: 'locate' }): Promise<TransportReply> {
  const stopped = await s.engine.transport({ action: 'stop' })
  await inst.live.stop()
  if (!stopped.ok) return { ok: false, error: stopped.error }
  const located = await s.engine.transport(t)
  if (!located.ok) return { ok: false, error: located.error }
  const seeded = await inst.live.start(inst.section, t.position)
  if (!seeded.ok) return { ok: false, error: seeded.error }
  const atSample = inst.live.startClock
  const resumed = await s.engine.transport({ action: 'play', ...(atSample === null ? {} : { atSample }) })
  if (!resumed.ok) await inst.live.stop()
  return resumed.ok ? { ok: true, result: resumed.result } : { ok: false, error: resumed.error }
}

/** Host first, then the transport: events are queued ahead of the MIDI clock before the first block plays. Returns a refusal or null. */
async function startInstrumentHost(s: PlaybackSession, inst: InstrumentRun, t: TransportAction): Promise<TransportReply | null> {
  if (t.action === 'stop') await inst.live.stop()
  if (t.action !== 'play') return null
  if (s.engine.state.loop?.enabled) return { ok: false, error: 'Looping is not available with instruments yet.' }
  const started = await inst.live.start(inst.section, s.engine.state.position)
  return started.ok ? null : { ok: false, error: started.error }
}

/** A locate or loop change while playing re-seeds the host at the new position (or stops it if looping was switched on). */
async function reseedInstrumentHost(s: PlaybackSession, inst: InstrumentRun, t: TransportAction): Promise<TransportReply | null> {
  if (!inst.live.active || (t.action !== 'locate' && t.action !== 'loop')) return null
  if (t.action === 'loop' && t.enabled) { await inst.live.stop(); return null }
  const restarted = await inst.live.start(inst.section, s.engine.state.position)
  return restarted.ok ? null : { ok: false, error: restarted.error }
}

// ---- offline render (DAW-B8) ----
let renders: AudioRenderJobs | null = null
let rendersFor: AudioService | null = null

function renderJobs(svc: AudioService): AudioRenderJobs {
  if (!renders || rendersFor !== svc) {
    renders?.cancelAll()
    renders = new AudioRenderJobs(svc)
    rendersFor = svc
    renders.onChange(notifyJobs)
  }
  return renders
}

/** The render jobs are listed with the other jobs but are not part of the video export queue: they never wait for or block an export. */
registerExternalJobs({
  list: () => renders?.list() ?? [],
  pause: () => false,
  resume: () => false,
  cancel: (id) => renders?.cancel(id) ?? false,
  retry: (id) => renders?.retry(id) ?? false,
  remove: (ids) => renders?.remove(ids) ?? 0,
  archive: (ids, on) => renders?.archive(ids, on) ?? 0,
  finishedIds: () => renders?.finishedIds() ?? [],
  lockDomains: () => {},
  lockPaused: () => 0
})

/** Quit or logout: a render still going is cancelled (its partial file is deleted). Locking or switching workspace does NOT call this. */
export function cancelRenders(): void {
  renders?.cancelAll()
}

const isTestHooks = (): boolean => testHooksOn(process.env, app.isPackaged)
/** Instrument playback/export (DAW-D8c 7d-ii): on whenever the Music Studio is (the service gets `--instruments` then), or under test hooks. */
const instrumentsOn = (): boolean => FLAGS.musicStudio || isTestHooks()

interface StemRenderStart {
  sender: Electron.WebContents
  section: MusicSection
  viaInstruments: boolean
  domain: ReturnType<typeof activeAudioProtectionDomain>
  s: PlaybackSession
  refs: Record<string, string>
  request: RenderRequest
  span: { startSample: number; lengthSamples: number }
  container: RenderContainer
}

/** The folder for the stems: the dialog answer (the window never names a path), or the test hook's folder. Null: cancelled. */
async function chooseStemsFolder(sender: Electron.WebContents): Promise<string | null> {
  if (isTestHooks() && process.env['MM_TEST_STEMS_DIR']) return process.env['MM_TEST_STEMS_DIR']
  const win = BrowserWindow.fromWebContents(sender)
  const res = await dialog.showOpenDialog(win!, { title: 'Folder for the stems', defaultPath: app.getPath('music'), properties: ['openDirectory', 'createDirectory'] })
  return res.canceled || !res.filePaths[0] ? null : res.filePaths[0]
}

/** DAW-E3a2 cp4: plugin + track names of a hosted slot for a render's report and failure text (`section` = what is rendered). */
function slotNames(section: { tracks: readonly { id: string; name: string }[] }): RenderJobParams['describeSlot'] {
  return (track, slot) => {
    const plugin = pluginSlots?.nameOf(track, slot)
    if (!plugin) return null
    return { plugin, track: track === '@master' ? 'Master' : section.tracks.find((x) => x.id === track)?.name ?? track }
  }
}

/**
 * One job of a stems or multi-format batch: its own section (only `trackIds` soloed; empty = the full mix), instrument score and
 * sampler sources, sink in `plainRequest`'s format, and space check.
 */
function stemJob(c: StemRenderStart, folder: string, it: { trackIds: readonly string[] }, plainRequest: RenderRequest, target: string, title: string, memory?: () => Promise<RenderSink>): { job: RenderJobParams } | { error: string } {
  const { domain, refs, span } = c
  const container = containerOf(plainRequest)
  // A key source outside the stem plays key-only, so the stem ducks as in the full mix (stemsKey.ts).
  const { section: sec, keyOnly } = stemKeyPlan(c.section, it.trackIds)
  let instr: InstrumentScore | undefined
  if (c.viaInstruments) {
    const built = buildInstrumentScore(sec, span.startSample, span.lengthSamples)
    if (!built.ok) return { error: `MIDI cannot be rendered: ${built.reason}.` }
    instr = built.value
  }
  const loaded: number[] = []
  const samplers: SamplerSources = {
    plan: (trackId) => samplerFromInstrument(sec.tracks.find((x) => x.id === trackId)?.instrument as { [k: string]: unknown } | undefined),
    loader: createSampleLoader({ pump: c.s.pump, resolve: resolveMedia, sampleRate: () => sec.sampleRate, ref: (media) => refs[media] }),
    plugin: (trackId) => pluginSlots?.instrumentTracks().has(trackId) ?? false, // DAW-E3b hosted instrument
    outputs: (trackId) => (c.s.service.protocolVersion >= MULTI_OUTPUT_PROTOCOL ? wireOutputs(sec, trackId) : undefined), // DAW-G2
    rack: (trackId) => rackOf(sec, trackId, c.s.service.protocolVersion), // MX-racksd2
  }
  return {
    job: {
      ...(instr ? { instruments: instr, samples: {
        attach: (tracks: InstrumentScore['tracks']) => attachSamplers(tracks, samplers, loaded),
        release: async () => { const hs = loaded.splice(0); for (const h of hs) await samplers.loader.unload(h).catch(() => undefined) }
      } } : {}),
      title,
      describeSlot: slotNames(sec),
      file: target,
      request: plainRequest,
      sampleRate: sec.sampleRate,
      startSample: span.startSample,
      lengthSamples: span.lengthSamples,
      ...(sec.master.format ? { masterFormat: sec.master.format } : {}),
      prepare: async () => {
        await live?.stop()
        lastMetronomeKey = '' // the service graph is now the stem's: the next editor sync must be a full one
        const s = await c.s.sync(sec, refs, undefined, keyOnly)
        return { ok: s.ok, error: s.error, missing: s.missing, failed: s.failed }
      },
      openSink: async () => {
        let inner: RenderSink
        // R14-exchange-ui: an exchange package takes the stem from memory (it seals or writes it itself; no file here).
        if (memory) inner = await memory()
        else if (!domain) inner = await plainSink(target)
        else {
          await registerProtectedAudioOutput(domain, target)
          const key = protectedAudioKey(domain)
          if (!key) throw new Error('Unlock this audio protection domain to render these files.')
          inner = await encryptedSink(target, key, Buffer.from(domain, 'hex'))
        }
        return isEncoded(container) ? encodingSink(inner, { container, bitDepth: plainRequest.bitDepth, kbps: plainRequest.kbps, title: plainRequest.title, tags: plainRequest.tags }) : inner
      },
      spaceProblem: async (bytes: number) => {
        const free = await freeBytes(folder).catch(() => null)
        return free !== null && free < bytes + 50e6 ? 'There is not enough free space for these files on that drive.' : null
      }
    }
  }
}

/** DAW-D17b: stems go to a folder chosen in the dialog (the window never names a path); the file names come from the plan. */
async function startStemRender(c: StemRenderStart): Promise<unknown> {
  const { domain } = c
  const stemsAsk = c.request.stems!
  const folder = await chooseStemsFolder(c.sender)
  if (!folder) return { ok: false, cancelled: true }
  for (const r of renderFormatRequests(c.request)) {
    const fmt = containerOf(r)
    const probe = outputFileProblem(path.join(folder, `x.${containerExtension(fmt)}`), fmt)
    if (probe) return { ok: false, error: probe }
  }
  const fst = await stat(folder).catch(() => null)
  if (!fst?.isDirectory()) return { ok: false, error: "That folder can't be found." }
  // Every stem in every chosen format (R12b-stems-midi): one batch, format by format.
  const plan = planStemVariants(c.section, 'Mix', c.request, { mode: stemsAsk.mode, includeMaster: stemsAsk.master === true })
  if (!plan.length) return { ok: false, error: 'There is nothing audible to export as stems.' }
  const multi = !!c.request.variants?.length
  const files: string[] = []
  const items: RenderJobParams[] = []
  for (const it of plan) {
    const bad = stemFileProblem(it.file)
    if (bad) return { ok: false, error: bad }
    const stemTarget = path.resolve(domain ? path.join(folder, it.file) + '.mmenc' : path.join(folder, it.file))
    const title = `${domain ? 'Encrypted stem' : 'Stem'} ${String(it.stem.index).padStart(2, '0')} ${it.stem.name}${multi ? ` (${formatLabel(it.request)})` : ''}`
    const made = stemJob(c, folder, it.stem, it.request, stemTarget, title)
    if ('error' in made) return { ok: false, error: made.error }
    files.push(stemTarget)
    items.push(made.job)
  }
  // POST-delivery-wiring: a DME delivery also gets its manifest (names, roles, sizes, SHA-256) once every stem is written. The first
  // format's stems only (the extra formats are copies); the manifest never changes a render key.
  const manifestHook = stemsAsk.mode === 'dme' ? dmeManifestHook(c, folder, plan.slice(0, plan.length / renderFormatRequests(c.request).length), files) : undefined
  const batch = renderJobs(c.s.service).addBatch(items, manifestHook)
  return batch.ok ? { ok: true, id: batch.ids[0], ids: batch.ids, file: folder, files } : { ok: false, error: batch.error }
}

/** POST-delivery-wiring: the after-batch step that writes the DME manifest (sealed for a protected project, plain otherwise). */
function dmeManifestHook(c: StemRenderStart, folder: string, mainPlan: { stem: { file: string }; file: string }[], files: string[]): () => Promise<void> {
  const { domain } = c
  return async () => {
    const delivery = planDmeDelivery(c.section, 'Mix', containerExtension(c.container), { includeMaster: c.request.stems?.master === true })
    const written: Record<string, string> = {}
    mainPlan.forEach((it, i) => { written[it.stem.file] = files[i]! })
    await writeDmeManifest({
      folder, plan: delivery, files: written, sealed: !!domain,
      meta: { title: 'Mix', sampleRate: c.section.sampleRate, format: containerLabel(c.container) },
      openSink: async (target) => {
        if (!domain) return plainSink(target)
        await registerProtectedAudioOutput(domain, target)
        const key = protectedAudioKey(domain)
        if (!key) throw new Error('Unlock this audio protection domain to write the manifest.')
        return encryptedSink(target, key, Buffer.from(domain, 'hex'))
      }
    })
  }
}

/**
 * R14-exchange-ui: the stems of `raw` for an exchange package, each rendered on demand through the same stem job as File >
 * Export stems (one job in the Jobs list per stem), into memory instead of a file. Same checks as `audio:render:start`.
 */
export async function planExchangeStems(raw: unknown, refsRaw: unknown, fmt: { container: 'wav' | 'flac'; bitDepth: 16 | 24 }, dest: string): Promise<
  { ok: true; lengthSamples: number; stems: { name: string; render: (signal: AbortSignal) => Promise<Buffer> }[] } | { ok: false; error: string }
> {
  const read = readMusic(raw)
  if (read.status !== 'ok') return { ok: false, error: 'This project has no editable music section.' }
  const section = withoutInactiveTracks(applyModulation(applyVcas(read.section)))
  const viaInstruments = instrumentsOn() && !!section.midi?.clips.length
  const limitation = musicRenderRefusal(viaInstruments ? audioOnlySection(section) : section)
  if (limitation) return { ok: false, error: limitation }
  const k = playback()
  if ('error' in k) return { ok: false, error: k.error }
  const refs = cleanRefs(refsRaw)
  if (!refs) return { ok: false, error: 'Bad media references.' }
  const domain = activeAudioProtectionDomain()
  if (!domain && Object.values(refs).some((ref) => isProtectedPath(ref) || isProtectedAudioRef(ref))) return { ok: false, error: 'Protect this project before exchanging protected audio; an encrypted package is required.' }
  const rq = validateRenderRequest({ range: { kind: 'all', tailSeconds: 0 }, bitDepth: fmt.bitDepth, dither: 'none', ...(fmt.container === 'flac' ? { container: 'flac' } : {}), stems: { mode: 'tracks' } })
  if (!rq.ok) return { ok: false, error: rq.error }
  const span = renderSpan(section, rq.value.range)
  if (!span.ok) return { ok: false, error: span.error }
  const c: StemRenderStart = { sender: null as unknown as Electron.WebContents, section, viaInstruments, domain, s: k.s, refs, request: rq.value, span: span.value, container: containerOf(rq.value) }
  const plan = planStemVariants(section, 'Mix', rq.value, { mode: 'tracks' })
  const folder = path.dirname(dest)
  return {
    ok: true,
    lengthSamples: span.value.lengthSamples,
    stems: plan.map((it) => ({
      name: it.stem.name,
      render: async (signal: AbortSignal): Promise<Buffer> => {
        let bytes: Buffer | null = null
        const memory = async (): Promise<RenderSink> => {
          const parts: Buffer[] = []
          return { write: async (d) => { parts.push(Buffer.from(d)) }, commit: async () => { bytes = Buffer.concat(parts) }, abort: async () => { parts.length = 0 } }
        }
        const made = stemJob(c, folder, it.stem, it.request, path.join(dest, it.file), `Exchange stem ${String(it.stem.index).padStart(2, '0')} ${it.stem.name}`, memory)
        if ('error' in made) throw new Error(made.error)
        const jobs = renderJobs(k.s.service)
        // L3: rendered into memory for this package: no output path in Jobs, no Retry into a buffer nobody reads.
        const added = jobs.add({ ...made.job, memoryOnly: true })
        if (!added.ok) throw new Error(added.error)
        const stop = (): void => { jobs.cancel(added.id) }
        signal.addEventListener('abort', stop)
        try {
          for (;;) {
            const j = jobs.list().find((x) => x.id === added.id)
            if (!j || j.status === 'cancelled') throw new Error('cancelled')
            if (j.status === 'failed') throw new Error(j.error ?? 'The stem could not be rendered.')
            if (j.status === 'done' && bytes) return bytes
            await new Promise((r) => setTimeout(r, 100))
          }
        } finally {
          signal.removeEventListener('abort', stop)
        }
      }
    }))
  }
}

/**
 * R12b-stems-midi: the mix in the chosen format plus each extra format, as one batch of jobs. The main file is the save dialog's
 * answer (the user confirmed any overwrite there); the extra files sit next to it and are never overwritten silently.
 */
async function startMixVariants(c: StemRenderStart, file: string): Promise<unknown> {
  const reqs = renderFormatRequests(c.request)
  const names = mixVariantFiles(path.basename(file), reqs)
  const dir = path.dirname(file)
  const files: string[] = []
  const items: RenderJobParams[] = []
  for (let i = 0; i < reqs.length; i++) {
    const r = reqs[i]!
    const name = path.join(dir, names[i]!)
    const problem = outputFileProblem(name, containerOf(r))
    if (problem) return { ok: false, error: problem }
    const target = path.resolve(c.domain ? name + '.mmenc' : name)
    if (i > 0 && (await stat(target).catch(() => null))) return { ok: false, error: `${path.basename(target)} already exists in that folder. Choose another name or remove the extra format.` }
    const made = stemJob(c, dir, { trackIds: [] }, r, target, `${c.domain ? 'Encrypted mix' : 'Mix'} as ${formatLabel(r)}`)
    if ('error' in made) return { ok: false, error: made.error }
    files.push(target)
    items.push(made.job)
  }
  const batch = renderJobs(c.s.service).addBatch(items)
  return batch.ok ? { ok: true, id: batch.ids[0], ids: batch.ids, file: files[0], files } : { ok: false, error: batch.error }
}

/** MX2j: the last `audio:playback:sync` arguments, so a solo mode change can re-sync the same section. */
let lastSyncArgs: { raw: unknown; refsRaw: unknown; metronomeRaw: unknown } | null = null

/**
 * `audio:playback:sync`. MX2j: the live graph follows the monitor solo mode (playbackSoloPlan): in place = today's graph solo;
 * AFL/PFL = solo leaves the main mix alone and the soloed tracks get their engine solo tap. Renders and bounces never come here.
 */
async function playbackSync(s: PlaybackSession, raw: unknown, refsRaw: unknown, metronomeRaw: unknown): Promise<unknown> {
  const m = readMusic(raw)
  if (m.status !== 'ok') return { ok: false, error: 'This project has no editable music section.' }
  if (typeof refsRaw !== 'object' || refsRaw === null || Array.isArray(refsRaw)) return { ok: false, error: 'Bad media references.' }
  const refs = cleanRefs(refsRaw)
  if (!refs) return { ok: false, error: entriesCount(refsRaw) > MAX_REFS ? 'Too many media references.' : 'Bad media references.' }
  lastSyncArgs = { raw, refsRaw, metronomeRaw }
  // G-4: VCAs folded in before the solo plan (a VCA solo solos its members) and the fader-only fast path (a VCA move is a level change).
  // EP-2: modulators fold into automation lanes after the VCAs (a modulated volume adds to the VCA-summed lane).
  // 1.6.14: inactive tracks are removed first, so nothing is loaded or processed for them (live = export).
  const plan = playbackSoloPlan(withoutInactiveTracks(applyModulation(applyVcas(m.section))), monitorSoloMode())
  const mix = plan.section
  const metroKey = JSON.stringify(metronomeRaw ?? null)
  // DAW-D18b: a fader/pan-only change while instruments play is sent as track levels, so the instrument keeps sounding.
  // (MX2j: with AFL/PFL a solo change leaves `mix` unchanged, so it also lands here: only the taps change.)
  const unchangedGraph = !!(live?.active && lastSyncedSection && metroKey === lastMetronomeKey && JSON.stringify(refs) === JSON.stringify(liveRefs))
  const levels = unchangedGraph && lastSyncedSection ? faderOnlyChanges(lastSyncedSection, mix) : null
  if (levels) return syncFaderOnly(s, levels, mix, plan.taps)
  // MX-racksd2: a rack-only change (macro, layer gain/range) is one `rackSet` per track; the host is not re-prepared.
  const racks = unchangedGraph && lastSyncedSection && s.service.protocolVersion >= RACK_SLOT_PROTOCOL
    ? rackOnlyChanges(lastSyncedSection, mix, (id) => pluginSlots?.rackSlots(id) ?? new Set()) : null
  if (racks && live) return syncRackOnly(live, racks, mix)
  lastMetronomeKey = metroKey
  // A new graph retires the instrument host (the service does the same on setGraph); play starts a fresh one.
  // DAW-E3e: a full sync while instruments play (an edit, a plugin slot change) re-seeds the host at the playhead below,
  // instead of leaving the transport running with no instrument until the next Play.
  const resumeAt = live?.active ? (lastTransport?.samplePosition ?? s.engine.state.position) : null
  await live?.stop()
  liveSection = instrumentsOn() && hasInstrumentClips(mix) ? mix : null
  liveRefs = refs
  lastSyncedSection = mix
  // MU-7b: the metronome is a playback-only extra; renders and bounces sync without it, so clicks never reach an exported mix.
  const metronome = metronomeRaw === undefined || metronomeRaw === null ? undefined : validateMetronomeGraph(metronomeRaw)
  if (metronome === 'bad') return { ok: false, error: 'Bad metronome clicks.' }
  const res = await s.sync(mix, refs, metronome)
  if (res.ok) await afterFullSync(s, m.section, plan.taps, resumeAt)
  return res
}

/** MX2j/DAW-D18b: a fader/pan-only change is sent as track levels, so playing instruments keep sounding. */
async function syncFaderOnly(s: PlaybackSession, levels: NonNullable<ReturnType<typeof faderOnlyChanges>>, mix: MusicSection, taps: ReadonlyMap<string, 1 | 2>): Promise<unknown> {
  for (const l of levels) {
    const r = await s.engine.setTrack(l.track, { gain: l.gain, pan: l.pan })
    if (!r.ok) return { ok: false, error: r.error ?? 'The audio engine did not accept the level.' }
  }
  lastSyncedSection = mix
  liveSection = mix
  await applySoloTaps(s, taps)
  return { ok: true, missing: [], failed: [], loaded: [] }
}

/** MX-racksd2: a rack-only change is one `rackSet` per track. */
async function syncRackOnly(lv: NonNullable<typeof live>, racks: NonNullable<ReturnType<typeof rackOnlyChanges>>, mix: MusicSection): Promise<unknown> {
  for (const r of racks) {
    const reply = await lv.rackSet(r.track, r.snapshot)
    if (!reply.ok) return { ok: false, error: reply.error ?? 'The rack could not be updated.' }
  }
  lastSyncedSection = mix
  liveSection = mix
  return { ok: true, missing: [], failed: [], loaded: [] }
}

/** After a successful full graph sync: solo taps, plugin slots, editors, PDC, and re-seeding the instrument host at the playhead. */
async function afterFullSync(s: PlaybackSession, section: MusicSection, taps: ReadonlyMap<string, 1 | 2>, resumeAt: number | null): Promise<void> {
  await applySoloTaps(s, taps)
  // DAW-E3a2: after the graph (a slot needs its track in the graph). A slot problem is shown on the slot, never fails the sync.
  await pluginSlots?.sync(section).catch(() => undefined)
  if (pluginSlots) editorHooks?.synced(section) // DAW-E5a: restore saved editors / close removed slots' editors
  pdcPoller?.poke() // DAW-E6-3: graph or slots changed
  if (resumeAt !== null && live && liveSection && instrumentsOn()) {
    const resumed = await locateWithInstruments(s, { live, section: liveSection }, { action: 'locate', position: resumeAt } as TransportAction & { action: 'locate' })
    if (!resumed.ok) broadcast('audio:instrument:notice', { message: resumed.error })
  }
}

/** MX2j: sends the solo taps; the monitor speakers follow the solo bus only while a tap is really on. Never fails the sync. */
async function applySoloTaps(s: PlaybackSession, taps: ReadonlyMap<string, 1 | 2>): Promise<void> {
  const r = await s.engine.setSoloTaps(taps).catch(() => ({ ok: false }))
  setMonitorSoloActive(r.ok && taps.size > 0)
}

export function registerAudioPlaybackIpc(handle: Handle): void {
  // POST-delivery-wiring: the post cue sheet file. The window sends only the text and a title; the file comes from the save dialog.
  // A protected project writes it sealed (`.mmenc` through the same encrypted sink as protected audio), never a plain copy.
  handle('postCue:save', async (e, kindRaw: unknown, textRaw: unknown, baseRaw: unknown) => {
    const csv = kindRaw === 'csv'
    if (!csv && kindRaw !== 'txt') return { ok: false, error: 'Unknown file type.' }
    if (typeof textRaw !== 'string' || textRaw.length > 2_000_000) return { ok: false, error: 'That cue sheet is too large.' }
    const name = cueSheetFileName(typeof baseRaw === 'string' ? baseRaw : '', csv ? 'csv' : 'txt')
    const domain = activeAudioProtectionDomain()
    const win = BrowserWindow.fromWebContents((e as { sender: Electron.WebContents }).sender)
    const res = await dialog.showSaveDialog(win!, { title: domain ? 'Save the cue sheet (encrypted)' : 'Save the cue sheet', defaultPath: path.join(app.getPath('documents'), name), filters: csv ? [{ name: 'CSV list', extensions: ['csv'] }] : [{ name: 'Text list', extensions: ['txt'] }] })
    if (res.canceled || !res.filePath) return { ok: false, cancelled: true }
    const target = path.resolve(domain ? res.filePath + '.mmenc' : res.filePath)
    let sink: RenderSink
    if (!domain) sink = await plainSink(target)
    else {
      await registerProtectedAudioOutput(domain, target)
      const key = protectedAudioKey(domain)
      if (!key) return { ok: false, error: 'Unlock this project\'s protection to save the cue sheet.' }
      sink = await encryptedSink(target, key, Buffer.from(domain, 'hex'))
    }
    try {
      await sink.write(Buffer.from(textRaw, 'utf8'))
      await sink.commit()
    } catch (err) {
      await sink.abort().catch(() => undefined)
      return { ok: false, error: err instanceof Error ? err.message : 'The cue sheet could not be saved.' }
    }
    return { ok: true, file: target, sealed: !!domain }
  })

  handle('audio:render:start', async (e, raw: unknown, refsRaw: unknown, requestRaw: unknown) => {
    const read = readMusic(raw)
    if (read.status !== 'ok') return { ok: false, error: 'This project has no editable music section.' }
    // G-4: the render plays what playback plays: VCAs folded in before stems (their solo plan) and the instrument score.
    const m = { ...read, section: withoutInactiveTracks(applyModulation(applyVcas(read.section))) }
    // MIDI/instrument tracks are rendered by the in-service instrument path; the audio graph sees an audio-only section.
    const viaInstruments = instrumentsOn() && !!m.section.midi?.clips.length
    // The graph keeps the instrument tracks (as clip-less tracks: the service attaches the sources to them by id, and their
    // fader/pan/mute/solo apply); only the refusal check looks at the audio-only view.
    const section = m.section
    const limitation = musicRenderRefusal(viaInstruments ? audioOnlySection(m.section) : m.section)
    if (limitation) return { ok: false, error: limitation }
    const k = playback()
    if ('error' in k) return { ok: false, error: k.error }
    const refs = cleanRefs(refsRaw)
    if (!refs) return { ok: false, error: 'Bad media references.' }
    const domain = activeAudioProtectionDomain()
    if (!domain && Object.values(refs).some((ref) => isProtectedPath(ref) || isProtectedAudioRef(ref))) return { ok: false, error: 'Protect this project before rendering protected audio; an encrypted destination is required.' }
    const rq = validateRenderRequest(requestRaw)
    if (!rq.ok) return { ok: false, error: rq.error }
    const container = containerOf(rq.value)
    const span = renderSpan(m.section, rq.value.range)
    if (!span.ok) return { ok: false, error: span.error }
    const out = renderOutput(rq.value, m.section.sampleRate, span.value.lengthSamples)
    // A WAV file switches to RF64 past 4 GB; AIFF and the stream piped to the FLAC/MP3 encoder keep the classic limit.
    const tooBig = (container === 'wav' ? exportWavSizeProblem : wavSizeProblem)(out.frames, out.channels, rq.value.bitDepth)
    if (tooBig) return { ok: false, error: tooBig }
    // DAW-D17b: stems go to a folder chosen in the dialog (the window never names a path); the file names come from the plan.
    if (rq.value.stems) return startStemRender({ sender: (e as { sender: Electron.WebContents }).sender, section: m.section, viaInstruments, domain, s: k.s, refs, request: rq.value, span: span.value, container })
    // The file comes from the save dialog (the window never names a path). The in-app harness answers the dialog with
    // MM_TEST_SAVE_WAV, honoured only with the test hooks (an unpackaged app with isolated data).
    let file: string | null
    if (isTestHooks() && process.env['MM_TEST_SAVE_WAV']) file = process.env['MM_TEST_SAVE_WAV']
    else {
      const win = BrowserWindow.fromWebContents((e as { sender: Electron.WebContents }).sender)
      const res = await dialog.showSaveDialog(win!, { title: `Mix as ${containerLabel(container)}`, defaultPath: path.join(app.getPath('music'), defaultRenderName(container)), filters: [renderFileFilter(container)] })
      file = res.canceled || !res.filePath ? null : res.filePath
    }
    if (!file) return { ok: false, cancelled: true }
    const problem = outputFileProblem(file, container)
    if (problem) return { ok: false, error: problem }
    const dir = path.dirname(file)
    const st = await stat(dir).catch(() => null)
    if (!st?.isDirectory()) return { ok: false, error: "That folder can't be found." }
    if (rq.value.variants?.length) return startMixVariants({ sender: (e as { sender: Electron.WebContents }).sender, section: m.section, viaInstruments, domain, s: k.s, refs, request: rq.value, span: span.value, container }, file)
    const target = path.resolve(domain ? file + '.mmenc' : file)
    let instruments: InstrumentScore | undefined
    if (viaInstruments) {
      const built = buildInstrumentScore(m.section, span.value.startSample, span.value.lengthSamples)
      if (!built.ok) return { ok: false, error: `MIDI cannot be rendered: ${built.reason}.` }
      instruments = built.value
    }
    // DAW-D10 cp4d-3d: sampler tracks of THIS render (plan from the section being rendered, refs from this request). Samples stream
    // through the session pump into memory (protected media decrypts in RAM); a page that is not ready fails the render natively.
    const renderLoaded: number[] = []
    const renderSamplers: SamplerSources = {
      plan: (trackId) => samplerFromInstrument(section.tracks.find((x) => x.id === trackId)?.instrument as { [k: string]: unknown } | undefined),
      loader: createSampleLoader({ pump: k.s.pump, resolve: resolveMedia, sampleRate: () => section.sampleRate, ref: (media) => refs[media] }),
      plugin: (trackId) => pluginSlots?.instrumentTracks().has(trackId) ?? false, // DAW-E3b hosted instrument
      outputs: (trackId) => (k.s.service.protocolVersion >= MULTI_OUTPUT_PROTOCOL ? wireOutputs(section, trackId) : undefined), // DAW-G2
      rack: (trackId) => rackOf(section, trackId, k.s.service.protocolVersion), // MX-racksd2
    }
    const r = renderJobs(k.s.service).add({
      ...(instruments ? { instruments, samples: {
        attach: (tracks) => attachSamplers(tracks, renderSamplers, renderLoaded),
        release: async () => { const hs = renderLoaded.splice(0); for (const h of hs) await renderSamplers.loader.unload(h).catch(() => undefined) }
      } } : {}),
      title: `${domain ? 'Encrypted mix' : 'Mix'} as ${containerLabel(container)}`,
      describeSlot: slotNames(section),
      file: target,
      request: rq.value,
      sampleRate: section.sampleRate,
      startSample: span.value.startSample,
      lengthSamples: span.value.lengthSamples,
      ...(section.master.format ? { masterFormat: section.master.format } : {}),
      prepare: async () => {
        await live?.stop() // the sync replaces the service graph and retires any host (QA 7b #6): stop the feeder first
        lastMetronomeKey = '' // render graph (no metronome): the next editor sync is a full one
        const s = await k.s.sync(section, refs)
        return { ok: s.ok, error: s.error, missing: s.missing, failed: s.failed }
      },
      openSink: async () => {
        let inner: RenderSink
        if (!domain) inner = await plainSink(target)
        else {
          await registerProtectedAudioOutput(domain, target)
          const key = protectedAudioKey(domain)
          if (!key) throw new Error('Unlock this audio protection domain to render the mix.')
          inner = await encryptedSink(target, key, Buffer.from(domain, 'hex'))
        }
        // FLAC/MP3: the encoder's stdout goes into the same sink (never a temp file), so protected output stays encrypted.
        return isEncoded(container) ? encodingSink(inner, { container, bitDepth: rq.value.bitDepth, kbps: rq.value.kbps, title: rq.value.title, tags: rq.value.tags }) : inner
      },
      spaceProblem: async (bytes) => {
        const free = await freeBytes(dir).catch(() => null)
        return free !== null && free < bytes + 50e6 ? 'There is not enough free space for this render on that drive.' : null
      }
    })
    return r.ok ? { ok: true, id: r.id, file: target } : { ok: false, error: r.error }
  })

  /**
   * DAW-D9 7b-ii: freeze / bounce an instrument track into NEW audio (reply `{ ok, made }`; the window builds the one-undo commands
   * with `derivedCommands`). Files go to `<userData>/derived-audio/<random id>.wav[.mmenc]`, encrypted and registered in the outputs
   * manifest (inside `encryptedDest.open`) for a protected profile. Same gate as the mix render: Music Studio flag or test hooks.
   */
  handle('audio:derive:instrumentBounce', async (_e, raw: unknown, trackIdRaw: unknown, freezeRaw: unknown, modeRaw: unknown) => {
    if (!instrumentsOn()) return { ok: false, error: 'Instrument tracks are not available.' }
    const m = readMusic(raw)
    if (m.status !== 'ok') return { ok: false, error: 'This project has no editable music section.' }
    if (typeof trackIdRaw !== 'string' || trackIdRaw.length < 1 || trackIdRaw.length > 200) return { ok: false, error: 'Select an instrument track.' }
    if (modeRaw !== undefined && modeRaw !== null && !BOUNCE_MODES.includes(modeRaw as BounceMode)) return { ok: false, error: 'Unknown bounce mode.' }
    const planned = planInstrumentBounce(m.section, trackIdRaw, { freeze: freezeRaw === true })
    if (!planned.ok) return { ok: false, error: planned.reason }
    // DAW-D16b: main decides the mode from the track itself (real-time-only inserts force it; the window cannot turn it off).
    const track = m.section.tracks.find((t) => t.id === trackIdRaw)!
    const choice = chooseBounceMode(track, modeRaw === 'realtime' ? 'realtime' : 'offline')
    return deriveFromPlan(planned.plan, {}, choice.mode === 'realtime' ? { latency: bounceLatency(track).samples } : undefined)
  })

  /** DAW-D16b: cancels the bounce being made (the job is cancelled; its partial file is deleted, nothing is applied). */
  handle('audio:derive:cancel', async () => ({ ok: deriveJobId !== null && (renders?.cancel(deriveJobId) ?? false) }))

  /**
   * DAW-CARRY-4: reverse / consolidate / bounce chosen audio clips into NEW audio (reply `{ ok, made, plan }`; the window applies
   * `derivedCommands` as one undo step). Originals are never written. Refs come from the window (Library media resolve there).
   */
  handle('audio:derive:clips', async (_e, raw: unknown, opRaw: unknown, idsRaw: unknown, refsRaw: unknown) => {
    const m = readMusic(raw)
    if (m.status !== 'ok') return { ok: false, error: 'This project has no editable music section.' }
    if (opRaw !== 'reverse' && opRaw !== 'consolidate' && opRaw !== 'bounce') return { ok: false, error: 'Unknown operation.' }
    if (!Array.isArray(idsRaw) || idsRaw.length < 1 || idsRaw.length > 500 || idsRaw.some((i) => typeof i !== 'string' || i.length < 1 || i.length > 200)) return { ok: false, error: 'Select a clip first.' }
    const refs = cleanRefs(refsRaw)
    if (!refs) return { ok: false, error: 'Bad media references.' }
    const planned = planDerived(m.section, opRaw, idsRaw as string[])
    if (!planned.ok) return { ok: false, error: planned.reason }
    return deriveFromPlan(planned.plan, refs)
  })

  /**
   * DAW-E9: stretch / pitch-shift one audio clip into NEW audio rendered from its ORIGINAL range (reply `{ ok, made?, cached?, reset? }`;
   * the window applies `stretchCommand` as one undo step). Neutral settings or a source already made for the same stretch key
   * reply without rendering. Same protected-media rules as Reverse: encrypted destination, in-memory work only.
   */
  handle('audio:derive:stretch', async (_e, raw: unknown, idRaw: unknown, settingsRaw: unknown, refsRaw: unknown) => {
    const m = readMusic(raw)
    if (m.status !== 'ok') return { ok: false, error: 'This project has no editable music section.' }
    if (typeof idRaw !== 'string' || idRaw.length < 1 || idRaw.length > 200) return { ok: false, error: 'Select a clip first.' }
    const refs = cleanRefs(refsRaw)
    if (!refs) return { ok: false, error: 'Bad media references.' }
    const planned = planStretch(m.section, idRaw, settingsRaw as StretchSettings)
    if (!planned.ok) return { ok: false, error: planned.reason }
    if (planned.plan.reset) return { ok: true, reset: true }
    if (planned.plan.cached) return { ok: true, cached: planned.plan.cached.id }
    const tooBig = wavSizeProblem(planned.plan.outputLength, RENDER_CHANNELS, 32)
    if (tooBig) return { ok: false, error: tooBig }
    return deriveFromPlan(planned.plan, refs, undefined, stretchTransform(planned.plan))
  })

  /**
   * R12b: process one audio clip offline (normalize, gain, reverse, fades, DC removal, silence, pitch, time) into NEW audio rendered
   * from its ORIGINAL range (reply `{ ok, made?, cached?, reset? }`; the window applies `offlineCommand` as one undo step).
   * Same protected-media rules as stretch: encrypted destination, in-memory work only.
   */
  handle('audio:derive:offline', async (_e, raw: unknown, idRaw: unknown, historyRaw: unknown, refsRaw: unknown) => {
    const m = readMusic(raw)
    if (m.status !== 'ok') return { ok: false, error: 'This project has no editable music section.' }
    if (typeof idRaw !== 'string' || idRaw.length < 1 || idRaw.length > 200) return { ok: false, error: 'Select a clip first.' }
    const refs = cleanRefs(refsRaw)
    if (!refs) return { ok: false, error: 'Bad media references.' }
    const planned = planOffline(m.section, idRaw, historyRaw as OfflineHistory)
    if (!planned.ok) return { ok: false, error: planned.reason }
    if (planned.plan.reset) return { ok: true, reset: true }
    if (planned.plan.cached) return { ok: true, cached: planned.plan.cached.id }
    const tooBig = wavSizeProblem(planned.plan.outputLength, RENDER_CHANNELS, 32)
    if (tooBig) return { ok: false, error: tooBig }
    return deriveFromPlan(planned.plan, refs, undefined, offlineTransform(planned.plan))
  })

  /**
   * POST-spectral-render: renders a clip's saved spectral recipe from its real source into a NEW audio file (encrypted for a
   * protected profile, no plaintext temp). The window sends the section, the track/clip and the media refs; the recipe, the clip and
   * the source hash are all read or computed here. Reply `{ ok, made: { source, clipId }, bytes }` or `{ ok: false, error, stale? }`.
   */
  handle('audio:spectral:render', async (_e, raw: unknown, trackRaw: unknown, clipRaw: unknown, refsRaw: unknown) => {
    const m = readMusic(raw)
    if (m.status !== 'ok') return { ok: false, error: 'This project has no editable music section.' }
    if (typeof trackRaw !== 'string' || typeof clipRaw !== 'string' || trackRaw.length > 200 || clipRaw.length > 200) return { ok: false, error: 'Select a clip first.' }
    const refs = cleanRefs(refsRaw)
    if (!refs) return { ok: false, error: 'Bad media references.' }
    const recipe = m.section.spectral?.recipes.find((r) => r.trackId === trackRaw && r.clipId === clipRaw)
    const clip = m.section.tracks.find((t) => t.id === trackRaw && t.type === 'audio')?.clips?.find((c) => c.id === clipRaw)
    if (!recipe || !clip) return { ok: false, error: 'Save a spectral repair on this clip first.' }
    const ref = refs[mediaKey(clip.media)]
    if (!ref) return { ok: false, error: 'The clip\'s audio file is not available.' }
    const domain = activeAudioProtectionDomain()
    if (!domain && (isProtectedPath(ref) || isProtectedAudioRef(ref))) return { ok: false, error: 'Protect this project before making new audio from protected audio; an encrypted destination is required.' }
    const media = await resolveMedia(ref, m.section.sampleRate)
    if (!media.ok) return { ok: false, error: media.error }
    const dir = path.join(app.getPath('userData'), 'derived-audio')
    await mkdir(dir, { recursive: true })
    const dest = domain
      ? encryptedDest(dir, Buffer.from(domain, 'hex'), () => protectedAudioKey(domain), (f) => registerProtectedAudioOutput(domain, f))
      : plainDest(dir)
    const sourceName = (m.section.sources ?? []).find((s) => s.id === clip.media.id)?.name ?? 'clip'
    const r = await renderSpectralRepair({ recipe, media: { input: media.input, sourceChannels: media.sourceChannels }, bin: FFMPEG, sampleRate: m.section.sampleRate, dest, newId: () => randomUUID(), name: `Repaired ${sourceName}`.slice(0, 200) })
    return r.ok ? { ok: true, made: { source: r.source, clipId: randomUUID() }, bytes: r.bytes } : { ok: false, error: r.error, ...(r.stale ? { stale: true } : {}) }
  })

  async function deriveFromPlan(plan: DerivablePlan, refs: Record<string, string>, rt?: { latency: number }, transform?: DeriveTransform): Promise<unknown> {
    const k = playback()
    if ('error' in k) return { ok: false, error: k.error }
    if (rt && k.s.engine.state.loop?.enabled) return { ok: false, error: 'Turn looping off before a real-time bounce.' }
    const domain = activeAudioProtectionDomain()
    // Protected sources need an encrypted destination (same rule as the mix render).
    if (!domain && Object.values(refs).some((ref) => isProtectedPath(ref) || isProtectedAudioRef(ref))) return { ok: false, error: 'Protect this project before making new audio from protected audio; an encrypted destination is required.' }
    const tooBig = wavSizeProblem(plan.lengthSamples, RENDER_CHANNELS, 32)
    if (tooBig) return { ok: false, error: tooBig }
    const dir = path.join(app.getPath('userData'), 'derived-audio')
    await mkdir(dir, { recursive: true })
    // Stale `.part` files from a crashed earlier bounce: removed only while no other bounce runs. Finished files are never swept
    // here (the app cannot list every project that references the shared folder).
    const others = bouncesRunning
    bouncesRunning++
    try {
    await sweepDerivedAudio({ dir, referenced: [], jobRunning: others > 0, partsOnly: true }).catch(() => undefined)
    const dest = domain
      ? encryptedDest(dir, Buffer.from(domain, 'hex'), () => protectedAudioKey(domain), (f) => registerProtectedAudioOutput(domain, f))
      : plainDest(dir)
    const r = await deriveAudio({
      plan,
      ...(transform ? { transform } : {}),
      jobs: renderJobs(k.s.service),
      dest,
      newId: () => randomUUID(),
      prepare: async () => {
        await live?.stop() // the sync replaces the service graph and retires any host: stop the feeder first
        lastMetronomeKey = '' // derive graph: the next editor sync is a full one
        const s = await k.s.sync(plan.renderSection, refs)
        return { ok: s.ok, error: s.error, missing: s.missing, failed: s.failed }
      },
      spaceProblem: async (bytes) => {
        const free = await freeBytes(dir).catch(() => null)
        return free !== null && free < bytes + 50e6 ? 'There is not enough free space for this audio on that drive.' : null
      },
      onQueued: (id) => { deriveJobId = id },
      ...(rt ? { realtime: realtimeCapture({
        transport: (a) => k.s.engine.transport(a) as never,
        request: (r) => k.s.service.request(r) as never,
        instruments: instrumentsOn() && live && hasInstrumentClips(plan.renderSection)
          ? { start: (section, position) => { liveSection = section; liveRefs = refs; return live!.start(section, position) }, stop: () => live!.stop(), get startClock() { return live?.startClock ?? null } }
          : null,
        section: plan.renderSection,
        startSample: plan.startSample,
        lengthSamples: plan.lengthSamples,
        latency: rt.latency
      }) } : {})
    })
    deriveJobId = null
    // The graph now holds the bounce section; the window syncs its real section again before the next play.
    liveSection = null
    return r.ok ? { ok: true, made: r.made, bytes: r.bytes } : { ok: false, error: r.error }
    } finally { bouncesRunning-- }
  }

  const wrap = (fn: (s: PlaybackSession, ...a: unknown[]) => Promise<unknown> | unknown) => async (_e: unknown, ...a: unknown[]): Promise<unknown> => {
    const k = playback()
    if ('error' in k) return { ok: false, error: k.error }
    return fn(k.s, ...a)
  }

  // MX2j: a new solo mode re-syncs the last synced section (never creates the session or starts the service).
  onMonitorSoloMode(() => {
    const s = session, a = lastSyncArgs
    if (s && a) void playbackSync(s, a.raw, a.refsRaw, a.metronomeRaw).catch(() => undefined)
  })
  handle('audio:playback:sync', wrap((s, raw, refsRaw, metronomeRaw) => playbackSync(s, raw, refsRaw, metronomeRaw)))

  // DAW-E6-3: the Mix view opened/closed. Never creates the session or starts the service (a video-only project never
  // syncs, so it has no poller); with a session the poller polls getPdc at most 2 Hz while open.
  handle('audio:pdc:watch', (_e, openRaw) => {
    if (typeof openRaw !== 'boolean') return { ok: false, error: 'Bad value.' }
    pdcWatch = openRaw
    pdcPoller?.watch(openRaw)
    return { ok: true }
  })

  // R12b low-latency record mode: { on, tracks } = the live graph track ids. Never creates the session or starts the service
  // (no session = nothing to switch); session state only, the poller switches it off at session end.
  handle('audio:pdc:lowLatency', async (_e, onRaw, tracksRaw) => {
    const v = parseLowLatency(onRaw, tracksRaw)
    if (!v) return { ok: false, error: 'Bad value.' }
    if (!pdcPoller) return { ok: false, error: 'No music session.' }
    return pdcPoller.setLowLatency(v.on, v.tracks)
  })

  // DAW-E6c: the Performance panel opened/closed. Never creates the session or starts the service; with a session the
  // poller asks getPerf at 2 Hz while open and not at all while closed (the service then switches node timing off).
  handle('audio:perf:watch', (_e, openRaw) => {
    if (typeof openRaw !== 'boolean') return { ok: false, error: 'Bad value.' }
    perfWatch = openRaw
    perfPoller?.watch(openRaw)
    return { ok: true, session: perfPoller !== null }
  })

  // DAW-E3a2: the user's "Re-enable" of a slot bypassed after a crash. Ids only (validated); Music Studio gate as the sync.
  handle('plugins:slot:reenable', wrap(async (_s, chainRaw, slotIdRaw) => {
    if (typeof chainRaw !== 'string' || typeof slotIdRaw !== 'string' || chainRaw.length > 128 || slotIdRaw.length > 128) return { ok: false, error: 'Bad slot.' }
    return { ok: (await pluginSlots?.reenable(chainRaw, slotIdRaw)) ?? false }
  }))
  // A running slot's parameters (id + name bounded by parsePluginParamList) for its Automate menu and the Modulate picker.
  // Ids only in; never starts the audio service (no relay = nothing runs = no list).
  handle('plugins:slot:params', wrap(async (_s, chainRaw, slotIdRaw) => {
    if (typeof chainRaw !== 'string' || typeof slotIdRaw !== 'string' || chainRaw.length > 128 || slotIdRaw.length > 128) return { ok: false, error: 'Bad slot.' }
    return { ok: true, params: (await pluginSlots?.paramList(chainRaw, slotIdRaw)) ?? [] }
  }))
  // DAW-E4a2: save refresh. Reads the current settings of every running hosted slot (relay.captureStates: one slot after the
  // other, bounded, failures keep the old blob and emit a notice). Never starts the audio service: without a relay nothing runs,
  // so there is nothing to read. Music Studio gate as the sync; refused while locked by the handle wrapper; editor window only.
  handle('plugins:captureStates', async () => {
    const k = musicAudioService()
    if ('error' in k) return { ok: false, error: k.error }
    if (!pluginSlots) return { ok: true, items: [] }
    const got = await pluginSlots.captureStates()
    return { ok: true, items: got.map((c) => c.ok
      ? { chain: c.chain, slotId: c.slotId, ok: true, data: Buffer.from(c.bytes.buffer, c.bytes.byteOffset, c.bytes.byteLength).toString('base64'), pluginVersion: c.pluginVersion }
      : { chain: c.chain, slotId: c.slotId, ok: false, message: c.message }) }
  })
  // DAW-E3a2 cp5: test hooks only (in-app crash check); the service refuses pluginSlotKill without its own --test-hooks too.
  handle('plugins:slot:testKill', wrap(async (_s, chainRaw, slotIdRaw) => {
    if (!isTestHooks()) return { ok: false, error: 'Not available.' }
    if (typeof chainRaw !== 'string' || typeof slotIdRaw !== 'string' || chainRaw.length > 128 || slotIdRaw.length > 128) return { ok: false, error: 'Bad slot.' }
    return { ok: (await pluginSlots?.testKill(chainRaw, slotIdRaw)) ?? false }
  }))
  // DAW-E3e: test hooks only (in-app check): where a live note stops (service instrumentStatus + slot states, no paths).
  handle('plugins:slot:testStatus', wrap(async (s) => {
    if (!isTestHooks()) return { ok: false, error: 'Not available.' }
    const instrument = await s.service.request({ type: 'instrumentStatus' } as never)
    const slots = await s.service.request({ type: 'pluginSlotStatus' } as never)
    return {
      ok: true, live: { active: live?.active ?? false, error: live?.error ?? null, sent: live?.sent ?? 0 },
      instrumentTracks: [...(pluginSlots?.instrumentTracks() ?? [])],
      instrument: instrument.ok ? instrument.result : instrument.error, slots: slots.ok ? slots.result['slots'] : slots.error,
    }
  }))

  handle('audio:playback:import', async (_e, raw: unknown) => {
    const q = validateImportRequest(raw)
    if (!q.ok) return { ok: false, error: q.error }
    const k = musicAudioService() // flag check only: importing reads files but does not start the engine
    if ('error' in k) return { ok: false, error: k.error }
    const items: { ref: string; name: string; duration: number; lengthSamples: number; channels: number; sourceRate: number | null }[] = []
    const skipped: { ref: string; error: string }[] = []
    for (const r of q.value.refs) {
      const c = await checkMediaRef(r)
      if (!c.ok) { skipped.push({ ref: r, error: c.error }); continue }
      try {
        const info = isProtectedAudioRef(c.ref) ? { ...await protectedAudioMetadata(c.ref), hasAudio: true } : await probeMedia(c.ref)
        if (!info.hasAudio || !info.channels || !info.duration) { skipped.push({ ref: r, error: 'The file has no audio.' }); continue }
        items.push({ ref: c.ref, name: c.protected ? 'Protected audio' : path.basename(c.ref), duration: info.duration, lengthSamples: lengthInSamples(info.duration, q.value.sampleRate), channels: info.channels, sourceRate: info.sampleRate })
      } catch (err) {
        skipped.push({ ref: r, error: err instanceof Error ? err.message : 'The file could not be read.' })
      }
    }
    const starts = placeSequential(q.value.playhead, items.map((i) => i.lengthSamples))
    return { ok: true, items: items.map((it, i) => ({ ...it, start: starts[i]! })), skipped }
  })

  handle('audio:playback:peaks', async (_e, ref: unknown, mediaId: unknown, channels: unknown, sampleRate: unknown) => {
    const k = musicAudioService()
    if ('error' in k) return { ok: false, error: k.error }
    const c = await checkMediaRef(ref)
    if (!c.ok) return c
    if (typeof mediaId !== 'string' || mediaId.length < 1 || mediaId.length > 128) return { ok: false, error: 'Bad media id.' }
    if (typeof channels !== 'number' || !Number.isInteger(channels) || channels < 1 || channels > 8 || channels === 7) return { ok: false, error: 'Bad channel count.' }
    if (typeof sampleRate !== 'number' || !Number.isInteger(sampleRate) || sampleRate < 8000 || sampleRate > 384000) return { ok: false, error: 'Bad sample rate.' }
    try {
      const p = await peaksFor({ ref: c.ref, mediaId, sampleRate, sourceChannels: channels, plainCacheDir: path.join(app.getPath('userData'), 'cache', 'waves') })
      return { ok: true, blockFrames: p.blockFrames, sampleRate: p.sampleRate, totalFrames: p.totalFrames, data: p.data }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Peaks could not be made.' }
    }
  })

  // A window may not flood the engine with locates: one per sender every LOCATE_GAP_MS is passed on, the rest are dropped (latest user action wins on the next).
  const lastLocate = new Map<number, number>()
  handle('audio:transport', async (e, raw: unknown) => {
    const k = playback()
    if ('error' in k) return { ok: false, error: k.error }
    const s = k.s
    const a = validateTransportRequest(raw)
    if (!a.ok) return { ok: false, error: a.error }
    if (a.value.action === 'locate') {
      const id = (e as { sender?: { id?: number } }).sender?.id ?? 0
      const now = Date.now()
      if (now - (lastLocate.get(id) ?? 0) < LOCATE_GAP_MS) return { ok: true, result: 'throttled' }
      lastLocate.set(id, now)
      if (lastLocate.size > 64) lastLocate.clear()
    }
    if (!(await s.service.ensureStarted())) return { ok: false, error: 'The audio engine is not available.' }
    if (a.value.action === 'play') await s.service.request({ type: 'setTransportReports', hz })
    const instruments = instrumentsOn() && live && liveSection ? { live, section: liveSection } : null
    if (instruments?.live.active && a.value.action === 'locate') return locateWithInstruments(s, instruments, a.value)
    if (instruments) {
      const refused = await startInstrumentHost(s, instruments, a.value)
      if (refused) return refused
    }
    const startClock = a.value.action === 'play' ? instruments?.live.startClock : null
    const r = await s.engine.transport(startClock == null ? a.value : { ...a.value, atSample: startClock })
    if (instruments && !r.ok) await instruments.live.stop()
    if (instruments && r.ok) {
      const refused = await reseedInstrumentHost(s, instruments, a.value)
      if (refused) return refused
    }
    return r.ok ? { ok: true, result: r.result } : { ok: false, error: r.error }
  })

  handle('audio:transportReports', wrap(async (s, raw) => {
    if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0 || raw > 60) return { ok: false, error: 'Bad report rate.' }
    hz = Math.round(raw)
    if (!(await s.service.ensureStarted())) return { ok: false, error: 'The audio engine is not available.' }
    const r = await s.service.request({ type: 'setTransportReports', hz })
    return r.ok ? { ok: true } : { ok: false, error: r.error }
  }))
}
