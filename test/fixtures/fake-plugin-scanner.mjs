// Test-only stand-in for mm-plugin-scanner.exe (DAW-E2, test/pluginScanRunner.test.ts). Never shipped.
// Behaviour comes from the "plugin" file's first word: ok | crash | hang | malformed | huge | env | exit7.
// `env` also writes this process's environment and argv beside the plugin, so the test can inspect them.
import { readFileSync, writeFileSync } from 'node:fs'

const plugin = process.argv[process.argv.length - 1]
const mode = readFileSync(plugin, 'utf8').trim().split(/\s+/)[0]
const ok = () => process.stdout.write(JSON.stringify({ v: 1, plugins: [{ uid: 'FAKE0001', name: 'Fake Synth', vendor: 'Test', version: '1.0', format: 'VST3', category: 'instrument', layouts: [{ inputs: [], outputs: [2] }] }] }))

switch (mode) {
  case 'ok': ok(); break
  case 'crash': process.exit(-1073741819) // 0xC0000005 access violation, as a crashing plugin would end the scanner
  case 'exit7': process.exit(7)
  case 'hang': setInterval(() => {}, 1 << 30); break
  case 'malformed': process.stdout.write('{"v":1,"plugins":[{"uid":"x","name":"\\u202Eexe.gnp"}]}'); break
  case 'huge': process.stdout.write('x'.repeat(300 * 1024)); break
  case 'env':
    writeFileSync(`${plugin}.env.json`, JSON.stringify({ env: process.env, argv: process.argv }))
    ok()
    break
  default: process.exit(2)
}
