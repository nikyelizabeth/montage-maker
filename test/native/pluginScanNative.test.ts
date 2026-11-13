// DAW-E2/E2b: the real mm-plugin-scanner.exe against test-only stub plugins (native/audio-service/test/scan_stub.cpp),
// scanned INSIDE the RH-2 sandbox (launcher -> LPAC child, threat model 5.2): a plugin that crashes on scan, one that
// hangs past the timeout, and a file that is not a plugin each end in quarantine with their reason; the pass survives.
// A stub that tries to read a secret file in the user profile is denied in the sandbox (and can read it unsandboxed:
// control). Scan container profiles are created per scan and deleted (by the launcher, or by the sweep after a kill).
// Skipped (with the reason) off Windows or when `npm run build:native` has not built the scanner.
import assert from 'node:assert/strict'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'

const root = mkdtempSync(path.join(tmpdir(), 'mm-plugscan-native-'))
process.env.MM_STUB_USERDATA = path.join(root, 'data')
const { listPluginFiles, runScanner, runSandboxedScan, scanPluginFiles, sweepContainers, rememberedContainers, prepareStagingRoot } = await import('../../src/main/pluginScanner')
const { emptyScanCache, pluginRows } = await import('../../src/shared/plugins/scan')

const release = path.join(process.cwd(), 'native', 'audio-service', 'build', 'Release')
const exe = path.join(release, 'mm-plugin-scanner.exe')
const stubs = path.join(release, 'scan-stubs')
const skip = process.platform !== 'win32' ? 'Windows-only scanner' : existsSync(exe) && existsSync(path.join(stubs, 'StubSECRET.vst3')) ? false : 'plugin scanner not built (npm run build:native)'
const scanner = { command: exe, args: [] }
// Staging root: a Mirage-owned stand-in for <userData>\plugin-scan (here inside the test's own temp folder).
const sb = { launcher: scanner, scannerExe: exe, stagingRoot: path.join(root, 'data', 'plugin-scan') }

test('sandboxed scanner: crash, hang and non-plugin files are quarantined, the pool survives, stages removed', { skip, timeout: 90000 }, async () => {
  await prepareStagingRoot(sb.stagingRoot)
  const dir = path.join(root, 'VST3')
  mkdirSync(dir, { recursive: true })
  copyFileSync(path.join(stubs, 'StubCRASH.vst3'), path.join(dir, 'Crashes On Scan.vst3'))
  copyFileSync(path.join(stubs, 'StubHANG.vst3'), path.join(dir, 'Hangs On Scan.vst3'))
  writeFileSync(path.join(dir, 'Not A Plugin.vst3'), 'this is text, not a DLL')
  const files = await listPluginFiles([dir])
  assert.equal(files.length, 3)
  const started = Date.now()
  const { cache, scanned } = await scanPluginFiles(emptyScanCache(), files, (f, signal) => runSandboxedScan(sb, f, { timeoutMs: 4000, signal }), { concurrency: 2 })
  assert.equal(scanned, 3, 'every file got a verdict')
  assert.ok(Date.now() - started < 45000, 'the hang was cut off by the timeout')
  const reasons = Object.fromEntries(pluginRows(cache).map((r) => [r.name, [r.status, r.reason, r.detail]]))
  console.log('sandboxed', reasons)
  assert.equal(reasons['Crashes On Scan.vst3'][0], 'quarantined')
  assert.equal(reasons['Hangs On Scan.vst3'][0], 'quarantined')
  assert.deepEqual(reasons['Not A Plugin.vst3'].slice(0, 2), ['quarantined', 'No plugin was found in this file.'])
  // Bundle form (folder.vst3\Contents\x86_64-win\name.vst3) is staged as a whole folder.
  const bundle = path.join(root, 'VST3B', 'Crash Bundle.vst3')
  mkdirSync(path.join(bundle, 'Contents', 'x86_64-win'), { recursive: true })
  copyFileSync(path.join(stubs, 'StubCRASH.vst3'), path.join(bundle, 'Contents', 'x86_64-win', 'Crash Bundle.vst3'))
  const b = await runSandboxedScan(sb, bundle, { timeoutMs: 10000 })
  console.log('bundle', JSON.stringify(b))
  // DAW-E3c2: the scanner child has registryRead (threat model 5.3), so the stubs load and run inside the LPAC.
  assert.deepEqual(b, { kind: 'crash', detail: 'exit code 0xC0000005' }, JSON.stringify(b))
  assert.deepEqual(reasons['Crashes On Scan.vst3'], ['quarantined', 'The scanner crashed while reading this plugin.', 'exit code 0xC0000005'])
  assert.deepEqual(reasons['Hangs On Scan.vst3'].slice(0, 2), ['quarantined', 'Reading this plugin took too long.'])
  await new Promise((r) => setTimeout(r, 500))
  const left = readdirSync(sb.stagingRoot).filter((n) => n !== 'containers.json')
  assert.deepEqual(left, [], 'no stage folder left after the pass')
  // The hang's launcher was killed at the timeout: its container may still exist; the sweep deletes every remembered one.
  const remembered = await rememberedContainers(sb.stagingRoot)
  assert.equal(remembered.length, 4, 'one fresh container name per scan, remembered before launch')
  const swept = await sweepContainers(sb)
  console.log('sweep', swept)
  assert.equal(swept.removed.length + swept.absent.length, 4)
  assert.deepEqual(await rememberedContainers(sb.stagingRoot), [])
})

test('sandboxed scanner: a plugin cannot read a secret file in the user profile (unsandboxed control can)', { skip, timeout: 60000 }, async () => {
  const secret = path.join(tmpdir(), 'mm-scan-secret.txt')
  writeFileSync(secret, 'top secret key material stand-in')
  try {
    const dir = path.join(root, 'secret')
    mkdirSync(dir, { recursive: true })
    const p = path.join(dir, 'Reads Secret.vst3')
    copyFileSync(path.join(stubs, 'StubSECRET.vst3'), p)
    const control = await runScanner(scanner, p, { timeoutMs: 20000 })
    console.log('unsandboxed control', JSON.stringify(control))
    assert.deepEqual(control, { kind: 'crash', detail: 'exit code 6210279' }, 'control: the stub reads the secret (0x5EC2E7) without the sandbox')
    const boxed = await runSandboxedScan(sb, p, { timeoutMs: 20000 })
    console.log('sandboxed', JSON.stringify(boxed))
    // The stub runs (registryRead lets it load) and its CreateFile on the secret is access denied (0x5AFE).
    assert.deepEqual(boxed, { kind: 'crash', detail: 'exit code 23294' }, 'sandboxed: CreateFile on the secret is access denied (0x5AFE)')
    assert.notDeepEqual(boxed, control)
  } finally {
    rmSync(secret, { force: true })
  }
})

// T1 for the scanner child itself, independent of plugin code running: a hand-made stage whose bundle `Contents` is a
// junction into the user profile (main's staging refuses links; this checks the boundary behind it). The child's
// LoadLibraryExW must be refused (access denied -> exit 67), while the SAME bytes inside the stage are readable (not an
// image -> error 193 -> scanned, no plugin found).
test('sandboxed scanner child cannot open a file in the user profile, even through a junction (stage copy readable)', { skip, timeout: 60000 }, async () => {
  const { newScanContainerName } = await import('../../src/main/pluginScanner')
  const outside = mkdtempSync(path.join(tmpdir(), 'mm-scan-secret-'))
  console.log('secret folder (user profile):', outside, 'USERPROFILE:', process.env.USERPROFILE)
  assert.ok(process.env.USERPROFILE && outside.toLowerCase().startsWith(process.env.USERPROFILE.toLowerCase()), 'secret lives in the user profile')
  mkdirSync(path.join(outside, 'x86_64-win'))
  writeFileSync(path.join(outside, 'x86_64-win', 'Secret.vst3'), 'secret: not an image, readable only by the user')
  const stage = (name: string, link: boolean): string => {
    const dir = path.join(sb.stagingRoot, name)
    mkdirSync(path.join(dir, 'Secret.vst3'), { recursive: true })
    copyFileSync(exe, path.join(dir, 'mm-plugin-scanner.exe'))
    if (link) symlinkSync(outside, path.join(dir, 'Secret.vst3', 'Contents'), 'junction')
    else {
      mkdirSync(path.join(dir, 'Secret.vst3', 'Contents', 'x86_64-win'), { recursive: true })
      copyFileSync(path.join(outside, 'x86_64-win', 'Secret.vst3'), path.join(dir, 'Secret.vst3', 'Contents', 'x86_64-win', 'Secret.vst3'))
    }
    return dir
  }
  try {
    const inStage = stage('probe-copy', false)
    const copyRun = await runScanner({ command: exe, args: ['--sandbox', inStage, newScanContainerName()] }, path.join(inStage, 'Secret.vst3'), { timeoutMs: 20000 })
    console.log('same bytes inside the stage:', JSON.stringify(copyRun))
    assert.deepEqual(copyRun, { kind: 'ok', plugins: [] }, 'control: the staged copy is readable to the container')
    const viaLink = stage('probe-link', true)
    const linkRun = await runScanner({ command: exe, args: ['--sandbox', viaLink, newScanContainerName()] }, path.join(viaLink, 'Secret.vst3'), { timeoutMs: 20000 })
    console.log('user-profile file through a junction:', JSON.stringify(linkRun))
    assert.equal(linkRun.kind, 'sandbox-refused', 'the container cannot open the user-profile file (access denied)')
  } finally {
    rmSync(path.join(sb.stagingRoot, 'probe-link'), { recursive: true, force: true })
    rmSync(path.join(sb.stagingRoot, 'probe-copy'), { recursive: true, force: true })
    rmSync(outside, { recursive: true, force: true })
  }
})

test('sandboxed scanner: container profile is created for a scan and removed (launcher on exit, sweep after a kill)', { skip, timeout: 60000 }, async () => {
  const dir = path.join(root, 'profile')
  mkdirSync(dir, { recursive: true })
  const p = path.join(dir, 'Not A Plugin.vst3')
  writeFileSync(p, 'not an image')
  const packages = path.join(process.env.LOCALAPPDATA ?? '', 'Packages')
  // 1) Normal exit: the launcher deletes its own profile -> the sweep finds it "absent".
  const before = new Set(await rememberedContainers(sb.stagingRoot))
  assert.equal((await runSandboxedScan(sb, p, { timeoutMs: 20000 })).kind, 'ok')
  const first = (await rememberedContainers(sb.stagingRoot)).find((n) => !before.has(n))!
  assert.ok(first, 'container name remembered before launch')
  assert.equal(existsSync(path.join(packages, first)), false, 'launcher deleted the profile when the child exited')
  // 2) Launcher killed while its child runs (as at a timeout or cancel): the profile stays until the sweep removes it.
  const abort = new AbortController()
  const known = new Set(await rememberedContainers(sb.stagingRoot))
  let seen = ''
  const poll = setInterval(() => {
    void rememberedContainers(sb.stagingRoot).then((names) => {
      const n = names.find((x) => !known.has(x))
      if (n && existsSync(path.join(packages, n)) && !seen) { seen = n; abort.abort() }
    })
  }, 1)
  const killed = await runSandboxedScan(sb, p, { timeoutMs: 20000, signal: abort.signal })
  clearInterval(poll)
  console.log('killed run', JSON.stringify(killed), 'profile seen:', seen || '(scan finished first)')
  if (seen) {
    assert.equal(killed.kind, 'timeout', 'cancelled scan')
    assert.ok(existsSync(path.join(packages, seen)), 'profile created and left behind by the killed launcher')
  }
  const swept = await sweepContainers(sb)
  console.log('sweep', swept)
  assert.ok(swept.absent.includes(first))
  if (seen) {
    assert.ok(swept.removed.includes(seen), 'the sweep removed the left-behind profile')
    assert.equal(existsSync(path.join(packages, seen)), false, 'profile folder gone')
  }
  const again = await sweepContainers(sb)
  assert.deepEqual(again, { removed: [], absent: [] }, 'nothing remembered any more')
})

// DAW-E2c (threat model 5.2.1): the real launcher in --trusted mode (restricted user token, Job 1 process / 1024 MB /
// UI limits, no container). Stubs run there (unlike in the LPAC): crash and hang are quarantined as usual, the secret
// stub CAN read the user-profile file (what the warning says), a non-plugin file is "no plugin found", nothing is left.
test('trusted scanner: stubs run with user rights, crash/hang/non-plugin verdicts, no container, stage removed', { skip, timeout: 90000 }, async () => {
  const { runTrustedScan } = await import('../../src/main/pluginScanner')
  await prepareStagingRoot(sb.stagingRoot)
  const dir = path.join(root, 'trusted')
  mkdirSync(dir, { recursive: true })
  const crash = path.join(dir, 'Crashes On Scan.vst3')
  const hang = path.join(dir, 'Hangs On Scan.vst3')
  const text = path.join(dir, 'Not A Plugin.vst3')
  const sec = path.join(dir, 'Reads Secret.vst3')
  copyFileSync(path.join(stubs, 'StubCRASH.vst3'), crash)
  copyFileSync(path.join(stubs, 'StubHANG.vst3'), hang)
  copyFileSync(path.join(stubs, 'StubSECRET.vst3'), sec)
  writeFileSync(text, 'this is text, not a DLL')
  const before = await rememberedContainers(sb.stagingRoot)
  const secret = path.join(tmpdir(), 'mm-scan-secret.txt')
  writeFileSync(secret, 'top secret key material stand-in')
  try {
    const r = {
      text: await runTrustedScan(sb, text, { timeoutMs: 20000 }),
      crash: await runTrustedScan(sb, crash, { timeoutMs: 20000 }),
      hang: await runTrustedScan(sb, hang, { timeoutMs: 4000 }),
      secret: await runTrustedScan(sb, sec, { timeoutMs: 20000 }),
    }
    console.log('trusted', JSON.stringify(r))
    assert.deepEqual(r.text, { kind: 'ok', plugins: [] }, 'hardened trusted child starts, loads JUCE and answers')
    assert.deepEqual(r.crash, { kind: 'crash', detail: 'exit code 0xC0000005' })
    assert.equal(r.hang.kind, 'timeout')
    assert.deepEqual(r.secret, { kind: 'crash', detail: 'exit code 6210279' }, 'Trusted = user rights: the stub reads the secret (0x5EC2E7)')
  } finally {
    rmSync(secret, { force: true })
  }
  await new Promise((res) => setTimeout(res, 500))
  assert.deepEqual(readdirSync(sb.stagingRoot).filter((n) => n !== 'containers.json'), [], 'no stage folder left')
  assert.deepEqual(await rememberedContainers(sb.stagingRoot), before, 'a Trusted scan creates no container')
  // The launcher's own checks still apply: a staged plugin outside the stage folder is a launch failure (stderr), not a verdict.
  await assert.rejects(runScanner({ command: exe, args: ['--trusted', root] }, 'C:\\elsewhere\\x.vst3', { timeoutMs: 5000 }), /sandbox could not start/)
})

// NATIVE-scanner-suppress-plugin-dialogs: the launcher starts the scan child on a private, never-shown desktop, so a
// plugin's own message box during a scan never reaches the user's screen; one that waits for an answer is cut off by
// the scan timeout and quarantined like any hang.
test('scanner child runs on a private desktop (sandboxed and Trusted); a plugin message box is not shown and ends in timeout', { skip: skip || !existsSync(path.join(stubs, 'StubDIALOG.vst3')) ? skip || 'stubs not rebuilt' : false, timeout: 90000 }, async () => {
  const { runTrustedScan } = await import('../../src/main/pluginScanner')
  await prepareStagingRoot(sb.stagingRoot)
  const dir = path.join(root, 'desktop')
  mkdirSync(dir, { recursive: true })
  const where = path.join(dir, 'Reports Desktop.vst3')
  const dlg = path.join(dir, 'Raises Dialog.vst3')
  copyFileSync(path.join(stubs, 'StubDESKTOP.vst3'), where)
  copyFileSync(path.join(stubs, 'StubDIALOG.vst3'), dlg)
  const boxed = await runSandboxedScan(sb, where, { timeoutMs: 20000 })
  const trusted = await runTrustedScan(sb, where, { timeoutMs: 20000 })
  console.log('desktop', JSON.stringify({ boxed, trusted }))
  // 0xDE5C = 56924 (private desktop); 0xDEF0 = 57072 would mean the user's visible Default desktop.
  assert.deepEqual(boxed, { kind: 'crash', detail: 'exit code 56924' }, 'sandboxed child is on a private desktop (0xDE5C)')
  assert.deepEqual(trusted, { kind: 'crash', detail: 'exit code 56924' }, 'Trusted child is on a private desktop (0xDE5C)')
  for (const [label, run] of [['sandboxed', runSandboxedScan], ['trusted', runTrustedScan]] as const) {
    // The message box is raised on the private desktop (proved above: that is where the child runs), so nothing is
    // shown to the user and nobody can answer it: the scan ends by timeout (quarantine), never by a visible dialog.
    const r = await run(sb, dlg, { timeoutMs: 6000 })
    assert.equal(r.kind, 'timeout', `${label}: ${JSON.stringify(r)}`)
  }
  await sweepContainers(sb)
})

// Installed third-party plugins may open native dialogs: manager/owner opt-in only.
const common = process.env.CommonProgramFiles ? path.join(process.env.CommonProgramFiles, 'VST3') : ''
const realPluginSkip = process.env.MM_REAL_PLUGIN_TESTS === '1' ? false : 'real installed plugin tests disabled; enable with MM_REAL_PLUGIN_TESTS=1 (manager scheduled with owner OK)'
const installed = realPluginSkip ? [] : ['MeldaProduction\\Tools\\MUtility.vst3', 'TONEX.vst3'].map((p) => path.join(common, p)).filter((p) => common && existsSync(p))
test('real scanner: installed VST3 plugins, sandboxed and unsandboxed (compatibility matrix)', { skip: realPluginSkip || skip || (installed.length ? false : 'no known VST3 plugin installed'), timeout: 240000 }, async () => {
  const { runTrustedScan } = await import('../../src/main/pluginScanner')
  for (const p of installed) {
    const direct = await runScanner(scanner, p, { timeoutMs: 60000 })
    const boxed = await runSandboxedScan(sb, p, { timeoutMs: 60000 })
    const trusted = await runTrustedScan(sb, p, { timeoutMs: 60000 })
    console.log('MATRIX', path.basename(p), 'unsandboxed:', JSON.stringify(direct).slice(0, 200), 'sandboxed:', JSON.stringify(boxed).slice(0, 200), 'trusted:', JSON.stringify(trusted).slice(0, 200))
    assert.ok(['ok', 'crash', 'timeout', 'invalid-output', 'too-large', 'unsafe-bundle'].includes(trusted.kind), JSON.stringify(trusted))
    assert.equal(direct.kind, 'ok', `${p}: ${JSON.stringify(direct)}`)
    if (direct.kind === 'ok') assert.ok(direct.plugins.length >= 1 && direct.plugins.every((d) => d.name && d.format === 'VST3'))
    // Sandboxed: either it scans, or it is cleanly reported (never a hang of the pass).
    assert.ok(['ok', 'sandbox-refused', 'crash', 'timeout', 'invalid-output', 'too-large', 'unsafe-bundle'].includes(boxed.kind), JSON.stringify(boxed))
  }
  await sweepContainers(sb)
})

test('real scanner: refuses anything but one absolute .vst3 path', { skip, timeout: 20000 }, async () => {
  const txt = path.join(root, 'x.txt')
  writeFileSync(txt, 'x')
  const r = await runScanner(scanner, txt, { timeoutMs: 5000 })
  assert.deepEqual(r, { kind: 'crash', detail: 'exit code 64' })
  const rel = await runScanner(scanner, 'relative.vst3', { timeoutMs: 5000 })
  assert.deepEqual(rel, { kind: 'crash', detail: 'exit code 64' })
  // The launcher refuses a staged plugin outside its stage folder, reported on its stderr only -> unavailable, not quarantine.
  await assert.rejects(runScanner({ command: exe, args: ['--sandbox', root, 'MontageMirage.Scan.00000000000000000000000000000000'] }, 'C:\\elsewhere\\x.vst3', { timeoutMs: 5000 }), /sandbox could not start/)
})
