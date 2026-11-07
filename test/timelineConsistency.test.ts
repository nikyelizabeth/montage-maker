import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

/**
 * UX-shared-timeline-visuals cp5: any renderer component that draws a timeline ruler must use the shared primitives in
 * src/shared/timelineVisuals.ts instead of its own ruler height or tick steps. Live/Capture timelines are added to
 * SHARED_USERS when they exist.
 */
const ROOT = join(process.cwd(), 'src', 'renderer', 'src')
const SHARED_USERS = ['components/TimelineView.tsx', 'components/music/Arrangement.tsx']

function walk(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (/\.tsx?$/.test(n)) out.push(p)
  }
  return out
}

test('timeline components import the shared timeline visuals', () => {
  for (const f of SHARED_USERS) {
    const src = readFileSync(join(ROOT, f), 'utf8')
    assert.match(src, /shared\/timelineVisuals/, `${f} must import shared/timelineVisuals`)
  }
})

test('no renderer file redefines the shared ruler constants', () => {
  for (const f of walk(ROOT)) {
    const src = readFileSync(f, 'utf8')
    assert.doesNotMatch(src, /\bconst\s+RULER_H\s*=/, `${f} redefines RULER_H; import it from shared/timelineVisuals`)
    assert.doesNotMatch(src, /\bconst\s+TICK_STEPS\s*=/, `${f} redefines TICK_STEPS; import it from shared/timelineVisuals`)
  }
})
