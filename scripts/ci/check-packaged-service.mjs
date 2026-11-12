// PQ-5: platform-aware check that a packaged (unpacked) app contains the native audio service.
// Usage: node scripts/ci/check-packaged-service.mjs <platform: win32|linux> <resourcesDir>
//   linux: dist/linux-unpacked/resources   win32: dist/win-unpacked/resources
// Exits 1 and names the missing files. Does not replace release-auto.ps1's own packaged checks (Windows).
import { execFileSync } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** Files that must exist under <resources>/ for the platform's package. */
export function expectedServiceFiles(platform) {
  if (platform === 'win32') {
    return ['audio-service/mm-audio-service.exe', 'audio-service/mm-plugin-scanner.exe', 'audio-service/mm-plugin-host.exe']
  }
  // Linux also ships the self-built FFmpeg (owner option A: same pinned source, GPL corresponding-source archive).
  if (platform === 'linux' || platform === 'darwin') return ['audio-service/mm-audio-service', 'ffmpeg/ffmpeg', 'ffmpeg/ffprobe']
  throw new Error(`unsupported platform: ${platform}`)
}

/** Runs `<binary> -version` and returns its stdout ('' when it cannot run). */
function defaultVersionOf(binary) {
  try {
    return execFileSync(binary, ['-version'], { encoding: 'utf8', timeout: 20000 })
  } catch {
    return ''
  }
}

/**
 * Returns the list of problems (empty = ok). `fsApi` and `versionOf` are injectable for tests.
 * Linux ffmpeg/ffprobe must run and identify as the self-build ('montage-mirage'), never a distro or ffmpeg-static binary.
 */
export function checkPackagedService(platform, resourcesDir, fsApi = { existsSync, statSync }, versionOf = defaultVersionOf) {
  const problems = []
  for (const rel of expectedServiceFiles(platform)) {
    const full = path.join(resourcesDir, rel)
    if (!fsApi.existsSync(full)) problems.push(`missing ${rel}`)
    else if (fsApi.statSync(full).size === 0) problems.push(`empty ${rel}`)
    else if (platform !== 'win32' && (fsApi.statSync(full).mode & 0o111) === 0) problems.push(`not executable ${rel}`)
    else if (platform !== 'win32' && rel.startsWith('ffmpeg/') && !/montage-mirage/i.test(versionOf(full))) {
      problems.push(`${rel} -version lacks 'montage-mirage' (not the self-built FFmpeg)`)
    }
  }
  return problems
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [platform, dir] = process.argv.slice(2)
  if (!platform || !dir) {
    console.error('usage: check-packaged-service.mjs <win32|linux> <resourcesDir>')
    process.exit(2)
  }
  const problems = checkPackagedService(platform, dir)
  if (problems.length) {
    console.error(`packaged service check FAILED (${platform}): ${problems.join('; ')}`)
    process.exit(1)
  }
  console.log(`packaged service check ok (${platform})`)
}
