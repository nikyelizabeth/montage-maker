import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { RecordingSession } from '../src/main/audioRecording'
import { RecordingStore } from '../src/main/recordingStore'
import type { AudioService } from '../src/main/audioService'
import type { AudioReply, AudioEvent } from '../src/shared/audioProtocol'
import { APP_DOMAIN } from '../src/main/keyring'
import { setDataDir, setSealer } from '../src/main/platform'
import { __resetForTests, __settled, initSecurity, getDataKey, lock, setPrimary, setEncrypted, unlock } from '../src/main/security'

const deferred = () => { let resolve!: () => void; const promise = new Promise<void>(r => { resolve = r }); return { promise, resolve } }
const domain = 'ce'.repeat(16)
class Port {
  sent: Parameters<AudioService['request']>[0][] = []; recording = false; remaining = 0; offset = 0
  listeners: ((e: AudioEvent) => void)[] = []; ready: (() => void)[] = []
  pause: ((req: Parameters<AudioService['request']>[0]) => Promise<void>) | null = null
  rejectStart = false
  status() { return { recording: this.recording, deviceInputs: 1, samplePosition: 0, startPosition: 0, sinkDroppedFrames: 0, tracks: [{ armed: true, gain: 1, monitor: 'off', peak: 0, clipped: false, clippedSamples: 0, recordedFrames: this.offset + this.remaining, lostFrames: 0 }] } }
  addReadyListener(fn: () => void) { this.ready.push(fn); return () => {} }
  addEventListener(fn: (e: AudioEvent) => void) { this.listeners.push(fn) }
  async request(req: Parameters<AudioService['request']>[0]): Promise<AudioReply> {
    this.sent.push(req)
    let result: Record<string, unknown> = this.status()
    if (req.type === 'recStart') { this.recording = true; this.remaining = 20000; this.offset = 0 }
    if (req.type === 'recStop') this.recording = false
    if (req.type === 'recPull') {
      const n = Math.min(this.remaining, req.frames), samples = new Float32Array(n).fill(0.25)
      result = { offset: this.offset, frames: n, channels: 1, data: Buffer.from(samples.buffer).toString('base64'), remaining: this.remaining - n, dropped: 0 }
      this.offset += n; this.remaining -= n
    }
    if (req.type !== 'recPull') result = this.status()
    await this.pause?.(req)
    if(req.type === 'recStart' && this.rejectStart) return { type: 'reply', id: 1, ok: false, error: 'timeout' }
    return { type: 'reply', id: 1, ok: true, result }
  }
  get service() { return this as unknown as AudioService }
}
async function fixture(run: (f: { root: string; port: Port; store: RecordingStore; session: RecordingSession; revoke: () => void; key: Buffer }) => Promise<void>) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'mm-start-stop-')), key = Buffer.alloc(32, 7)
  let available = true
  const store = new RecordingStore(root, () => ({ protected: true, domain, key: () => available ? key : null }))
  const port = new Port(), session = new RecordingSession(port.service, { available: () => true, capture: { store, sampleRate: () => 48000, mediaDir: path.join(root, 'media') } })
  await session.configure([[0]]); await session.setTrack(0, { armed: true })
  try { await run({ root, port, store, session, revoke: () => { available = false }, key }) }
  finally {
    port.pause = null
    await session.safeStop('quit').catch(() => {})
    key.fill(0)
    const resolved = path.resolve(root)
    assert.equal(path.dirname(resolved).toLowerCase(), path.resolve(os.tmpdir()).toLowerCase()); assert.ok(path.basename(resolved).startsWith('mm-start-stop-'))
    await rm(resolved, { recursive: true, force: true })
  }
}

test('lock during encrypted store creation cancels before any native start and retains the empty journal', async () => fixture(async f => {
  const entered = deferred(), release = deferred(), begin = f.store.begin.bind(f.store)
  f.store.begin = async options => { const writer = await begin(options); entered.resolve(); await release.promise; return writer }
  const start = f.session.start(); await entered.promise
  const stopping = f.session.safeStop('lock'); f.revoke(); release.resolve()
  const result = await start; await stopping
  assert.equal(result.ok, false)
  assert.equal(f.port.sent.some(r => r.type === 'recStart'), false)
  assert.equal(f.port.recording, false); assert.equal(f.session.hasOpenTake, false)
  assert.equal((await readdir(f.root)).length, 1, 'cancelled empty journal is retained without deletion')
}))

test('actual security lock during native start reply seals all captured backlog with synchronously pinned writer key', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'mm-start-security-'))
  setDataDir(root); setSealer({ available: () => true, seal: text => Buffer.from('sealed:' + text), unseal: bytes => bytes.toString().slice(7) }); __resetForTests()
  let session: RecordingSession | undefined, stopped: Promise<unknown> | undefined, borrowed: Buffer | null = null
  const port = new Port(), entered = deferred(), release = deferred()
  initSecurity({ onChange: () => {}, onWipe: async () => {}, encryptAll: async () => {}, decryptAll: async () => {}, beforeLock: handed => { const key = handed as Buffer | null; assert.equal(getDataKey(), null); borrowed = key; stopped = session!.safeStop('lock', { domain: APP_DOMAIN, key: key! }) } })
  try {
    assert.equal((await setPrimary('', 'password', 'pending recording password')).ok, true)
    assert.equal((await setEncrypted('pending recording password', true)).ok, true)
    const store = new RecordingStore(path.join(root, 'takes'), () => ({ protected: true, domain: APP_DOMAIN, key: getDataKey }))
    session = new RecordingSession(port.service, { available: () => true, capture: { store, sampleRate: () => 48000, mediaDir: path.join(root, 'media') } })
    await session.configure([[0]]); await session.setTrack(0, { armed: true })
    port.pause = async req => { if(req.type === 'recStart') { entered.resolve(); await release.promise } }
    const start = session.start(); await entered.promise
    lock(); assert.ok(borrowed && (borrowed as Buffer).every(byte => byte === 0)); release.resolve()
    const result = await start; await stopped
    assert.equal(result.ok, false, 'revoked start must not return clean success')
    assert.equal(port.recording, false); assert.equal(session.hasOpenTake, false)
    assert.equal(session.lastTake?.error, undefined)
    assert.equal((await unlock('primary', 'pending recording password')).ok, true)
    const take = session.lastTake!, audio = await store.readTrack(take.id, 0)
    assert.equal(audio?.samples.length, 20000); assert.ok(audio!.samples.every(s => s === 0.25))
    const marker = Buffer.from(new Float32Array(16).fill(0.25).buffer)
    for(const name of await readdir(path.join(root,'takes',take.id))) assert.equal((await readFile(path.join(root,'takes',take.id,name))).includes(marker),false)
  } finally {
    release.resolve(); port.pause = null; await session?.safeStop('quit').catch(() => {}); await __settled(); __resetForTests(); setSealer(null)
    const resolved = path.resolve(root); assert.equal(path.dirname(resolved).toLowerCase(), path.resolve(os.tmpdir()).toLowerCase()); assert.ok(path.basename(resolved).startsWith('mm-start-security-'))
    await rm(resolved, { recursive: true, force: true })
  }
})

test('cancellation at every transport stage sends no native start or later play and retains the empty take', async () => {
  for (const action of ['locate', 'loop', 'play']) await fixture(async f => {
    const entered = deferred(), release = deferred()
    f.port.pause = async req => { if(req.type === 'transport' && req.action === action) { entered.resolve(); await release.promise } }
    const starting = f.session.start({ playFrom: 0, window: { loopStart: 0, loopEnd: 48000 } })
    await entered.promise
    const stopped = f.session.safeStop('quit'); f.revoke(); release.resolve()
    assert.equal((await starting).ok,false); await stopped
    assert.equal(f.port.sent.some(r=>r.type==='recStart'),false)
    assert.equal(f.port.sent.some(r=>r.type==='transport' && r.action==='play'),action==='play')
    if(action==='play') assert.ok(f.port.sent.some(r=>r.type==='transport' && r.action==='stop'))
    assert.equal(f.session.hasOpenTake,false); assert.equal((await readdir(f.root)).length,1)
  })
})

test('pending start freezes options and rejects duplicate start, reconfiguration and input edits', async () => fixture(async f => {
  const entered=deferred(),release=deferred(),begin=f.store.begin.bind(f.store)
  f.store.begin=async options=> { const writer=await begin(options); entered.resolve(); await release.promise; return writer }
  const options={play:false,window:{punchIn:0,punchOut:10000}}
  const starting=f.session.start(options); await entered.promise
  options.window.punchOut=20000
  assert.equal(f.session.hasOpenTake,true)
  assert.equal((await f.session.start()).ok,false)
  assert.equal((await f.session.configure([[0,1]])).ok,false)
  assert.equal((await f.session.setTrack(0,{armed:false})).ok,false)
  release.resolve(); assert.equal((await starting).ok,true)
  const sent=f.port.sent.find(r=>r.type==='recStart') as {punchOut?:number}
  assert.equal(sent.punchOut,10000)
  await f.session.safeStop('quit')
  assert.equal(f.session.lastTake?.frames[0],20000)
}))

test('ambiguous failed native start reply retains and drains captured encrypted data without claiming success', async () => fixture(async f => {
  f.port.rejectStart=true
  const result=await f.session.start({play:false})
  assert.equal(result.ok,false); assert.equal(f.port.recording,false); assert.equal(f.session.hasOpenTake,false)
  const take=f.session.lastTake!
  assert.equal(take.recoverable,true); assert.match(take.error??'',/did not confirm/)
  assert.equal((await f.store.readTrack(take.id,0))?.samples.length,20000)
  assert.equal((await readdir(f.root)).length,1)
}))

test('input configuration or arm admitted before start must settle before recording can snapshot routes', async () => {
  for(const type of ['recConfigure','recTrack']) await fixture(async f=>{
    const entered=deferred(),release=deferred()
    f.port.pause=async req=>{if(req.type===type){entered.resolve();await release.promise}}
    const change=type==='recConfigure'?f.session.configure([[0]]):f.session.setTrack(0,{armed:true})
    await entered.promise
    assert.equal((await f.session.start()).ok,false)
    assert.equal(f.port.sent.some(req=>req.type==='recStart'),false)
    release.resolve();await change;f.port.pause=null
    assert.equal((await f.session.start({play:false})).ok,true)
    await f.session.safeStop('quit')
  })
})

test('automatic input restoration excludes a new start until its native setup replies settle', async () => fixture(async f=>{
  const entered=deferred(),release=deferred()
  f.port.pause=async req=>{if(req.type==='recConfigure'){entered.resolve();await release.promise}}
  const restored=f.session.resync();await entered.promise
  assert.equal((await f.session.start()).ok,false)
  assert.equal(f.port.sent.some(req=>req.type==='recStart'),false)
  release.resolve();await restored;f.port.pause=null
  assert.equal((await f.session.start({play:false})).ok,true)
  await f.session.safeStop('quit')
}))

test('engine restart during delayed native start refuses stale response and never pulls or stops replacement capture', async () => fixture(async f => {
  const entered=deferred(),release=deferred()
  f.port.pause=async req=> { if(req.type==='recStart') { entered.resolve(); await release.promise } }
  const starting=f.session.start({play:false}); await entered.promise
  const count=f.port.sent.length
  f.port.recording=false; f.port.remaining=0; f.port.ready.forEach(fn=>fn())
  release.resolve()
  assert.equal((await starting).ok,false)
  await new Promise(resolve=>setTimeout(resolve,10))
  assert.equal(f.port.sent.slice(count).some(r=>['recStart','recPull','recStop'].includes(r.type)),false)
  assert.equal(f.session.hasOpenTake,false); assert.equal(f.session.state.interrupted,true)
  assert.match(f.session.lastTake?.error??'',/engine restarted/)
  assert.equal((await readdir(f.root)).length,1)
}))
