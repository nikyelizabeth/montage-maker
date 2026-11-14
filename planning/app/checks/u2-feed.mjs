// check: oneoff owner=u2-feed retire-after=never
// Local update feed for in-app update checks: node planning/app/checks/u2-feed.mjs [port]
// Serves preview.yml and a dummy "installer" (random bytes, correct sha512) on 127.0.0.1 only. Nothing leaves the machine.
import { createServer } from 'node:http'
import { createHash, randomBytes } from 'node:crypto'

const port = Number(process.argv[2] ?? 9444)
const version = '1.6.0-preview.1'
const file = `MM-Dev-Setup-${version}.exe`
const body = randomBytes(3 * 1024 * 1024)
const sha = createHash('sha512').update(body).digest('base64')
const yml = `version: ${version}
files:
  - url: ${file}
    sha512: ${sha}
    size: ${body.length}
path: ${file}
sha512: ${sha}
releaseDate: '2026-11-03T12:00:00.000Z'
releaseName: Test feed ${version}
releaseNotes: |
  Local test release for the save-before-update checks.
  Nothing here is a real installer.
`
createServer((req, res) => {
  const url = (req.url ?? '').split('?')[0]
  if (url.endsWith('/preview.yml')) {
    res.writeHead(200, { 'content-type': 'text/yaml' })
    res.end(yml)
  } else if (url.endsWith(`/${file}`)) {
    // Slow enough to see the progress bar.
    res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': body.length })
    let off = 0
    const t = setInterval(() => {
      if (off >= body.length) { clearInterval(t); res.end(); return }
      res.write(body.subarray(off, off + 256 * 1024))
      off += 256 * 1024
    }, 150)
    res.on('close', () => clearInterval(t))
  } else {
    res.writeHead(404)
    res.end()
  }
}).listen(port, '127.0.0.1', () => console.log(`feed on http://127.0.0.1:${port}/`))
