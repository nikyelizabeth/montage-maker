// Builds native/audio-service (JUCE) with CMake + the installed MSVC. Output: native/audio-service/build/Release/mm-audio-service.exe
import { spawnSync } from 'node:child_process'

const run = (args) => {
  const r = spawnSync('cmake', args, { stdio: 'inherit', shell: false })
  if (r.error || r.status !== 0) {
    console.error(`cmake ${args.join(' ')} failed${r.error ? `: ${r.error.message}` : ` (exit ${r.status})`}`)
    process.exit(r.status || 1)
  }
}
run(['-S', 'native/audio-service', '-B', 'native/audio-service/build'])
run(['--build', 'native/audio-service/build', '--config', 'Release'])
