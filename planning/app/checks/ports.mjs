// check: oneoff owner=ports retire-after=never
// Usage: node planning/app/checks/ports.mjs  — lists live test processes started by `start.ps1 -Profiles` (random DevTools ports).
// Prints one line per process: port, data folder, and the page titles/urls of its targets.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import os from 'node:os'
const base = join(os.tmpdir(), 'mm-c')
const found = []
const walk = (d, depth) => {
  let names = []
  try { names = readdirSync(d) } catch { return }
  for (const n of names) {
    const p = join(d, n)
    if (n === 'DevToolsActivePort') found.push(p)
    else if (depth > 0) { try { if (statSync(p).isDirectory()) walk(p, depth - 1) } catch {} }
  }
}
walk(base, 3)
for (const f of found) {
  const port = Number(readFileSync(f, 'utf8').split(/\r?\n/)[0])
  try {
    const t = await (await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(1500) })).json()
    console.log(port, f.replace(base, ''), t.filter((x) => x.type === 'page').map((x) => `${x.title}|${x.url.slice(0, 60)}`).join(' ; '))
  } catch { /* stale */ }
}
