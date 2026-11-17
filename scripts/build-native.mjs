// Builds native/audio-service (JUCE) with CMake + the installed MSVC. Output: native/audio-service/build/Release/mm-audio-service.exe
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { asioCmakeArgs } from './native-asio-config.mjs'

const run = (args, env = process.env) => {
  const r = spawnSync('cmake', args, { encoding: 'utf8', shell: false, env, maxBuffer: 16 * 1024 * 1024, windowsHide: true })
  if (r.stdout) process.stdout.write(r.stdout)
  if (r.stderr) process.stderr.write(r.stderr)
  return r
}
const requireSuccess = (r, what) => {
  if (r.error || r.status !== 0) {
    console.error(`${what} failed${r.error ? `: ${r.error.message}` : ` (exit ${r.status})`}`)
    process.exit(r.status || 1)
  }
}
// A fresh full MSVC build compiles every JUCE unity file under JUCE's /MP (one cl.exe per core); on a loaded machine
// that can run out of memory (C1060 "compiler is out of heap space", R-1.6.10 attempt 2 in a clean checkout). The build
// is incremental, so retry once with compiler parallelism capped: _CL_ options are appended after JUCE's /MP and win.
const outOfHeap = (r) => /\bC1060\b|out of heap space|C3859|C1076/.test(`${r.stdout ?? ''}\n${r.stderr ?? ''}`)
// `--cl-mp=<n>` caps compiler parallelism from the start (same _CL_ mechanism as the retry).
const clMp = /^--cl-mp=(\d{1,2})$/.exec(process.argv.slice(2).find((a) => a.startsWith('--cl-mp=')) ?? '')?.[1]
const capped = (n) => ({ ...process.env, _CL_: `${process.env._CL_ ?? ''} /MP${n}`.trim() })
const buildRelease = () => {
  const first = run(['--build', build, '--config', 'Release'], clMp ? capped(clMp) : process.env)
  if (first.error || first.status === 0 || process.platform !== 'win32' || !outOfHeap(first)) return first
  console.log('Native build ran out of compiler memory; retrying with compiler parallelism capped at 2 (_CL_=/MP2).')
  return run(['--build', build, '--config', 'Release'], capped(2))
}
const source = 'native/audio-service'
// Options (to reproduce the clean release build): MM_NATIVE_BUILD_DIR or `--build-dir=<dir>` = separate (e.g. fresh)
// build folder, default native/audio-service/build; `--asio-off` = ignore MM_ENABLE_ASIO (release builds keep ASIO off).
const cli = process.argv.slice(2)
const dirArg = cli.find((a) => a.startsWith('--build-dir='))?.slice('--build-dir='.length)
const build = (dirArg ?? process.env.MM_NATIVE_BUILD_DIR ?? '').trim().split(path.sep).join('/') || `${source}/build`
// Fast path: a configured build dir whose CMakeCache is newer than CMakeLists.txt and this script needs no
// reconfigure; CMake regenerates on its own if a CMake file changed. Any failure falls through to the full path.
const newestInput = Math.max(statSync(`${source}/CMakeLists.txt`).mtimeMs, statSync(fileURLToPath(import.meta.url)).mtimeMs)
// The stamp is written only after a successful configure of the main build dir.
const stamp = path.join(build, 'mm-configure.stamp')
// ASIO (DAW-ASIO1): always pass MM_ENABLE_ASIO explicitly so a cached ON never leaks into a default build.
const asio = asioCmakeArgs(cli.includes('--asio-off') ? { ...process.env, MM_ENABLE_ASIO: '' } : process.env, process.platform)
if (asio.error) {
  console.error(asio.error)
  process.exit(1)
}
if (asio.enabled) console.log('ASIO opt-in build (internal only; never publish until planning/legal/ASIO-EXECUTED exists).')
const stampText = asio.args.join('\n')
const configureFresh = existsSync(stamp) && statSync(stamp).mtimeMs >= newestInput && readFileSync(stamp, 'utf8') === stampText
if (configureFresh) {
  const quick = buildRelease()
  if (!quick.error && quick.status === 0) process.exit(0)
  console.log('Quick native build failed; reconfiguring.')
}
// Single-config generators (Linux Makefiles/Ninja) need CMAKE_BUILD_TYPE for the build/Release output folder.
const configured = run(['-S', source, '-B', build, ...(process.platform === 'win32' ? [] : ['-DCMAKE_BUILD_TYPE=Release']), ...asio.args])
const output = `${configured.stdout ?? ''}\n${configured.stderr ?? ''}`
if (configured.status === 0) {
  writeFileSync(stamp, stampText)
  requireSuccess(buildRelease(), 'native build')
} else if (process.platform === 'win32' && /MSB4184/.test(output) && /Microsoft SDKs/.test(output) && /denied/i.test(output)) {
  // MSBuild enumerates per-user SDK folders even when the system Windows SDK is selected.
  // A restricted account can still build everything with the same installed MSVC through Ninja.
  const vswhere = path.join(process.env['ProgramFiles(x86)'] ?? 'C:/Program Files (x86)', 'Microsoft Visual Studio/Installer/vswhere.exe')
  const found = spawnSync(vswhere, ['-latest', '-products', '*', '-requires', 'Microsoft.VisualStudio.Component.VC.Tools.x86.x64', '-property', 'installationPath'], { encoding: 'utf8', windowsHide: true })
  const installation = found.status === 0 ? found.stdout.trim() : ''
  const devCmd = path.join(installation, 'Common7/Tools/VsDevCmd.bat')
  const ninja = path.join(installation, 'Common7/IDE/CommonExtensions/Microsoft/CMake/Ninja/ninja.exe')
  if (!installation || /[&|<>^%"\r\n]/.test(installation) || !existsSync(devCmd) || !existsSync(ninja)) requireSuccess(configured, 'native configure (no installed MSVC/Ninja fallback)')
  console.log('Per-user SDK discovery is restricted; rebuilding all native targets with installed MSVC/Ninja.')
  // Capture setup variables in memory; never print the environment (it may contain credentials).
  const setup = spawnSync(process.env.ComSpec ?? 'cmd.exe', ['/d', '/s', '/c', `""${devCmd}" -no_logo -arch=x64 -host_arch=x64 && set"`], { encoding: 'utf8', windowsHide: true, windowsVerbatimArguments: true, maxBuffer: 8 * 1024 * 1024 })
  if (setup.error || setup.status !== 0) {
    console.error('Could not initialize the installed MSVC environment.')
    if (setup.error) console.error(setup.error.message)
    if (setup.stderr) console.error(setup.stderr.trim())
    process.exit(1)
  }
  const env = { ...process.env }
  for (const line of setup.stdout.split(/\r?\n/)) {
    const at = line.indexOf('=')
    if (at > 0) env[line.slice(0, at)] = line.slice(at + 1)
  }
  for (const key of ['CMAKE_GENERATOR_PLATFORM', 'CMAKE_GENERATOR_TOOLSET', 'CMAKE_GENERATOR_INSTANCE']) delete env[key]
  const ninjaBuild = build === `${source}/build` ? `${source}/build-ninja` : `${build}-ninja`
  requireSuccess(run(['-S', source, '-B', ninjaBuild, '-G', 'Ninja', `-DCMAKE_MAKE_PROGRAM=${ninja}`, '-DCMAKE_BUILD_TYPE=Release', ...asio.args], env), 'MSVC/Ninja configure')
  requireSuccess(run(['--build', ninjaBuild, '--config', 'Release', '--parallel', '4'], env), 'MSVC/Ninja build')
  // Publish the usual development/packaging paths only after every target built successfully.
  const destination = path.join(build, 'Release')
  const binaries = ['mm-audio-service.exe', 'mm-rt-test.exe', 'mm-rec-test.exe', 'mm-dsp-test.exe', 'mm-loudness-test.exe', 'mm-meter-scopes-test.exe', 'mm-midi-test.exe', 'mm-ltc-test.exe', 'mm-plugin-handoff-test.exe', 'mm-pdc-test.exe', 'mm-synth-test.exe', 'mm-sampler-test.exe', 'mm-sample-stream-test.exe', 'mm-sandbox-probe.exe', 'mm-sandbox-test.exe', 'mm-plugin-scanner.exe', 'mm-plugin-host.exe', 'mm-plugin-host-test.exe', 'mm-plugin-group-test.exe','scan-stubs/StubCRASH.vst3', 'scan-stubs/StubHANG.vst3']
  for (const name of binaries) if (!existsSync(path.join(ninjaBuild, 'Release', name))) throw new Error(`Native output missing: ${name}`)
  mkdirSync(path.join(destination, 'scan-stubs'), { recursive: true })
  for (const name of binaries) copyFileSync(path.join(ninjaBuild, 'Release', name), path.join(destination, name))
} else requireSuccess(configured, 'native configure')
