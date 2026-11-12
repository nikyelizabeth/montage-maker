/**
 * FC3: refuse new conversion helpers outside the contract module (timebase.ts).
 * Scans src/ for local function/const declarations that redefine the conversion surface.
 */
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import test from 'node:test'

const ROOT = join(process.cwd(), 'src')
const ALLOW = new Set([
  join('shared', 'music', 'timebase.ts'),
])

const FORBIDDEN = [
  /^\s*(?:export\s+)?(?:async\s+)?function\s+(samplesToFrames|framesToSamples|secondsToSamples|secondsToFrames|framesToSeconds|musicSampleToVideoFrame|videoFrameToMusicSample|resolveAnchorToSample|resolveAnchorToSeconds)\b/m,
  /^\s*(?:export\s+)?const\s+(samplesToFrames|framesToSamples|secondsToSamples|secondsToFrames|framesToSeconds|musicSampleToVideoFrame|videoFrameToMusicSample)\s*=/m,
]

function walk(dir: string, out: string[]): void {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist') continue
    const p = join(dir, name)
    const st = statSync(p)
    if (st.isDirectory()) walk(p, out)
    else if (/\.(ts|tsx|mjs|js)$/.test(name)) out.push(p)
  }
}

test('no new time-conversion helpers outside src/shared/music/timebase.ts', () => {
  const files: string[] = []
  walk(ROOT, files)
  const offenders: string[] = []
  for (const file of files) {
    const rel = relative(ROOT, file).replace(/\\/g, '/')
    const allowKey = rel.split('/').join('\\') === join('shared', 'music', 'timebase.ts') || rel === 'shared/music/timebase.ts'
    if (allowKey || ALLOW.has(join(...rel.split('/')))) continue
    const src = readFileSync(file, 'utf8')
    for (const re of FORBIDDEN) {
      if (re.test(src)) offenders.push(`${rel} matches ${re.source.slice(0, 60)}…`)
    }
  }
  assert.deepEqual(offenders, [], offenders.join('\n'))
})
