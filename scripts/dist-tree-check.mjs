// Finds npm ffmpeg-static / ffprobe-static executables inside a packaged dist tree (they must not ship;
// the packaged app runs resources/ffmpeg/*.exe). Used by audit-release.mjs and test/distTreeCheck.test.ts.
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const STRAY = /[\\/]node_modules[\\/](ffmpeg-static[\\/](ffmpeg(\.exe)?)$|ffprobe-static[\\/]bin[\\/])/

export function findStrayFfmpeg(distDir) {
  const hits = []
  const walk = (dir) => {
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const e of entries) {
      const p = join(dir, e.name)
      if (e.isDirectory()) {
        if (STRAY.test(p + '/')) {
          // anything under ffprobe-static/bin counts
          hits.push(p)
          continue
        }
        walk(p)
      } else if (STRAY.test(p)) hits.push(p)
    }
  }
  if (existsSync(distDir)) walk(distDir)
  return hits
}
