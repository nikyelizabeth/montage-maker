// check: oneoff owner=ai-l7b-dummy retire-after=never
// Loopback dummy OpenAI-compatible endpoint for the L7b in-app check. Logs every request it receives to hits.txt next to this file.
import http from 'node:http'
import { appendFileSync } from 'node:fs'
const log = new URL('./ai-l7b-hits.txt', import.meta.url)
http
  .createServer((req, res) => {
    let b = ''
    req.on('data', (d) => (b += d))
    req.on('end', () => {
      appendFileSync(log, `${req.method} ${req.url} ${b.length}\n`)
      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify({ choices: [{ message: { content: 'dummy answer' } }] }))
    })
  })
  .listen(18777, '127.0.0.1')
setTimeout(() => process.exit(0), 20 * 60 * 1000)
