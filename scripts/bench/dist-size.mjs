// Reports installer / zip / unpacked sizes of the dev build in dist-dev (run after `npm run dist`).
import { readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const dir = 'dist-dev'
const walk = (d) => readdirSync(d, { withFileTypes: true }).reduce((n, e) => {
  const p = join(d, e.name)
  return n + (e.isDirectory() ? walk(p) : statSync(p).size)
}, 0)

const out = { files: {}, unpackedBytes: walk(join(dir, 'win-unpacked')) }
for (const f of readdirSync(dir)) {
  if (/\.(exe|zip)$/.test(f) && !/__uninstaller/.test(f)) out.files[f] = statSync(join(dir, f)).size
}
console.log(JSON.stringify(out, null, 2))
