// check: oneoff owner=ux-blank-probe retire-after=never
import { startFresh } from './lib/fresh.mjs'
let app
try {
  app = await startFresh({ port: 9373 })
  const t = (await (await fetch('http://127.0.0.1:9373/json')).json()).find((x) => x.type === 'page' && x.url.startsWith('file:') && !x.url.includes('#text-worker'))
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  let id = 0
  const log = []
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data)
    if (m.method === 'Runtime.exceptionThrown') log.push('EXC ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 700))
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') log.push('CONSOLE ' + m.params.args.map((a) => a.description ?? a.value).join(' ').slice(0, 700))
  }
  await new Promise((r) => (ws.onopen = r))
  const send = (method, params = {}) => ws.send(JSON.stringify({ id: ++id, method, params }))
  send('Runtime.enable'); send('Page.enable'); send('Page.reload')
  await new Promise((r) => setTimeout(r, 5000))
  console.log(log.slice(0, 6).join('\n') || 'no errors captured')
  ws.close()
} catch (e) { console.log('err', String(e?.stack ?? e)) } finally { await app?.stop(); process.exit(0) }
