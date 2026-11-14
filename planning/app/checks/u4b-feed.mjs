// check: oneoff owner=u4b-feed retire-after=never
// Static update feed for the installed-update test:  node planning/app/checks/u4b-feed.mjs [port]
// Serves %TEMP%\mm-u4b\dist-<X>\ on 127.0.0.1 only, where X is the first letter in %TEMP%\mm-u4b\feed-mode.txt
// (B = the 1.5.99-preview.1 build, C = the 1.5.99-beta.1 build, anything else / missing = nothing published, 404).
// The mode is re-read on every request, so the test script switches it without restarting the server.
// preview.yml is generated here from the installer (sha512 + size) if the build did not write one. Nothing leaves the machine.
import { createServer } from 'node:http'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync, createReadStream } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const port = Number(process.argv[2] ?? 9455)
const root = path.join(tmpdir(), 'mm-u4b')
const mode = () => (existsSync(path.join(root, 'feed-mode.txt')) ? readFileSync(path.join(root, 'feed-mode.txt'), 'utf8').trim().slice(0, 1) : '')
const exeOf = (dir) => readdirSync(dir).find((f) => /^Montage-Maker-Setup-.*\.exe$/.test(f))
const ymlFor = (dir) => {
  const exe = exeOf(dir)
  const version = exe.replace(/^Montage-Maker-Setup-/, '').replace(/\.exe$/, '')
  const buf = readFileSync(path.join(dir, exe))
  const sha = createHash('sha512').update(buf).digest('base64')
  return `version: ${version}\nfiles:\n  - url: ${exe}\n    sha512: ${sha}\n    size: ${buf.length}\npath: ${exe}\nsha512: ${sha}\nreleaseDate: '2026-11-03T12:00:00.000Z'\nreleaseNotes: |\n  Test release ${version} (installed-update check). Nothing here is real.\n`
}
createServer((req, res) => {
  const m = mode()
  const dir = path.join(root, `dist-${m}`)
  const name = decodeURIComponent((req.url ?? '').split('?')[0].replace(/^\/+/, ''))
  if (!m || !existsSync(dir) || name.includes('..') || name.includes('/')) { res.writeHead(404); res.end(); return }
  if (name === 'preview.yml') { res.writeHead(200, { 'content-type': 'text/yaml' }); res.end(ymlFor(dir)); return }
  const file = path.join(dir, name)
  if (existsSync(file) && statSync(file).isFile() && (name.endsWith('.exe') || name.endsWith('.blockmap'))) {
    // Slow enough that "downloading" can be seen and a blocker can appear meanwhile.
    res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': statSync(file).size })
    createReadStream(file, { highWaterMark: 512 * 1024 }).pipe(res)
    return
  }
  res.writeHead(404)
  res.end()
}).listen(port, '127.0.0.1', () => console.log(`feed on http://127.0.0.1:${port}/ (mode file: ${path.join(root, 'feed-mode.txt')})`))
