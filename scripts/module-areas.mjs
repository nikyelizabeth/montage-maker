// Shared, deterministic inventory for boundary diagnostics and docs/MAP.md.
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'

export const areas = [
  { id: 'core', root: 'src/shared', owner: 'Shared model/contract maintainers', entry: 'types.ts, commands.ts, music/model.ts, vor/registry.ts' },
  { id: 'services', root: 'src/main', owner: 'Main-process service/security maintainers', entry: 'index.ts, projects.ts, audioService.ts, render.ts, ipcGuard.ts' },
  { id: 'bridge', root: 'src/preload', owner: 'IPC bridge maintainers', entry: 'index.ts' },
  { id: 'ui', root: 'src/renderer', owner: 'Studio UI maintainers', entry: 'src/App.tsx, src/store, src/components, src/preview' },
  { id: 'audio', root: 'native/audio-service', owner: 'Native real-time audio maintainers', entry: 'src/Main.cpp, src/RtEngine.h, README.md' },
  { id: 'tools', root: 'scripts', owner: 'Build/release tooling maintainers', entry: 'build-native.mjs, dist.mjs, check-boundaries.mjs, docs-map.mjs' },
  { id: 'tests', root: 'test', owner: 'Feature owners and QA maintainers', entry: 'ts-hooks.mjs, *.test.ts, native/*.test.ts' }
]
const skip = new Set(['node_modules', 'build', 'build-ninja', 'build-as', 'out', 'dist', '.git', 'third_party'])
export const slash = (s) => s.split(path.sep).join('/')
export function inventory(root = process.cwd()) {
  const files = []
  function walk(relative) {
    let entries
    try { entries = readdirSync(path.join(root, relative), { withFileTypes: true }) } catch (e) { if (e.code === 'ENOENT') return; throw e }
    for (const entry of entries.sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
      if (entry.isSymbolicLink() || skip.has(entry.name)) continue
      const name = slash(path.join(relative, entry.name))
      if (entry.isDirectory()) walk(name)
      else if (/\.(?:[cm]?[jt]sx?|h|hpp|cpp|md)$/.test(entry.name) || entry.name === 'CMakeLists.txt') files.push(name)
    }
  }
  for (const area of areas) walk(area.root)
  return files.sort()
}
export const areaOf = (file) => areas.find((a) => file === a.root || file.startsWith(a.root + '/'))
export function digest(root, files) {
  const hash = createHash('sha256')
  for (const file of files) hash.update(file + '\0').update(readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n')).update('\0')
  return hash.digest('hex')
}
