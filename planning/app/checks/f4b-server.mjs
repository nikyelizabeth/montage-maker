// check: oneoff owner=f4b-server retire-after=never
// Tiny local web server for the Browser right-click checks (F4b). Run: node planning/app/checks/f4b-server.mjs
// Serves 127.0.0.1:9355 : / (page with a link, a still GIF, an animated GIF, a video), /still.gif, /animated.gif, /clip.mp4, /next.
// Stop it with Ctrl+C or by calling /quit. Needs the test app started with start.ps1 -Hooks (download code refuses local addresses otherwise).
import http from 'node:http'
import { createReadStream, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'spikes', 'tm')
const files = {
  '/still.gif': [path.join(root, 'gif', 'still.gif'), 'image/gif'],
  '/animated.gif': [path.join(root, 'gif', 'animated.gif'), 'image/gif'],
  '/clip.mp4': [path.join(root, 'videos', 'clip01.mp4'), 'video/mp4'],
  '/photo.png': [path.join(root, 'images', 'photo01.png'), 'image/png']
}
const PAGE = `<!doctype html><title>F4b test page</title><body style="font:20px sans-serif;padding:20px">
<p><a id="lnk" href="/next">Link to the next page</a></p>
<p><img id="still" src="/still.gif" width="200"> <img id="anim" src="/animated.gif" width="200"></p>
<p><img id="photo" src="/photo.png" width="200"></p>
<p><video id="vid" src="/clip.mp4" width="320" controls muted></video></p></body>`

const server = http.createServer((req, res) => {
  const url = (req.url ?? '/').split('?')[0]
  if (url === '/') return void res.writeHead(200, { 'Content-Type': 'text/html' }).end(PAGE)
  if (url === '/next') return void res.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html><title>Next page</title><h1>Next page</h1>')
  if (url === '/quit') {
    res.end('bye')
    return void setTimeout(() => process.exit(0), 100)
  }
  const f = files[url]
  if (!f) return void res.writeHead(404).end()
  const size = statSync(f[0]).size
  const range = /bytes=(\d+)-(\d*)/.exec(req.headers.range ?? '')
  if (range) {
    const start = Number(range[1])
    const end = range[2] ? Number(range[2]) : size - 1
    res.writeHead(206, { 'Content-Type': f[1], 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1, 'Accept-Ranges': 'bytes' })
    return void createReadStream(f[0], { start, end }).pipe(res)
  }
  res.writeHead(200, { 'Content-Type': f[1], 'Content-Length': size, 'Accept-Ranges': 'bytes' })
  createReadStream(f[0]).pipe(res)
})
server.listen(9355, '127.0.0.1', () => console.log('F4b test server on http://127.0.0.1:9355/'))
