// Read-only toolchain evidence. Never installs tools, opens profiles, or prints environment secrets.
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import os from 'node:os'
const require = createRequire(import.meta.url)
const findings = []
function probe(name, command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: 'utf8', timeout: 10000, windowsHide: true, maxBuffer: 2 * 1024 * 1024, ...options })
  const output = `${result.stdout ?? ''}\n${result.stderr ?? ''}`.trim()
  const ok = !result.error && result.status === 0 && output.length > 0
  findings.push({ name, status: ok ? 'present' : 'missing-or-failed', version: output.split(/\r?\n/).slice(0, 3).join(' | '), error: result.error?.code ?? (ok ? undefined : `exit ${result.status}`) })
}
findings.push({ name: 'host', status: 'present', version: `${process.platform} ${process.arch}; ${os.release()}` })
findings.push({ name: 'Node', status: 'present', version: process.version })
if (process.env.npm_execpath) probe('npm', process.execPath, [process.env.npm_execpath, '--version'])
else if (process.platform === 'win32') probe('npm', process.env.ComSpec ?? 'cmd.exe', ['/d', '/s', '/c', 'npm --version'])
else probe('npm', 'npm', ['--version'])
probe('CMake', 'cmake', ['--version'])
for (const name of ['electron', 'typescript', 'ffmpeg-static', 'ffprobe-static']) {
  try { findings.push({ name: `${name} package`, status: 'present', version: require(`${name}/package.json`).version }) }
  catch { findings.push({ name: `${name} package`, status: 'missing-or-failed', version: '', error: 'run reviewed npm ci in this checkout' }) }
}
try {
  const executable = require('electron')
  probe('Electron runtime', executable, ['-p', 'process.versions.electron'], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } })
} catch { findings.push({ name: 'Electron runtime', status: 'missing-or-failed', version: '', error: 'runtime not installed' }) }
try { probe('FFmpeg binary', require('ffmpeg-static'), ['-version']) }
catch { findings.push({ name: 'FFmpeg binary', status: 'missing-or-failed', version: '', error: 'binary missing' }) }
const juce = 'native/third_party/JUCE/modules/juce_core/system/juce_StandardHeader.h'
if (existsSync(juce)) {
  const source = readFileSync(juce, 'utf8')
  const parts = ['MAJOR', 'MINOR', 'BUILDNUMBER'].map((p) => source.match(new RegExp(`#define\\s+JUCE_${p}_VERSION\\s+(\\d+)`))?.[1])
  const cmake = existsSync('native/third_party/JUCE/CMakeLists.txt') ? readFileSync('native/third_party/JUCE/CMakeLists.txt', 'utf8') : ''
  const version = parts.every(Boolean) ? parts.join('.') : cmake.match(/VERSION\s+(\d+\.\d+\.\d+)/)?.[1] ?? 'vendored; version inspect required'
  findings.push({ name: 'JUCE', status: 'present', version })
} else findings.push({ name: 'JUCE', status: 'missing-or-failed', version: '', error: 'vendored tree missing' })
if (process.platform === 'win32') {
  const vswhere = path.join(process.env['ProgramFiles(x86)'] ?? 'C:/Program Files (x86)', 'Microsoft Visual Studio/Installer/vswhere.exe')
  probe('Visual Studio C++ toolchain installation', vswhere, ['-latest', '-products', '*', '-requires', 'Microsoft.VisualStudio.Component.VC.Tools.x86.x64', '-property', 'installationVersion'])
} else if (process.platform === 'darwin') { probe('Xcode tools', 'xcodebuild', ['-version']); probe('C++ compiler', 'clang++', ['--version']) }
else probe('C++ compiler', 'c++', ['--version'])
// Cached compiler evidence is labelled; an actual native build remains required.
for (const dir of ['native/audio-service/build-ninja/CMakeFiles', 'native/audio-service/build/CMakeFiles']) {
  if (!existsSync(dir)) continue
  for (const version of readdirSync(dir).sort()) {
    const file = path.join(dir, version, 'CMakeCXXCompiler.cmake')
    if (!existsSync(file)) continue
    const source = readFileSync(file, 'utf8')
    const compiler = source.match(/set\(CMAKE_CXX_COMPILER_ID "([^"]+)"\)/)?.[1]
    const compilerVersion = source.match(/set\(CMAKE_CXX_COMPILER_VERSION "([^"]+)"\)/)?.[1]
    if (compilerVersion) findings.push({ name: 'C++ compiler (cached configure evidence)', status: 'present', version: `${compiler} ${compilerVersion}; ${file}` })
  }
}
const missing = findings.filter((f) => f.status !== 'present')
if (process.argv.includes('--json')) console.log(JSON.stringify({ findings, missing: missing.length, note: 'Read-only checks; native build and runtime tests remain required. No installs performed.' }, null, 2))
else {
  for (const item of findings) console.log(`${item.status === 'present' ? 'OK' : 'MISSING'} ${item.name}: ${item.version || item.error}`)
  console.log(`${missing.length} missing/failed checks. No installs performed; this is evidence, not a support guarantee. Native build still required.`)
}
if (missing.length) process.exitCode = 1
