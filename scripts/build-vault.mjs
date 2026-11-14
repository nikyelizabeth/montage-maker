// Builds native/vault (mm-vault.exe) with CMake + the installed MSVC. Output: native/vault/build/Release/mm-vault.exe
// Standalone on purpose (no JUCE); not part of scripts/build-native.mjs until the vault ships in the installer.
import { spawnSync } from 'node:child_process'

const run = (args) => {
  const r = spawnSync('cmake', args, { encoding: 'utf8', shell: false, windowsHide: true, maxBuffer: 16 * 1024 * 1024 })
  if (r.stdout) process.stdout.write(r.stdout)
  if (r.stderr) process.stderr.write(r.stderr)
  if (r.error || r.status !== 0) {
    console.error(`cmake ${args[0]} failed${r.error ? `: ${r.error.message}` : ` (exit ${r.status})`}`)
    process.exit(r.status || 1)
  }
}
run(['-S', 'native/vault', '-B', 'native/vault/build'])
run(['--build', 'native/vault/build', '--config', 'Release'])
