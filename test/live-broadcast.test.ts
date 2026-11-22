import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtempSync, readdirSync, readFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  buildSinkArgs, cleanBroadcastProfile, defaultBroadcastProfile, ingestForAttempt, nextBackoffMs, safeSinkText,
  validateBroadcastProfile, validateIngestUrl, validateStreamKey, type BroadcastProfile
} from '../src/shared/live/broadcastProfile'
import { LiveNetworkSink } from '../src/main/liveNetworkSink'
import { amfDecode, amfEncode, FlvDemuxer, type RtmpSession } from '../src/main/rtmpPublisher'
import { createLiveCredentialStore, LIVE_CREDENTIALS_FILE } from '../src/main/liveCredentials'
import { setSealer } from '../src/main/platform'
import { FFMPEG } from '../src/main/ffmpeg'

const KEY = 'live_123456_SECRETKEYvalue'
const profile = (o: Partial<BroadcastProfile> = {}): BroadcastProfile => ({
  ...defaultBroadcastProfile('p1', 'Test'), serverUrl: 'rtmp://127.0.0.1:1935/live', width: 320, height: 180, fps: 10, videoKbps: 500, ...o
})

test('destination: only user-typed rtmp(s), no credentials, no query', () => {
  assert.equal(validateIngestUrl('rtmps://ingest.example.com/live'), null)
  assert.equal(validateIngestUrl('rtmp://127.0.0.1:1935/app'), null)
  assert.match(validateIngestUrl('')!, /Type the server/)
  assert.match(validateIngestUrl('https://example.com/x')!, /rtmp/)
  assert.match(validateIngestUrl('rtmp://user:pw@host/app')!, /own box/)
  assert.match(validateIngestUrl('rtmp://host/app?key=abc')!, /\?/)
  assert.match(validateIngestUrl('rtmp://host/a pp')!, /spaces/)
  assert.equal(defaultBroadcastProfile('x', 'y').serverUrl, '')
})

test('stream key validation and profile validation', () => {
  assert.equal(validateStreamKey(KEY), null)
  assert.ok(validateStreamKey(''))
  assert.ok(validateStreamKey('has space'))
  assert.equal(validateBroadcastProfile(profile()), null)
  assert.ok(validateBroadcastProfile(profile({ width: 321 })))
  assert.ok(validateBroadcastProfile(profile({ backupUrl: 'http://x' })))
  assert.ok(validateBroadcastProfile(profile({ serverUrl: '' })))
  const smuggled = cleanBroadcastProfile({ ...profile(), streamKey: KEY } as BroadcastProfile)
  assert.equal(JSON.stringify(smuggled).includes(KEY), false)
})

test('sink args: neither the key nor the server address is ever in argv', () => {
  const p = profile({ serverUrl: 'rtmps://h.example/live' })
  const a = buildSinkArgs({ profile: p })
  const joined = a.join(' ')
  assert.equal(joined.includes(KEY), false)
  assert.equal(joined.includes('h.example'), false)
  assert.equal(joined.includes('rtmp'), false)
  assert.equal(a[a.length - 1], 'pipe:1')
  assert.ok(a.includes('pipe:0'))
  // Audio track: AAC from a silent source, mapped after the video; no `-an`.
  assert.equal(a.includes('-an'), false)
  assert.ok(a.some((x) => x.startsWith('anullsrc=')))
  assert.equal(a[a.indexOf('-c:a') + 1], 'aac')
  assert.ok(a.indexOf('-map') >= 0 && a.join(' ').includes('-map 0:v:0 -map 1:a:0'))
})

test('AMF0 round trip and FLV demux', () => {
  const v = amfDecode(amfEncode(['publish', 5, null, KEY, { code: 'x', n: 2, ok: true }]))
  assert.deepEqual(v, ['publish', 5, null, KEY, { code: 'x', n: 2, ok: true }])
  const tag = (type: number, ts: number, body: Buffer): Buffer => {
    const h = Buffer.alloc(11); h[0] = type; h.writeUIntBE(body.length, 1, 3); h.writeUIntBE(ts & 0xffffff, 4, 3); h[7] = ts >>> 24
    const t = Buffer.alloc(4); t.writeUInt32BE(11 + body.length)
    return Buffer.concat([h, body, t])
  }
  const head = Buffer.concat([Buffer.from('FLV'), Buffer.from([1, 1, 0, 0, 0, 9]), Buffer.alloc(4)])
  const got: Array<[number, number, number]> = []
  const d = new FlvDemuxer((t, ts, data) => got.push([t, ts, data.length]))
  const all = Buffer.concat([head, tag(18, 0, Buffer.alloc(5)), tag(9, 40, Buffer.alloc(100)), tag(8, 70000, Buffer.alloc(3))])
  for (let i = 0; i < all.length; i += 7) assert.equal(d.push(all.subarray(i, i + 7)), true)
  assert.deepEqual(got, [[18, 0, 5], [9, 40, 100], [8, 70000, 3]])
  assert.equal(new FlvDemuxer(() => undefined).push(Buffer.alloc(20, 1)), false)
})

test('backoff doubles to a cap; backup ingest after repeated failures', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map((n) => nextBackoffMs(n)), [1000, 2000, 4000, 8000, 16000, 30000, 30000])
  const p = profile({ backupUrl: 'rtmp://backup.example/live' })
  assert.equal(ingestForAttempt(p, 0).backup, false)
  assert.equal(ingestForAttempt(p, 3).backup, true)
  assert.equal(ingestForAttempt(p, 6).backup, false)
  assert.equal(ingestForAttempt(profile(), 5).backup, false)
})

test('safeSinkText hides the key and the address', () => {
  const t = safeSinkText(`Error opening rtmps://live.example.com/app/${KEY}: failed ${KEY}`, [KEY])
  assert.equal(t.includes(KEY), false)
  assert.equal(t.includes('SECRETKEY'), false)
  assert.equal(t.includes('rtmps://'), false)
})

// ---- credentials ----
test('credential store seals the key on disk and refuses without a sealer', async () => {
  const base = mkdtempSync(join(tmpdir(), 'mm-cred-'))
  const dir = join(base, 'not', 'created', 'yet') // a fresh profile has no live folder: the store creates it
  const store = createLiveCredentialStore(() => dir)
  setSealer(null)
  assert.ok(await store.set('p1', KEY))
  assert.equal(await store.has('p1'), false)
  setSealer({ available: () => true, seal: (t) => Buffer.from(Buffer.from(t).toString('hex')), unseal: (b) => Buffer.from(b.toString(), 'hex').toString() })
  assert.equal(await store.set('p1', KEY), null)
  assert.equal(await store.has('p1'), true)
  assert.equal(await store.get('p1'), KEY)
  assert.equal(readFileSync(join(dir, LIVE_CREDENTIALS_FILE)).toString('utf8').includes(KEY), false)
  assert.ok(await store.set('../x', KEY))
  await store.remove('p1')
  assert.equal(await store.get('p1'), null)
  assert.equal(existsSync(join(dir, LIVE_CREDENTIALS_FILE)), false)
  setSealer(null)
})

// ---- sink state machine with a fake encoder ----
interface Fake extends EventEmitter { stdin: PassThrough; stdout: PassThrough; stderr: PassThrough; kill: () => boolean; killed: boolean }
function fakeChild(): { child: Fake; proc: ChildProcess } {
  const c = new EventEmitter() as Fake
  c.stdin = new PassThrough(); c.stdout = new PassThrough(); c.stderr = new PassThrough(); c.killed = false
  c.kill = () => { c.killed = true; c.emit('close', 0); return true }
  return { child: c, proc: c as unknown as ChildProcess }
}

test('no encoder starts without an explicit Go Live', async () => {
  let spawned = 0
  const s = new LiveNetworkSink({ bin: 'x', spawnFn: () => { spawned++; return fakeChild().proc } })
  assert.match((await s.start(profile(), KEY, false)) ?? '', /Go Live/)
  assert.equal(spawned, 0)
  assert.equal(s.status().state, 'idle')
  assert.ok(await s.start(profile({ serverUrl: 'ftp://x' }), KEY, true))
  assert.equal(spawned, 0)
})

function fakeSession(tags: Array<[number, number, number]>): { session: RtmpSession; closeIt: () => void; wasClosed: () => boolean } {
  let res: (r: string) => void = () => undefined
  const closed = new Promise<string>((r) => { res = r })
  let isClosed = false
  return {
    session: { sendTag: (t, ts, d) => { tags.push([t, ts, d.length]); return true }, close: () => { isClosed = true; res('Stopped.') }, closed },
    closeIt: () => res('The connection ended.'),
    wasClosed: () => isClosed
  }
}

test('go live → live → stop; nothing secret in argv; tags forwarded; frames bounded and size-checked', async () => {
  const made: Fake[] = []
  let argv: string[] = []
  const tags: Array<[number, number, number]> = []
  const fs_ = fakeSession(tags)
  let opened: { url: string; key: string } | null = null
  const s = new LiveNetworkSink({
    bin: 'x',
    spawnFn: (_b, a) => { argv = a; const f = fakeChild(); made.push(f.child); return f.proc },
    openFn: async (o) => { opened = { url: o.url, key: o.key }; return fs_.session }
  })
  assert.equal(await s.start(profile(), KEY, true), null)
  assert.equal(argv.join(' ').includes(KEY), false)
  assert.equal(argv.join(' ').includes('127.0.0.1'), false)
  const flv = Buffer.concat([Buffer.from('FLV'), Buffer.from([1, 1, 0, 0, 0, 9]), Buffer.alloc(4)])
  const t = Buffer.alloc(11); t[0] = 9; t.writeUIntBE(3, 1, 3)
  made[0]!.stdout.write(Buffer.concat([flv, t, Buffer.alloc(3), Buffer.alloc(4)]))
  await new Promise((r) => setTimeout(r, 30))
  assert.equal(s.status().state, 'live')
  assert.deepEqual(opened, { url: 'rtmp://127.0.0.1:1935/live', key: KEY })
  assert.deepEqual(tags, [[9, 0, 3]])
  assert.equal(s.pushFrame(new Uint8Array(10)), false)
  const frame = new Uint8Array(320 * 180 * 4)
  assert.equal(s.pushFrame(frame), true)
  for (let i = 0; i < 20; i++) s.pushFrame(frame)
  assert.ok(s.status().framesDropped > 0, 'backlog stays bounded')
  await s.stop()
  assert.equal(s.status().state, 'stopped')
  assert.equal(made[0]!.killed, true)
  assert.equal(fs_.wasClosed(), true, 'the connection is closed on Stop')
  assert.equal(s.pushFrame(frame), false)
})

test('a dropped connection reconnects (encoder restarted); a lost encoder does too', async () => {
  const timers: number[] = []
  const pending: Array<() => void> = []
  let spawns = 0
  const sessions: Array<ReturnType<typeof fakeSession>> = []
  const s = new LiveNetworkSink({
    bin: 'x', setTimer: (fn, ms) => { timers.push(ms); pending.push(fn); return pending.length }, clearTimer: () => undefined,
    spawnFn: () => { spawns++; return fakeChild().proc },
    openFn: async () => { const f = fakeSession([]); sessions.push(f); return f.session }
  })
  await s.start(profile(), KEY, true)
  await new Promise((r) => setTimeout(r, 20))
  assert.equal(s.status().state, 'live')
  sessions[0]!.closeIt()
  await new Promise((r) => setTimeout(r, 20))
  assert.equal(s.status().state, 'reconnecting')
  assert.deepEqual(timers, [1000])
  pending.shift()!()
  await new Promise((r) => setTimeout(r, 20))
  assert.equal(s.status().state, 'live')
  assert.equal(spawns, 2)
  await s.stop()
})

test('refused connection retries with backoff, then fails after max attempts, with a redacted error', async () => {
  const timers: number[] = []
  const pending: Array<() => void> = []
  let n = 0
  const s = new LiveNetworkSink({
    bin: 'x', maxAttempts: 3,
    setTimer: (fn, ms) => { timers.push(ms); pending.push(fn); return pending.length }, clearTimer: () => undefined,
    spawnFn: () => { n++; return fakeChild().proc },
    openFn: async () => { throw new Error(`Cannot reach rtmps://x.example/app/${KEY} with ${KEY}`) }
  })
  await s.start(profile(), KEY, true)
  for (let i = 0; i < 3; i++) {
    await new Promise((r) => setTimeout(r, 40))
    if (s.status().state === 'reconnecting') pending.shift()!()
  }
  await new Promise((r) => setTimeout(r, 40))
  assert.equal(s.status().state, 'failed')
  assert.deepEqual(timers, [1000, 2000])
  assert.equal(n, 3)
  assert.equal(JSON.stringify(s.status()).includes(KEY), false)
})

test('after 3 failed attempts on the primary the sink switches to the backup server and goes live', async () => {
  const pending: Array<() => void> = []
  const urls: string[] = []
  const s = new LiveNetworkSink({
    bin: 'x', maxAttempts: 8,
    setTimer: (fn) => { pending.push(fn); return pending.length }, clearTimer: () => undefined,
    spawnFn: () => fakeChild().proc,
    openFn: async (o) => {
      urls.push(o.url)
      if (o.url.includes('127.0.0.1')) throw new Error('refused')
      return fakeSession([]).session
    }
  })
  await s.start(profile({ backupUrl: 'rtmp://127.0.0.2:1935/live' }), KEY, true)
  for (let i = 0; i < 3; i++) {
    await new Promise((r) => setTimeout(r, 30))
    assert.equal(s.status().state, 'reconnecting')
    assert.equal(s.status().backup, false)
    pending.shift()!()
  }
  await new Promise((r) => setTimeout(r, 30))
  assert.deepEqual(urls, ['rtmp://127.0.0.1:1935/live', 'rtmp://127.0.0.1:1935/live', 'rtmp://127.0.0.1:1935/live', 'rtmp://127.0.0.2:1935/live'])
  assert.equal(s.status().state, 'live')
  assert.equal(s.status().backup, true)
  await s.stop()
})

// ---- loopback RTMP with the real ffmpeg (skips when this build lacks rtmp or x264) ----
const caps = (): boolean => {
  try {
    const p = spawnSync(FFMPEG, ['-hide_banner', '-protocols'], { encoding: 'utf8' }).stdout ?? ''
    const e = spawnSync(FFMPEG, ['-hide_banner', '-encoders'], { encoding: 'utf8' }).stdout ?? ''
    return /\brtmp\b/.test(p) && /libx264/.test(e)
  } catch { return false }
}
const freePort = (): Promise<number> => new Promise((res, rej) => {
  const s = createServer(); s.listen(0, '127.0.0.1', () => { const p = (s.address() as { port: number }).port; s.close(() => res(p)) }); s.on('error', rej)
})

test('loopback: Go Live to a local RTMP listener and Stop', { skip: !caps() && 'ffmpeg here has no rtmp/libx264', timeout: 60000 }, async () => {
  const port = await freePort()
  const server = spawn(FFMPEG, ['-hide_banner', '-loglevel', 'info', '-rtmp_listen', '1', '-i', `rtmp://127.0.0.1:${port}/live/${KEY}`, '-f', 'null', '-progress', 'pipe:1', '-nostats', '-'], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
  let serverErr = ''
  let serverOut = ''
  server.stderr.on('data', (b: Buffer) => { serverErr += b.toString() })
  server.stdout.on('data', (b: Buffer) => { serverOut += b.toString() })
  await new Promise((r) => setTimeout(r, 1500))
  const history: string[] = []
  const s = new LiveNetworkSink({ bin: FFMPEG, testSource: true, maxAttempts: 2, onStatus: (st) => history.push(`${st.state}:${st.lastError ?? ''}`) })
  try {
    assert.equal(await s.start(profile({ serverUrl: `rtmp://127.0.0.1:${port}/live` }), KEY, true), null)
    const t0 = Date.now()
    while (s.status().state !== 'live' && Date.now() - t0 < 20000) await new Promise((r) => setTimeout(r, 100))
    assert.equal(s.status().state, 'live', `status ${JSON.stringify(history)} server: ${serverErr.slice(-1500)}`)
    // The listener really decodes frames sent by our publisher.
    const t1 = Date.now()
    while (!/frame=([1-9]\d*)/.test(serverOut) && Date.now() - t1 < 15000) await new Promise((r) => setTimeout(r, 200))
    assert.match(serverOut, /frame=([1-9]\d*)/, `server decoded no frames; err: ${serverErr}`)
    // The listener sees both a video and an audio (AAC) stream from our publisher.
    assert.match(serverErr, /Stream #0:\d.*Audio: aac/, `listener reported no audio stream; err: ${serverErr.slice(-1500)}`)
  } finally {
    await s.stop()
    server.kill()
  }
  assert.equal(s.status().state, 'stopped')
})
