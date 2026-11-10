// DAW-E2: main-side scanning (src/main/pluginScanner.ts) with a fake scanner child: crash / hang / malformed output are
// quarantined with their reason and the pool keeps going; the child gets no key material; cache round trip, corrupt
// cache rebuilt, protected (encrypted) profile writes no plaintext.
import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const root = mkdtempSync(path.join(tmpdir(), 'mm-plugscan-'))
process.env.MM_STUB_USERDATA = path.join(root, 'data')
const {
  ScannerUnavailableError, listPluginFiles, loadScanCache, runScanner, saveScanCache, scanPluginFiles, scannerEnv, validateScanFolder,
} = await import('../src/main/pluginScanner')
const { emptyScanCache, pluginRows, applyScanOutcome } = await import('../src/shared/plugins/scan')

const fake = { command: process.execPath, args: [fileURLToPath(new URL('./fixtures/fake-plugin-scanner.mjs', import.meta.url))] }
const plugins = path.join(root, 'VST3')
mkdirSync(plugins, { recursive: true })
const stub = (name: string, mode: string): string => { const p = path.join(plugins, name); writeFileSync(p, mode); return p }

test('one scanner child per file: ok, crash, hang, malformed, oversize each get their verdict', async () => {
  const run = (f: string) => runScanner(fake, f, { timeoutMs: 1500 })
  assert.deepEqual((await run(stub('Good.vst3', 'ok'))).kind, 'ok')
  const crash = await run(stub('Crash.vst3', 'crash'))
  assert.equal(crash.kind, 'crash')
  if (crash.kind === 'crash') assert.equal(crash.detail, 'exit code 0xC0000005')
  assert.equal((await run(stub('Exit.vst3', 'exit7'))).kind, 'crash')
  const t0 = Date.now()
  const hang = await run(stub('Hang.vst3', 'hang'))
  assert.equal(hang.kind, 'timeout')
  assert.ok(Date.now() - t0 < 5000, 'hung child is killed at the timeout')
  const bad = await run(stub('Bad.vst3', 'malformed'))
  assert.equal(bad.kind, 'invalid-output')
  const huge = await run(stub('Huge.vst3', 'huge'))
  assert.deepEqual(huge, { kind: 'invalid-output', detail: 'output too large' })
})

test('a missing scanner binary is an error, never a quarantine', async () => {
  await assert.rejects(runScanner({ command: path.join(root, 'nope.exe'), args: [] }, stub('X.vst3', 'ok')), ScannerUnavailableError)
})

test('scan pass: failures are quarantined with reasons, the pool survives, unchanged quarantined files are skipped', async () => {
  const dir = path.join(root, 'pool')
  mkdirSync(dir)
  const mk = (n: string, m: string): void => writeFileSync(path.join(dir, n), m)
  mk('A.vst3', 'ok'); mk('Crash.vst3', 'crash'); mk('Hang.vst3', 'hang'); mk('Bad.vst3', 'malformed'); mk('B.vst3', 'ok')
  const files = await listPluginFiles([dir])
  assert.equal(files.length, 5)
  let calls = 0
  const run = (f: string) => { calls++; return runScanner(fake, f, { timeoutMs: 1500 }) }
  const { cache, scanned } = await scanPluginFiles(emptyScanCache(), files, run, { concurrency: 2 })
  assert.equal(scanned, 5)
  const rows = pluginRows(cache)
  const q = Object.fromEntries(rows.filter((r) => r.status === 'quarantined').map((r) => [r.name, r.reason]))
  assert.deepEqual(q, {
    'Bad.vst3': 'This plugin returned an invalid description.',
    'Crash.vst3': 'The scanner crashed while reading this plugin.',
    'Hang.vst3': 'Reading this plugin took too long.',
  })
  assert.equal(rows.filter((r) => r.status === 'ok').length, 2)
  // Second pass: nothing changed, nothing is scanned again (quarantined files included).
  calls = 0
  const again = await scanPluginFiles(cache, files, run)
  assert.equal(calls, 0)
  assert.equal(again.scanned, 0)
})

test('the scanner child gets no key material and no Mirage variables', async () => {
  const secret = randomBytes(32).toString('hex')
  process.env.MM_TEST_DATA_KEY = secret
  process.env.MONTAGE_USER_DATA_TEST = path.join(root, 'secret-profile')
  process.env.Path = `${root}\\planted;${process.env.Path ?? process.env.PATH ?? ''}`
  try {
    const p = stub('Env.vst3', 'env')
    assert.equal((await runScanner(fake, p, { timeoutMs: 5000 })).kind, 'ok')
    const seen = readFileSync(`${p}.env.json`, 'utf8')
    assert.ok(!seen.includes(secret), 'key value not in env or argv')
    const { env, argv } = JSON.parse(seen) as { env: Record<string, string>; argv: string[] }
    for (const k of Object.keys(env)) assert.ok(!/^(MM_|MONTAGE_|ELECTRON_|NODE_OPTIONS)/i.test(k), `unexpected variable ${k}`)
    assert.ok(!(env.PATH ?? env.Path ?? '').includes('planted'), 'user PATH entries are not passed')
    assert.equal(argv[argv.length - 1], p, 'only the plugin path is appended')
    assert.equal(argv.length, 3, 'node, script, plugin path: nothing else')
  } finally {
    delete process.env.MM_TEST_DATA_KEY
    delete process.env.MONTAGE_USER_DATA_TEST
  }
  assert.deepEqual(Object.keys(scannerEnv({ MM_DATA: 'x', SystemRoot: 'C:\\Windows', SECRET_TOKEN: 'y' })).sort(), ['PATH', 'SystemRoot'])
})

test('listing: bundles, depth, links not followed', async () => {
  const dir = path.join(root, 'list')
  const bundle = path.join(dir, 'Vendor', 'Bundle.vst3', 'Contents', process.arch === 'arm64' ? 'arm64x-win' : 'x86_64-win')
  mkdirSync(bundle, { recursive: true })
  writeFileSync(path.join(bundle, 'Bundle.vst3'), 'ok')
  writeFileSync(path.join(dir, 'Plain.vst3'), 'ok')
  writeFileSync(path.join(dir, 'readme.txt'), 'x')
  const outside = path.join(root, 'outside')
  mkdirSync(outside)
  writeFileSync(path.join(outside, 'Outside.vst3'), 'ok')
  symlinkSync(outside, path.join(dir, 'link'), 'junction')
  const files = await listPluginFiles([dir])
  assert.deepEqual(files.map((f) => path.basename(f.path)).sort(), ['Bundle.vst3', 'Plain.vst3'])
  const b = files.find((f) => f.path.endsWith('Bundle.vst3'))!
  assert.equal(b.path, path.join(dir, 'Vendor', 'Bundle.vst3'), 'the bundle folder is what gets scanned')
  assert.equal(b.size, 2, 'stamp comes from the binary inside the bundle')
})

test('user scan folders are validated', () => {
  const deny = ['C:\\Users\\me\\AppData\\Roaming\\Montage Maker', 'D:\\Projects']
  assert.equal(validateScanFolder('C:\\', deny).ok, false)
  assert.equal(validateScanFolder('\\\\server\\share\\VST3', deny).ok, false)
  assert.equal(validateScanFolder('relative\\VST3', deny).ok, false)
  assert.equal(validateScanFolder('C:\\VST3:stream', deny).ok, false)
  assert.equal(validateScanFolder('D:\\Projects\\song\\plugins', deny).ok, false)
  assert.equal(validateScanFolder('C:\\Users\\me\\AppData', deny).ok, false, 'a folder containing Mirage data is refused')
  assert.deepEqual(validateScanFolder('E:/Audio/VST3/', deny), { ok: true, folder: 'E:\\Audio\\VST3\\' })
})

const sample = () => applyScanOutcome(emptyScanCache(), { path: 'C:\\VST3\\Unique Zebra Synth.vst3', size: 3, mtimeMs: 4 }, {
  kind: 'ok', plugins: [{ uid: 'Z1', name: 'Unique Zebra Synth', vendor: 'Zebra Audio', version: '2', format: 'VST3', category: 'instrument', layouts: [] }],
}, '2026-11-10T00:00:00.000Z')

test('cache round trip (plain profile) and corrupt cache rebuilt without a crash', async () => {
  const dir = path.join(root, 'profile-plain')
  mkdirSync(dir)
  const crypto = { encrypted: () => false, key: () => null }
  assert.equal((await loadScanCache(dir, crypto)).state, 'new')
  await saveScanCache(dir, crypto, sample())
  const back = await loadScanCache(dir, crypto)
  assert.equal(back.state, 'ok')
  assert.deepEqual(back.cache, sample())
  for (const junk of ['{', '{"version":1,"entries":[{"path":"nope"}]}', '\u0000\u0001binary', '']) {
    writeFileSync(path.join(dir, 'plugincache.json'), junk)
    const r = await loadScanCache(dir, crypto)
    assert.equal(r.state, 'rebuilt', JSON.stringify(junk))
    assert.deepEqual(r.cache, emptyScanCache())
  }
  await saveScanCache(dir, crypto, sample())
  assert.equal((await loadScanCache(dir, crypto)).state, 'ok', 'rebuilt cache is written over the corrupt one')
})

test('protected profile: cache is encrypted, no plaintext written, locked profile reads nothing', async () => {
  const dir = path.join(root, 'profile-protected')
  mkdirSync(dir)
  // A leftover plain cache from before encryption was turned on must disappear on the first encrypted save.
  writeFileSync(path.join(dir, 'plugincache.json'), JSON.stringify(sample()))
  const key = randomBytes(32)
  let unlocked = true
  const crypto = { encrypted: () => true, key: () => (unlocked ? key : null) }
  // No plaintext copy in the temp folder either: TEMP/TMP point at a private folder that must stay empty.
  const temp = path.join(root, 'temp-protected')
  mkdirSync(temp)
  const saved = { TEMP: process.env.TEMP, TMP: process.env.TMP }
  process.env.TEMP = temp
  process.env.TMP = temp
  try {
    assert.equal(tmpdir(), temp)
    await saveScanCache(dir, crypto, sample())
  } finally {
    process.env.TEMP = saved.TEMP
    process.env.TMP = saved.TMP
  }
  assert.deepEqual(readdirSync(temp), [], 'nothing written to the temp folder')
  assert.deepEqual(readdirSync(dir), ['plugincache.enc'], 'only the encrypted file remains')
  const bytes = readFileSync(path.join(dir, 'plugincache.enc'))
  for (const s of ['Zebra', 'zebra', 'VST3', 'Unique']) assert.ok(!bytes.includes(Buffer.from(s)), `${s} not in plaintext`)
  assert.deepEqual((await loadScanCache(dir, crypto)).cache, sample())
  unlocked = false
  const locked = await loadScanCache(dir, crypto)
  assert.equal(locked.state, 'locked')
  assert.deepEqual(locked.cache, emptyScanCache())
  await assert.rejects(saveScanCache(dir, crypto, sample()), /locked/)
  unlocked = true
  const wrong = await loadScanCache(dir, { encrypted: () => true, key: () => randomBytes(32) })
  assert.equal(wrong.state, 'rebuilt', 'another key (another profile) cannot read it and does not crash')
})
