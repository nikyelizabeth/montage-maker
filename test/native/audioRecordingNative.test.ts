// REAL native service, multitrack input recording (DAW-C2b), headless: the manual null clock carries a deterministic input signal
// (`setNullInput`, test hook), the recorder copies it into per-track rings, a writer thread drains them into the bounded MEMORY
// sink (the crash-safe file capture is DAW-C5), and `recSinkRead` returns an FNV-1a hash of the float bits, which must equal the hash
// of the expected signal computed here (bit exact). Run with `npm run test:native` after `npm run build:native`.
import assert from 'node:assert/strict'
import { PROTOCOL_VERSION } from '../../src/shared/audioProtocol'
import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { RecordingSession } from '../../src/main/audioRecording'
import { RecordingStore } from '../../src/main/recordingStore'
import { decodeTunerBlock } from '../../src/main/audioTuner'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'
import { nullInputSample, validateRecStatus, type AudioEvent } from '../../src/shared/audioProtocol'
import { APP_DOMAIN } from '../../src/main/keyring'
import { setDataDir, setSealer } from '../../src/main/platform'
import { __resetForTests, __settled, getDataKey, initSecurity, lock as lockProfile, setPrimary, setEncrypted, unlock } from '../../src/main/security'

const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = opts ? false : 'native binary not built (npm run build:native)'
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const make = (hooks: boolean) => new AudioService({ ...opts!, args: [...(opts!.args ?? []), ...(hooks ? ['--test-hooks'] : [])], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })

test('actual profile lock during delayed real native start reply drains encrypted backlog before service shutdown', { skip, timeout: 30000 }, async () => {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'mm-native-pending-lock-')), temp=path.join(root,'temp')
  fs.mkdirSync(temp)
  const svc=new AudioService({...opts!,args:[...(opts!.args??[]),'--test-hooks','--stream-test-recording'],startTimeoutMs:15000,envExtra:{TEMP:temp,TMP:temp},maxRestarts:0})
  const request=svc.request.bind(svc)
  let session:RecordingSession|undefined,stopping:Promise<unknown>|undefined,borrowed:Buffer|null=null
  let entered!:()=>void,release!:()=>void
  const accepted=new Promise<void>(resolve=>{entered=resolve}),released=new Promise<void>(resolve=>{release=resolve})
  setDataDir(root);setSealer({available:()=>true,seal:text=>Buffer.from('sealed:'+text),unseal:bytes=>bytes.toString().slice(7)});__resetForTests()
  initSecurity({onChange:()=>{},onWipe:async()=>{},encryptAll:async()=>{},decryptAll:async()=>{},beforeLock:handed=>{const key=handed as Buffer|null;assert.equal(getDataKey(),null);borrowed=key;stopping=session!.safeStop('lock',{domain:APP_DOMAIN,key:key!}).finally(()=>svc.stop())}})
  try {
    assert.equal((await setPrimary('','password','native pending recording password')).ok,true)
    assert.equal((await setEncrypted('native pending recording password',true)).ok,true)
    assert.equal(await svc.ensureStarted(),true)
    await req(svc,{type:'openNullDevice',sampleRate:48000,bufferFrames:256,manual:true});await req(svc,{type:'setNullInput',channels:2})
    const store=new RecordingStore(path.join(root,'takes'),()=>({protected:true,domain:APP_DOMAIN,key:getDataKey}))
    session=new RecordingSession(svc,{available:()=>true,capture:{store,sampleRate:()=>48000,mediaDir:path.join(root,'media')}})
    await session.configure([[0,1]]);await session.setTrack(0,{armed:true})
    svc.request=async message=>{
      const reply=await request(message)
      if(message.type==='recStart'&&reply.ok){assert.ok((await request({type:'advanceNull',frames:32000})).ok);await sleep(50);entered();await released}
      return reply
    }
    const starting=session.start({play:false});await accepted
    lockProfile();assert.ok(borrowed&&(borrowed as Buffer).every(byte=>byte===0));assert.equal(svc.status,'ready')
    release();assert.equal((await starting).ok,false);await stopping
    assert.equal(svc.status,'stopped');assert.equal(session.lastTake?.error,undefined)
    assert.equal((await unlock('primary','native pending recording password')).ok,true)
    const audio=await store.readTrack(session.lastTake!.id,0)
    assert.equal(audio?.samples.length,64000)
    for(let frame=0;frame<32000;frame++)for(let channel=0;channel<2;channel++)assert.equal(audio!.samples[frame*2+channel],nullInputSample(frame,channel))
    const marker=Buffer.alloc(64);for(let n=0;n<8;n++)for(let channel=0;channel<2;channel++)marker.writeFloatLE(nullInputSample(1000+n,channel),(n*2+channel)*4)
    const scan=(dir:string):void=>{for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const file=path.join(dir,entry.name);assert.equal(entry.isSymbolicLink(),false);if(entry.isDirectory())scan(file);else assert.equal(fs.readFileSync(file).includes(marker),false)}}
    scan(root)
  } finally {
    release();svc.request=request;await session?.safeStop('quit').catch(()=>{});await svc.stop();await __settled();__resetForTests();setSealer(null)
    const resolved=path.resolve(root);assert.equal(path.dirname(resolved).toLowerCase(),path.resolve(os.tmpdir()).toLowerCase());assert.ok(path.basename(resolved).startsWith('mm-native-pending-lock-'));fs.rmSync(resolved,{recursive:true,force:true})
  }
})

test('streaming test recording consumes pulled samples like production and keeps cumulative offsets', { skip }, async () => {
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks', '--stream-test-recording'], startTimeoutMs: 15000 })
  try {
    assert.equal(await svc.ensureStarted(), true)
    await req(svc, { type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual: true })
    await req(svc, { type: 'setNullInput', channels: 4 })
    await req(svc, { type: 'recConfigure', tracks: [[0], [1], [2], [3]] })
    for (let track = 0; track < 4; track++) await req(svc, { type: 'recTrack', track, armed: true })
    await req(svc, { type: 'recStart' })
    await req(svc, { type: 'advanceNull', frames: 4096 })
    await req(svc, { type: 'recStop' })
    for (let track = 0; track < 4; track++) {
      const chunk = await req(svc, { type: 'recPull', track, frames: 4096 })
      assert.equal(chunk['frames'], 4096)
      assert.equal(chunk['offset'], 0)
      assert.equal((await req(svc, { type: 'recPull', track, frames: 4096 }))['offset'], 4096)
      assert.equal((await req(svc, { type: 'recSinkRead', track }))['frames'], 0, 'pulled data must leave the bounded queue')
    }
  } finally { await svc.stop() }
})

async function req(svc: AudioService, r: Parameters<AudioService['request']>[0]) {
  const reply = await svc.request(r)
  assert.ok(reply.ok, reply.ok ? '' : `${r.type}: ${reply.error}`)
  return reply.ok ? reply.result : {}
}
const refused = async (svc: AudioService, r: Parameters<AudioService['request']>[0]) => {
  const reply = await svc.request(r)
  assert.equal(reply.ok, false, `${r.type} should be refused`)
  return reply.ok ? '' : reply.error
}

/** FNV-1a over the float bits, interleaved, exactly like recSinkRead in Main.cpp. */
function expectedHash(frames: number, inputs: number[], gain = 1, first = 0): string {
  const mask = (1n << 64n) - 1n
  const f = new Float32Array(1)
  const u = new Uint32Array(f.buffer)
  let h = 1469598103934665603n
  for (let n = first; n < first + frames; n++)
    for (const ch of inputs) {
      f[0] = Math.fround(nullInputSample(n, ch) * gain)
      h = ((h ^ BigInt(u[0]!)) * 1099511628211n) & mask
    }
  return h.toString(16).replace(/^0+/, '')
}
const norm = (hex: unknown) => String(hex).replace(/^0+/, '')

async function withNull(bufferFrames: number, fn: (svc: AudioService) => Promise<void>) {
  const svc = make(true)
  try {
    assert.equal(await svc.ensureStarted(), true)
    assert.equal(svc.protocolVersion, PROTOCOL_VERSION)
    await req(svc, { type: 'openNullDevice', sampleRate: 48000, bufferFrames, manual: true })
    await req(svc, { type: 'setNullInput', channels: 3 })
    await fn(svc)
  } finally {
    await svc.stop()
  }
}

for (const block of [256, 512]) {
  test(`recording: three input channels, block ${block}: bit-exact capture, shared input, gain, stop`, { skip, timeout: 60000 }, () =>
    withNull(block, async (svc) => {
      const st = await req(svc, { type: 'recConfigure', tracks: [[0, 1], [2], [0]] })
      assert.equal(st['deviceInputs'], 3)
      await req(svc, { type: 'recTrack', track: 0, armed: true })
      await req(svc, { type: 'recTrack', track: 1, armed: true, gain: 0.5 })
      await req(svc, { type: 'recTrack', track: 2, armed: true })
      const started = await req(svc, { type: 'recStart' })
      assert.equal(started['armed'], 3)
      const frames = 100_000
      await req(svc, { type: 'advanceNull', frames })
      const stopped = await req(svc, { type: 'recStop' })
      assert.ok(validateRecStatus(stopped).ok)
      const tr = stopped['tracks'] as { recordedFrames: number; lostFrames: number; clipped: boolean }[]
      for (const t of tr) {
        assert.equal(t.recordedFrames, frames)
        assert.equal(t.lostFrames, 0)
        assert.equal(t.clipped, false)
      }
      const s0 = await req(svc, { type: 'recSinkRead', track: 0 })
      assert.equal(s0['frames'], frames)
      assert.equal(norm(s0['floatHash']), expectedHash(frames, [0, 1]))
      const s1 = await req(svc, { type: 'recSinkRead', track: 1 })
      assert.equal(norm(s1['floatHash']), expectedHash(frames, [2], 0.5), 'input gain applied exactly')
      const s2 = await req(svc, { type: 'recSinkRead', track: 2 })
      assert.equal(norm(s2['floatHash']), expectedHash(frames, [0]), 'two tracks may share one input')
      assert.equal(s2['frames'], frames)
      assert.equal((await req(svc, { type: 'recStatus' }))['sinkDroppedFrames'], 0)
    }))
}

// DAW-D18b cp3: the paced (real-time, manual=false) null clock carries the same test inputs, so a capture runs against wall time.
test('recording on the paced null clock: test inputs at wall time, no loss, equal tracks, shared input identical', { skip, timeout: 60000 }, async () => {
  const svc = make(true)
  try {
    assert.equal(await svc.ensureStarted(), true)
    await req(svc, { type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual: false })
    await req(svc, { type: 'setNullInput', channels: 2 })
    assert.equal((await req(svc, { type: 'recConfigure', tracks: [[0], [1], [0]] }))['deviceInputs'], 2)
    for (const track of [0, 1, 2]) await req(svc, { type: 'recTrack', track, armed: true })
    const t0 = Date.now()
    assert.equal((await req(svc, { type: 'recStart' }))['armed'], 3)
    await sleep(1500)
    const stopped = await req(svc, { type: 'recStop' })
    const wall = (Date.now() - t0) / 1000
    const tr = stopped['tracks'] as { recordedFrames: number; lostFrames: number }[]
    const frames = tr[0]!.recordedFrames
    console.log(`paced null capture: ${frames} frames (${(frames / 48000).toFixed(3)} s) in ${wall.toFixed(3)} s wall`)
    assert.ok(tr.every((t) => t.recordedFrames === frames && t.lostFrames === 0), JSON.stringify(tr))
    assert.ok(Math.abs(frames / 48000 - wall) / wall < 0.15, `captured ${frames / 48000} s in ${wall} s`)
    const h = await Promise.all([0, 1, 2].map(async (track) => norm((await req(svc, { type: 'recSinkRead', track }))['floatHash'])))
    assert.equal(h[0], h[2], 'two tracks on input 0 hold the same samples')
    assert.notEqual(h[0], h[1], 'input 1 carries its own pattern')
    assert.equal((await req(svc, { type: 'recStatus' }))['sinkDroppedFrames'], 0)
    // a fallback-free paced clock with inputs off (channels 0) still advances, as before
    await req(svc, { type: 'setNullInput', channels: 0 })
  } finally {
    await svc.stop()
  }
})

test('recording: arm and disarm decide which tracks record; a disarmed track stays empty; stop ends the take', { skip, timeout: 60000 }, () =>
  withNull(256, async (svc) => {
    await req(svc, { type: 'recConfigure', tracks: [[0], [1]] })
    await req(svc, { type: 'recTrack', track: 0, armed: true })
    await req(svc, { type: 'recTrack', track: 1, armed: true })
    await req(svc, { type: 'recTrack', track: 1, armed: false })
    assert.equal((await req(svc, { type: 'recStart' }))['armed'], 1)
    await req(svc, { type: 'advanceNull', frames: 4096 })
    // Arming during a take does not start that track: it joins with the next take.
    await req(svc, { type: 'recTrack', track: 1, armed: true })
    await req(svc, { type: 'advanceNull', frames: 4096 })
    await req(svc, { type: 'recStop' })
    const a = await req(svc, { type: 'recSinkRead', track: 0 })
    const b = await req(svc, { type: 'recSinkRead', track: 1 })
    assert.equal(a['frames'], 8192)
    assert.equal(norm(a['floatHash']), expectedHash(8192, [0]))
    assert.equal(b['frames'], 0)
    // After stop nothing more is captured, and a second take starts clean.
    await req(svc, { type: 'advanceNull', frames: 1000 })
    assert.equal((await req(svc, { type: 'recSinkRead', track: 0 }))['frames'], 8192)
    assert.equal((await req(svc, { type: 'recStart' }))['armed'], 2)
    await req(svc, { type: 'advanceNull', frames: 512 })
    await req(svc, { type: 'recStop' })
    assert.equal((await req(svc, { type: 'recSinkRead', track: 1 }))['frames'], 512)
    assert.equal((await req(svc, { type: 'recSinkRead', track: 0 }))['frames'], 512)
  }))

// ---- MU-7b cp3: tuner tap ----

test('tuner tap: newest input frames of channel 0 only while on, bit exact', { skip, timeout: 60000 }, () =>
  withNull(256, async (svc) => {
    const decode = (r: Record<string, unknown>) => decodeTunerBlock(r['data'], r['frames'] as number)
    assert.equal((await req(svc, { type: 'tunerRead', frames: 512 }))['frames'], 0, 'off: nothing is read')
    await req(svc, { type: 'advanceNull', frames: 1024 }) // frames before the tap is switched on are never returned
    await req(svc, { type: 'tunerTap', on: true })
    await req(svc, { type: 'advanceNull', frames: 3072 })
    const r = await req(svc, { type: 'tunerRead', frames: 2000 })
    assert.equal(r['on'], true)
    assert.equal(r['sampleRate'], 48000)
    assert.equal(r['frames'], 2000)
    const block = decode(r)
    for (let i = 0; i < 2000; i++) assert.equal(block[i], Math.fround(nullInputSample(1024 + 3072 - 2000 + i, 0)), `frame ${i}`)
    const small = await req(svc, { type: 'tunerRead', frames: 4096 })
    assert.equal(small['frames'], 3072, 'only frames since the tap was switched on')
    // Wrapping the ring (8192) keeps the newest frames exact.
    await req(svc, { type: 'advanceNull', frames: 20480 })
    const wrapped = decode(await req(svc, { type: 'tunerRead', frames: 4096 }))
    assert.equal(wrapped.length, 4096)
    for (let i = 0; i < 4096; i++) assert.equal(wrapped[i], Math.fround(nullInputSample(1024 + 3072 + 20480 - 4096 + i, 0)))
    await req(svc, { type: 'tunerTap', on: false })
    assert.equal((await req(svc, { type: 'tunerRead', frames: 512 }))['frames'], 0, 'off again: nothing is read')
    assert.ok((await refused(svc, { type: 'tunerRead', frames: 5000 })).length > 0)
  }))

// ---- DAW-C11: record window in recStart, take boundaries and timeline positions in recPull / status ----

test('recording window: punch keeps exactly [punchIn, punchOut) and recPull reports the take at its timeline position', { skip, timeout: 60000 }, () =>
  withNull(256, async (svc) => {
    await req(svc, { type: 'recConfigure', tracks: [[0, 1]] })
    await req(svc, { type: 'recTrack', track: 0, armed: true })
    await req(svc, { type: 'recStart', origin: 0, punchIn: 1000, punchOut: 5000 })
    await req(svc, { type: 'advanceNull', frames: 9000 })
    await req(svc, { type: 'recStop' })
    const s = await req(svc, { type: 'recSinkRead', track: 0 })
    assert.equal(s['frames'], 4000)
    assert.equal(norm(s['floatHash']), expectedHash(4000, [0, 1], 1, 1000), 'first kept sample is input sample 1000')
    const pull = await req(svc, { type: 'recPull', track: 0, frames: 4096 })
    const takes = pull['takes'] as { startFrame: number; timelinePos: number; cycle: number }[]
    assert.deepEqual(takes, [{ startFrame: 0, timelinePos: 1000, cycle: 0 }])
    assert.equal(pull['takesLeft'], 0)
    // Each take boundary is reported once.
    assert.deepEqual((await req(svc, { type: 'recPull', track: 0, frames: 4096 }))['takes'], [])
  }))

test('recording window: a loop makes one take per pass; origin defaults to the transport position', { skip, timeout: 60000 }, () =>
  withNull(256, async (svc) => {
    await req(svc, { type: 'recConfigure', tracks: [[0]] })
    await req(svc, { type: 'recTrack', track: 0, armed: true })
    await req(svc, { type: 'recStart', origin: 512, loopStart: 512, loopEnd: 2560 })
    await req(svc, { type: 'advanceNull', frames: 2048 * 3 })
    const mid = await req(svc, { type: 'recStatus' })
    assert.equal(mid['loopCycle'], 3)
    assert.equal(mid['recPosition'], 512)
    assert.equal(mid['recOrigin'], 512)
    await req(svc, { type: 'recStop' })
    const pull = await req(svc, { type: 'recPull', track: 0, frames: 4096 })
    const takes = pull['takes'] as { startFrame: number; timelinePos: number; cycle: number }[]
    assert.deepEqual(takes.map((t) => [t.startFrame, t.timelinePos, t.cycle]), [[0, 512, 0], [2048, 512, 1], [4096, 512, 2]])
    assert.equal((await req(svc, { type: 'recSinkRead', track: 0 }))['frames'], 6144)
    // No window: the recorder starts at the transport position.
    await req(svc, { type: 'recStart' })
    assert.equal((await req(svc, { type: 'recStatus' }))['recOrigin'], 0)
    await req(svc, { type: 'recStop' })
  }))

test('recording window: bad windows are refused by the validator and by the engine; the take stays untouched', { skip, timeout: 60000 }, () =>
  withNull(256, async (svc) => {
    await req(svc, { type: 'recConfigure', tracks: [[0]] })
    await req(svc, { type: 'recTrack', track: 0, armed: true })
    assert.match(await refused(svc, { type: 'recStart', punchIn: 500, punchOut: 500 }), /punch-out must be after punch-in/)
    assert.match(await refused(svc, { type: 'recStart', loopStart: 0, loopEnd: 10 }), /loop is too short/)
    assert.match(await refused(svc, { type: 'recStart', loopStart: 100, loopEnd: 2000, origin: 3000 }), /before the loop end/)
    assert.match(await refused(svc, { type: 'recStart', origin: 1.5 }), /origin/)
    assert.equal((await req(svc, { type: 'recStatus' }))['recording'], false)
  }))

test('recording: eight discrete input channels in one track are captured bit-exact', { skip, timeout: 60000 }, async () => {
  const svc = make(true)
  try {
    assert.equal(await svc.ensureStarted(), true)
    await req(svc, { type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual: true })
    await req(svc, { type: 'setNullInput', channels: 8 })
    const all = [0, 1, 2, 3, 4, 5, 6, 7]
    assert.equal((await req(svc, { type: 'recConfigure', tracks: [all, [7]] }))['deviceInputs'], 8)
    await req(svc, { type: 'recTrack', track: 0, armed: true })
    await req(svc, { type: 'recTrack', track: 1, armed: true })
    await req(svc, { type: 'recStart' })
    await req(svc, { type: 'advanceNull', frames: 20_000 })
    await req(svc, { type: 'recStop' })
    assert.equal(norm((await req(svc, { type: 'recSinkRead', track: 0 }))['floatHash']), expectedHash(20_000, all))
    assert.equal(norm((await req(svc, { type: 'recSinkRead', track: 1 }))['floatHash']), expectedHash(20_000, [7]))
  } finally {
    await svc.stop()
  }
})

test('recording: refusals (reconfigure while recording, stop when idle, nothing armed, input out of range)', { skip, timeout: 60000 }, () =>
  withNull(256, async (svc) => {
    assert.match(await refused(svc, { type: 'recConfigure', tracks: [[3]] }), /input channel not available/)
    await req(svc, { type: 'recConfigure', tracks: [[0]] })
    assert.match(await refused(svc, { type: 'recStart' }), /no track is armed/)
    assert.match(await refused(svc, { type: 'recStop' }), /not recording/)
    assert.match(await refused(svc, { type: 'recTrack', track: 5, armed: true }), /no such recording track/)
    await req(svc, { type: 'recTrack', track: 0, armed: true })
    await req(svc, { type: 'recStart' })
    assert.match(await refused(svc, { type: 'recConfigure', tracks: [[0]] }), /while recording/)
    assert.match(await refused(svc, { type: 'recStart' }), /already recording/)
    assert.match(await refused(svc, { type: 'recSinkRead', track: 0 }), /recording is running/)
    await req(svc, { type: 'recStop' })
  }))

test('recording: record-safe refuses to arm in the service; record-on-signal is reported and only changes between takes', { skip, timeout: 60000 }, () =>
  withNull(256, async (svc) => {
    await req(svc, { type: 'recConfigure', tracks: [[0], [1]] })
    await req(svc, { type: 'recTrack', track: 0, armed: true })
    let st = validateRecStatus(await req(svc, { type: 'recTrack', track: 0, recordSafe: true }))
    assert.ok(st.ok && st.value.tracks[0]!.recordSafe === true && st.value.tracks[0]!.armed === false, 'record-safe disarms')
    assert.match(await refused(svc, { type: 'recTrack', track: 0, armed: true, gain: 0.5 }), /record-safe/)
    st = validateRecStatus(await req(svc, { type: 'recStatus' }))
    assert.ok(st.ok && st.value.tracks[0]!.armed === false && st.value.tracks[0]!.gain === 1, 'a refused request changes nothing')
    assert.match(await refused(svc, { type: 'recTrack', track: 0, recordSafe: true, armed: true }), /record-safe/)
    await req(svc, { type: 'recTrack', track: 0, recordSafe: false, armed: true })

    const signal = { enabled: true, thresholdDb: -24, preRollSamples: 4800 }
    st = validateRecStatus(await req(svc, { type: 'recTrack', track: 1, recordOnSignal: signal, armed: true }))
    assert.ok(st.ok && st.value.tracks[1]!.recordOnSignal === true && st.value.tracks[1]!.waitingForSignal === false, 'on, not yet recording')
    assert.equal(st.ok && st.value.tracks[0]!.recordOnSignal, undefined, 'absent on an ordinary track')
    assert.match(await refused(svc, { type: 'recTrack', track: 1, recordOnSignal: { ...signal, thresholdDb: 3 } }), /threshold/)
    await req(svc, { type: 'recStart' })
    assert.match(await refused(svc, { type: 'recTrack', track: 1, recordOnSignal: { ...signal, enabled: false } }), /while recording/)
    await req(svc, { type: 'recStop' })
    st = validateRecStatus(await req(svc, { type: 'recTrack', track: 1, recordOnSignal: { ...signal, enabled: false } }))
    assert.ok(st.ok && st.value.tracks[1]!.recordOnSignal === undefined, 'off again between takes')
  }))

test('recording: status events carry meters while armed, and the peak is read-and-reset', { skip, timeout: 60000 }, () =>
  withNull(256, async (svc) => {
    const seen: Record<string, unknown>[] = []
    svc.addEventListener((e: AudioEvent) => {
      if (e.name === 'recStatus') seen.push(e.data)
    })
    await req(svc, { type: 'recConfigure', tracks: [[0, 1]] })
    await req(svc, { type: 'recTrack', track: 0, armed: true })
    await req(svc, { type: 'advanceNull', frames: 2048 }) // armed, not recording: meters only
    const loud = () => seen.find((d) => ((d['tracks'] as { peak: number }[])[0]?.peak ?? 0) > 0)
    for (let i = 0; i < 40 && !loud(); i++) await sleep(50)
    assert.ok(seen.length > 0, 'a recStatus event arrives while a track is armed')
    const ev = validateRecStatus(loud())
    assert.ok(ev.ok, 'an event carries the peak of the block that was just processed')
    assert.ok(ev.ok && ev.value.tracks[0]!.peak > 0.4 && ev.value.tracks[0]!.peak <= 0.5, 'peak of the test signal (0.5 at most)')
    assert.equal(ev.ok && ev.value.tracks[0]!.recordedFrames, 0)
    assert.equal(ev.ok && ev.value.recording, false)
    // The peak was consumed by that event: a later event reads (near) zero until new audio arrives.
    const idx = seen.indexOf(loud()!)
    for (let i = 0; i < 40 && seen.length <= idx + 1; i++) await sleep(50)
    assert.equal(((seen[idx + 1]!['tracks'] as { peak: number }[])[0]!.peak), 0)
  }))

/** The test signal as the store holds it: interleaved float32 for `inputs` at gain 1. */
function expectedSamples(frames: number, inputs: number[]): Float32Array {
  const f = new Float32Array(frames * inputs.length)
  for (let n = 0; n < frames; n++) inputs.forEach((ch, c) => { f[n * inputs.length + c] = nullInputSample(n, ch) })
  return f
}

/** The sample data of a WAV file this code wrote: the 'data' chunk (found by tag, so the header size does not matter). */
function dataOf(wav: Buffer): Float32Array {
  const at = wav.indexOf(Buffer.from('data'))
  const size = wav.readUInt32LE(at + 4)
  assert.equal(at + 8 + size, wav.length, 'the data chunk runs to the end of the file')
  return new Float32Array(wav.buffer.slice(wav.byteOffset + at + 8, wav.byteOffset + at + 8 + size))
}

test('recording: DAW-C5 capture through RecordingSession and the crash-safe store is bit-exact (plain and protected)', { skip, timeout: 90000 }, async () => {
  for (const protectedProfile of [false, true]) {
    const work = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-cap-'))
    const key = randomBytes(32)
    const domain = randomBytes(16).toString('hex')
    const store = new RecordingStore(work, () => (protectedProfile ? { protected: true, domain, key: () => key } : { protected: false }))
    try {
      await withNull(256, async (svc) => {
        const s = new RecordingSession(svc, { available: () => true, capture: { store, sampleRate: () => 48000, mediaDir: path.join(work, 'media') } })
        assert.equal((await s.configure([[0, 1], [2]])).ok, true)
        assert.equal((await s.setTrack(0, { armed: true })).ok, true)
        assert.equal((await s.setTrack(1, { armed: true })).ok, true)
        assert.equal((await s.start()).ok, true)
        await req(svc, { type: 'advanceNull', frames: 100_000 })
        const stopped = await s.stop()
        assert.equal(stopped.ok, true)
        if (protectedProfile) {
          assert.match(stopped.take?.notice ?? '', /protected profile/, 'a protected take makes no plaintext clip files')
          assert.deepEqual(stopped.take?.tracks, [])
          assert.equal(fs.existsSync(path.join(work, 'media')), false)
        } else {
          assert.equal(stopped.take?.tracks.length, 2)
          const f0 = stopped.take!.tracks[0]!.takes
          assert.equal(f0.length, 1)
          assert.equal(f0[0]!.frames, 100_000)
          assert.equal(f0[0]!.channels, 2)
          // The WAV holds the exact float samples after its 44-byte header.
          const wav = fs.readFileSync(f0[0]!.file)
          assert.deepEqual(dataOf(wav), expectedSamples(100_000, [0, 1]))
        }
        const t = s.lastTake!
        assert.equal(t.error, undefined)
        assert.equal(t.finished, true)
        assert.deepEqual(t.frames, [100_000, 100_000])
        for (const [track, inputs] of [[0, [0, 1]], [1, [2]]] as const) {
          const r = await store.readTrack(t.id, track)
          assert.ok(r)
          assert.equal(r.channels, inputs.length)
          assert.deepEqual(r.samples, expectedSamples(100_000, [...inputs]))
        }
        const fallback=await store.scan()
        assert.equal(fallback.length,1,'normal session stop retains a discoverable raw fallback until explicit recovery resolution')
        assert.equal(fallback[0].journal?.state,'stopped');assert.equal(fallback[0].journal?.needsPlacement,true)
        assert.equal(fallback[0].tracks[0].frames,100_000)
        if (protectedProfile) {
          const marker = Buffer.alloc(8)
          marker.writeFloatLE(nullInputSample(1000, 0), 0)
          marker.writeFloatLE(nullInputSample(1000, 1), 4)
          for (const f of fs.readdirSync(path.join(work, t.id))) assert.equal(fs.readFileSync(path.join(work, t.id, f)).includes(marker), false, `plaintext in ${f}`)
        }
      })
    } finally {
      fs.rmSync(work, { recursive: true, force: true })
    }
  }
})

test('recording: DAW-C11 end to end through RecordingSession: loop passes become takes at their timeline position, punch trims, transport runs and stops', { skip, timeout: 90000 }, async () => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-cap-'))
  const store = new RecordingStore(work, () => ({ protected: false }))
  try {
    await withNull(256, async (svc) => {
      const s = new RecordingSession(svc, { available: () => true, capture: { store, sampleRate: () => 48000, mediaDir: path.join(work, 'media') } })
      await s.configure([[0, 1], [2]])
      await s.setTrack(0, { armed: true })
      await s.setTrack(1, { armed: true })
      // Loop 512..2560 for three passes, starting at the loop start.
      assert.equal((await s.start({ window: { loopStart: 512, loopEnd: 2560 }, playFrom: 512 })).ok, true)
      await req(svc, { type: 'advanceNull', frames: 2048 * 3 })
      assert.equal((await req(svc, { type: 'getTransportState' }))['playing'], true, 'the session started the transport')
      const stopped = await s.stop()
      assert.equal(stopped.ok, true)
      await req(svc, { type: 'advanceNull', frames: 256 }) // the manual clock applies the stop at its next block
      assert.equal((await req(svc, { type: 'getTransportState' }))['playing'], false, 'stopping the take stops the transport it started')
      const tr = stopped.take!.tracks
      assert.deepEqual(tr.map((x) => x.track), [0, 1])
      for (const t of tr) {
        assert.equal(t.takes.length, 3, 'one take per loop pass')
        assert.deepEqual(t.takes.map((x) => x.cycle), [0, 1, 2])
        assert.ok(t.takes.every((x) => x.timelinePos === 512 && x.frames === 2048), 'each pass starts at the loop start and is a whole loop long')
      }
      // Take 2 of track 0 holds input samples 2048..4095 (the null signal runs on across passes).
      const wav = fs.readFileSync(tr[0]!.takes[1]!.file)
      assert.deepEqual(dataOf(wav), expectedSamples(2048, [0, 1]).map((_, i) => nullInputSample(2048 + Math.floor(i / 2), i % 2)))
      // Punch: only [3000, 5000) is kept, no loop, recording starts from the playhead 0.
      await req(svc, { type: 'transport', action: 'loop', start: 0, end: 1_000_000, enabled: false })
      await req(svc, { type: 'transport', action: 'locate', position: 0 })
      assert.equal((await s.start({ window: { punchIn: 3000, punchOut: 5000 }, playFrom: 0 })).ok, true)
      await req(svc, { type: 'advanceNull', frames: 8000 })
      const p = await s.stop()
      const only = p.take!.tracks[0]!.takes
      assert.equal(only.length, 1)
      assert.equal(only[0]!.timelinePos, 3000)
      assert.equal(only[0]!.frames, 2000)
      // Bad windows are refused before anything starts.
      assert.match((await s.start({ window: { punchIn: 10, punchOut: 10 } }) as { error: string }).error, /Punch-out/)
      assert.match((await s.start({ window: { punchIn: -5 } }) as { error: string }).error, /out of range/)
      assert.match((await s.start({ window: {}, playFrom: -4000 }) as { error: string }).error, /punch-in/)
      // MU-7b count-in: the transport starts 4000 samples before timeline 0; the take starts exactly at the punch-in (0) and the
      // count-in audio is not recorded.
      await req(svc, { type: 'transport', action: 'locate', position: 0 })
      const cs = await s.start({ window: { punchIn: 0 }, playFrom: -4000 })
      assert.equal(cs.ok, true, JSON.stringify(cs))
      await req(svc, { type: 'advanceNull', frames: 4000 + 6000 })
      const ci = await s.stop()
      assert.equal(ci.ok, true)
      const cit = ci.take!.tracks[0]!.takes
      assert.equal(cit.length, 1)
      assert.equal(cit[0]!.timelinePos, 0, 'the take starts exactly at the punch-in, after the count-in')
      assert.ok(cit[0]!.frames >= 5500 && cit[0]!.frames <= 6000, `count-in not recorded (frames ${cit[0]!.frames})`)
      assert.match((await s.start({ window: { loopStart: 5 } }) as { error: string }).error, /loop needs/i)
    })
  } finally {
    fs.rmSync(work, { recursive: true, force: true })
  }
})

test('recording: the service dying mid-take keeps every flushed block and offers the take for recovery', { skip, timeout: 90000 }, async () => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-cap-'))
  const store = new RecordingStore(work, () => ({ protected: false }))
  try {
    await withNull(256, async (svc) => {
      const s = new RecordingSession(svc, { available: () => true, capture: { store, sampleRate: () => 48000, mediaDir: path.join(work, 'media') } })
      await s.configure([[0, 1]])
      await s.setTrack(0, { armed: true })
      assert.equal((await s.start()).ok, true)
      await req(svc, { type: 'advanceNull', frames: 20_000 })
      for (let i = 0; i < 100 && (await store.scan())[0]?.tracks[0]?.frames !== 20_000; i++) await sleep(50)
      await svc.stop() // the engine goes away without a recStop
      for (let i = 0; i < 100 && s.lastTake?.error === undefined; i++) await sleep(50)
      assert.ok(s.lastTake?.error, 'the capture reports why it ended')
      assert.equal(s.lastTake?.finished, false)
      const found = await store.scan()
      assert.equal(found.length, 1)
      assert.equal(found[0]!.tracks[0]!.frames, 20_000)
      const r = await store.readTrack(found[0]!.id, 0)
      assert.deepEqual(r!.samples, expectedSamples(20_000, [0, 1]))
    })
  } finally {
    fs.rmSync(work, { recursive: true, force: true })
  }
})

test('recording: a normal (non-test-hooks) service refuses the test hooks (recording itself is allowed since DAW-C5)', { skip, timeout: 30000 }, async () => {
  const svc = make(false)
  try {
    assert.equal(await svc.ensureStarted(), true)
    await req(svc, { type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256 })
    await req(svc, { type: 'recConfigure', tracks: [] })
    assert.match(await refused(svc, { type: 'recStart' }), /no recording tracks/)
    assert.match(await refused(svc, { type: 'setNullInput', channels: 2 }), /test hooks/)
    assert.match(await refused(svc, { type: 'recSinkRead', track: 0 }), /test hooks/)
  } finally {
    await svc.stop()
  }
})
