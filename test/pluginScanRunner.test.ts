// DAW-E2: main-side scanning (src/main/pluginScanner.ts) with a fake scanner child: crash / hang / malformed output are
// quarantined with their reason and the pool keeps going; the child gets no key material; cache round trip, corrupt
// cache rebuilt, protected (encrypted) profile writes no plaintext.
import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const root = mkdtempSync(path.join(tmpdir(), 'mm-plugscan-'))
process.env.MM_STUB_USERDATA = path.join(root, 'data')
const {
  ScannerUnavailableError, listPluginFiles, loadScanCache, runScanner, saveScanCache, scanPluginFiles, scannerEnv, validateScanFolder,
  runSandboxedScan, prepareStagingRoot, sweepStages, sweepContainers, rememberedContainers, rememberContainer, isScanContainerName, newScanContainerName,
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

// ---- DAW-E2b sandboxed path (threat model 5.2) with a fake LAUNCHER written here (the real one is native) ----
const fakeLauncher = path.join(root, 'fake-launcher.mjs')
writeFileSync(fakeLauncher, `
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
const a = process.argv.slice(2)
if (a[0] === '--remove-containers') { for (const n of a.slice(1)) process.stdout.write('absent ' + n + '\\n'); process.exit(0) }
if (a[0] !== '--sandbox' || a.length !== 4) process.exit(64)
const [, stage, container, plugin] = a
const isDir = statSync(plugin).isDirectory()
const bin = isDir ? path.join(plugin, 'Contents', 'x86_64-win', path.basename(plugin)) : plugin
const mode = readFileSync(bin, 'utf8').trim().split(/\\s+/)[0]
writeFileSync(path.join(stage, '..', '..', '..', 'seen-' + path.basename(plugin) + '.json'), JSON.stringify({
  env: process.env, argv: process.argv, stage, container, scannerStaged: existsSync(path.join(stage, 'mm-plugin-scanner.exe')),
  pluginInStage: plugin.startsWith(stage + path.sep) }))
const ok = () => process.stdout.write(JSON.stringify({ v: 1, plugins: [{ uid: 'FAKE0001', name: 'Fake Synth', vendor: 'Test', version: '1.0', format: 'VST3', category: 'instrument', layouts: [] }] }))
switch (mode) {
  case 'ok': ok(); break
  case 'forge70': process.exit(70)
  case 'launchfail': process.stderr.write('MMSB-LAUNCH-FAILED CreateProcess failed (5)\\n'); process.exit(70)
  case 'refused': process.exit(67)
  case 'hang': setInterval(() => {}, 1 << 30); break
  default: process.exit(2)
}
`)
const sbRoot = path.join(root, 'data', 'plugin-scan')
const dummyScanner = path.join(root, 'mm-plugin-scanner.exe')
writeFileSync(dummyScanner, 'MZ fake scanner binary')
const sb = { launcher: { command: process.execPath, args: [fakeLauncher] }, scannerExe: dummyScanner, stagingRoot: sbRoot }
const seen = (name: string) => JSON.parse(readFileSync(path.join(root, `seen-${name}.json`), 'utf8')) as { env: Record<string, string>; argv: string[]; stage: string; container: string; scannerStaged: boolean; pluginInStage: boolean }
const stageDirs = () => readdirSync(sbRoot).filter((n) => n !== 'containers.json')

test('sandboxed scan: plugin and scanner copied into a fresh stage under the staging root, removed afterwards', async () => {
  await prepareStagingRoot(sbRoot)
  const p = stub('Staged.vst3', 'ok')
  const r = await runSandboxedScan(sb, p, { timeoutMs: 5000 })
  assert.equal(r.kind, 'ok')
  const s = seen('Staged.vst3')
  assert.ok(s.scannerStaged && s.pluginInStage, 'launcher got the staged copies, not the original')
  assert.equal(path.dirname(s.stage), sbRoot, 'stage folder lives under the Mirage-owned staging root')
  assert.match(s.container, /^MontageMirage\.Scan\.[0-9a-f]{32}$/)
  assert.deepEqual(stageDirs(), [], 'stage removed after the scan')
  // Bundle folders are copied whole; a second scan of the same file gets a NEW container name (never reused).
  const bundle = path.join(plugins, 'Bun.vst3')
  mkdirSync(path.join(bundle, 'Contents', 'x86_64-win'), { recursive: true })
  writeFileSync(path.join(bundle, 'Contents', 'x86_64-win', 'Bun.vst3'), 'ok')
  writeFileSync(path.join(bundle, 'Contents', 'moduleinfo.json'), '{}')
  assert.equal((await runSandboxedScan(sb, bundle, { timeoutMs: 5000 })).kind, 'ok')
  const c1 = seen('Bun.vst3').container
  assert.equal((await runSandboxedScan(sb, bundle, { timeoutMs: 5000 })).kind, 'ok')
  assert.notEqual(seen('Bun.vst3').container, c1)
  assert.deepEqual(stageDirs(), [])
})

test('sandboxed scan: size cap and links refuse before anything is launched; stages swept after a crash', async () => {
  await prepareStagingRoot(sbRoot)
  const big = path.join(plugins, 'Big.vst3')
  mkdirSync(path.join(big, 'Contents', 'x86_64-win'), { recursive: true })
  writeFileSync(path.join(big, 'Contents', 'x86_64-win', 'Big.vst3'), 'ok')
  writeFileSync(path.join(big, 'Contents', 'samples.bin'), Buffer.alloc(4096))
  const tooBig = await runSandboxedScan(sb, big, { timeoutMs: 5000, caps: { maxBytes: 1024, maxFiles: 100 } })
  assert.equal(tooBig.kind, 'too-large')
  const many = await runSandboxedScan(sb, big, { timeoutMs: 5000, caps: { maxBytes: 1 << 20, maxFiles: 1 } })
  assert.equal(many.kind, 'too-large')
  const cache = applyScanOutcome(emptyScanCache(), { path: big, size: 1, mtimeMs: 1 }, tooBig, '2026-11-11T00:00:00.000Z')
  assert.equal(pluginRows(cache)[0].reason, 'This plugin is too large to scan.')
  const linked = path.join(plugins, 'Linked.vst3')
  mkdirSync(path.join(linked, 'Contents'), { recursive: true })
  const elsewhere = path.join(root, 'elsewhere')
  mkdirSync(path.join(elsewhere, 'x86_64-win'), { recursive: true })
  writeFileSync(path.join(elsewhere, 'x86_64-win', 'Linked.vst3'), 'ok')
  symlinkSync(elsewhere, path.join(linked, 'Contents', 'x86_64-win-link'), 'junction')
  const l = await runSandboxedScan(sb, linked, { timeoutMs: 5000 })
  assert.equal(l.kind, 'unsafe-bundle')
  assert.ok(!existsSync(path.join(root, 'seen-Big.vst3.json')) && !existsSync(path.join(root, 'seen-Linked.vst3.json')), 'nothing launched for refused plugins')
  assert.deepEqual(stageDirs(), [], 'refused stages removed')
  // Leftovers from a crashed Mirage are swept at the next pass; containers.json is kept.
  mkdirSync(path.join(sbRoot, 'deadbeefdeadbeef', 'x'), { recursive: true })
  writeFileSync(path.join(sbRoot, 'deadbeefdeadbeef', 'x', 'p.vst3'), 'leftover copy')
  assert.equal(await sweepStages(sbRoot), 1)
  assert.deepEqual(stageDirs(), [])
  // A staging root that is a junction is refused.
  const jroot = path.join(root, 'jroot')
  symlinkSync(elsewhere, jroot, 'junction')
  await assert.rejects(prepareStagingRoot(jroot), ScannerUnavailableError)
})

test('sandboxed scan: a plugin forging exit 70 is a crash, only the launcher\'s own stderr line stops the pass; 67 = sandbox-refused', async () => {
  await prepareStagingRoot(sbRoot)
  assert.deepEqual(await runSandboxedScan(sb, stub('Forge.vst3', 'forge70'), { timeoutMs: 5000 }), { kind: 'crash', detail: 'exit code 70' })
  assert.deepEqual((await runSandboxedScan(sb, stub('Refused.vst3', 'refused'), { timeoutMs: 5000 })).kind, 'sandbox-refused')
  await assert.rejects(runSandboxedScan(sb, stub('LaunchFail.vst3', 'launchfail'), { timeoutMs: 5000 }), /plugin sandbox could not start: CreateProcess failed \(5\)/)
  // In a pass: the forged 70 and the refusal are per-file verdicts; the pool goes on.
  const dir = path.join(root, 'pool70')
  mkdirSync(dir)
  writeFileSync(path.join(dir, 'F.vst3'), 'forge70'); writeFileSync(path.join(dir, 'R.vst3'), 'refused'); writeFileSync(path.join(dir, 'G.vst3'), 'ok')
  const { cache, scanned } = await scanPluginFiles(emptyScanCache(), await listPluginFiles([dir]), (f) => runSandboxedScan(sb, f, { timeoutMs: 5000 }))
  assert.equal(scanned, 3)
  const rows = Object.fromEntries(pluginRows(cache).map((r) => [r.file.split('\\').pop(), r.reason]))
  assert.equal(rows['F.vst3'], 'The scanner crashed while reading this plugin.')
  assert.equal(rows['R.vst3'], 'This plugin could not be read inside the plugin sandbox.')
  assert.equal(rows['G.vst3'], null)
  assert.deepEqual(stageDirs(), [])
})

test('sandboxed scan: launcher gets no key material; container names remembered before launch and swept', async () => {
  await prepareStagingRoot(sbRoot)
  const secret = randomBytes(32).toString('hex')
  process.env.MM_TEST_DATA_KEY = secret
  process.env.MONTAGE_USER_DATA_TEST = path.join(root, 'secret-profile')
  try {
    const p = stub('EnvSb.vst3', 'ok')
    assert.equal((await runSandboxedScan(sb, p, { timeoutMs: 5000 })).kind, 'ok')
    const s = seen('EnvSb.vst3')
    assert.ok(!JSON.stringify(s.env).includes(secret) && !s.argv.join(' ').includes(secret), 'key value not in env or argv')
    for (const k of Object.keys(s.env)) assert.ok(!/^(MM_|MONTAGE_|ELECTRON_|NODE_OPTIONS)/i.test(k), `unexpected variable ${k}`)
    assert.deepEqual(s.argv.slice(2, 4), ['--sandbox', s.stage])
    assert.equal(s.argv.length, 6, 'node, script, --sandbox, stage, container, staged plugin: nothing else')
  } finally {
    delete process.env.MM_TEST_DATA_KEY
    delete process.env.MONTAGE_USER_DATA_TEST
  }
  const names = await rememberedContainers(sbRoot)
  assert.ok(names.length >= 1 && names.every(isScanContainerName))
  const swept = await sweepContainers(sb)
  assert.deepEqual(swept.absent.sort(), [...names].sort())
  assert.deepEqual(await rememberedContainers(sbRoot), [])
  // A hostile containers.json: only well-formed scan names survive (never another app's container).
  writeFileSync(path.join(sbRoot, 'containers.json'), JSON.stringify({ names: ['Microsoft.Something', 'MontageMirage.Plugin.x', 'MontageMirage.Scan.' + 'a'.repeat(32), 5] }))
  assert.deepEqual(await rememberedContainers(sbRoot), ['MontageMirage.Scan.' + 'a'.repeat(32)])
  await rememberContainer(sbRoot, newScanContainerName())
  assert.equal((await rememberedContainers(sbRoot)).length, 2)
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
