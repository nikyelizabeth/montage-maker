// check: oneoff owner=t40-measure retire-after=never
// Usage: node planning/app/checks/t40-measure.mjs <folder> [more folders...]
// Counts files and total bytes per top-level subfolder (recursive) and lists the newest mtime of each group.
import { readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

function walk(dir, acc) {
  let entries = []
  try { entries = readdirSync(dir, { withFileTypes: true }) } catch { return }
  for (const e of entries) {
    const p = join(dir, e.name)
    if (e.isDirectory()) walk(p, acc)
    else { try { const s = statSync(p); acc.files++; acc.bytes += s.size; acc.newest = Math.max(acc.newest, s.mtimeMs); acc.oldest = Math.min(acc.oldest, s.mtimeMs) } catch {} }
  }
}
for (const root of process.argv.slice(2)) {
  const total = { files: 0, bytes: 0, newest: 0, oldest: Infinity }
  const groups = {}
  let top = []
  try { top = readdirSync(root, { withFileTypes: true }) } catch { console.log(root, 'MISSING'); continue }
  for (const e of top) {
    const acc = { files: 0, bytes: 0, newest: 0, oldest: Infinity }
    if (e.isDirectory()) walk(join(root, e.name), acc)
    else { try { const s = statSync(join(root, e.name)); acc.files = 1; acc.bytes = s.size; acc.newest = acc.oldest = s.mtimeMs } catch {} }
    groups[e.name + (e.isDirectory() ? '/' : '')] = { files: acc.files, bytes: acc.bytes, oldest: acc.files ? new Date(acc.oldest).toISOString() : null, newest: acc.files ? new Date(acc.newest).toISOString() : null }
    total.files += acc.files; total.bytes += acc.bytes
  }
  console.log(root, JSON.stringify({ total: { files: total.files, bytes: total.bytes }, groups }, null, 1))
}
