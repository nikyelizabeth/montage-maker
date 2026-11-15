// Local automation CLI + MCP bridge for Montage Mirage (docs/automation/PROTOCOL.md).
//   npm run mirage -- ping | commands | state | run <id> [--destructive] | screenshot <out.png> | mcp [--scope read|edit]
//   npm run mirage:catalogue            (offline JSON catalogue of every registry command, no running app needed)
// Connects to the app's local named pipe using the session file the app writes while automation is on. Never a network socket.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import net from 'node:net'
import { dirname, join, resolve } from 'node:path'
import { randomUUID } from 'node:crypto'
import { pathToFileURL } from 'node:url'

export function sessionPath(opts = {}) {
  if (opts.session) return resolve(opts.session)
  if (process.env.MM_AUTOMATION_SESSION) return resolve(process.env.MM_AUTOMATION_SESSION)
  const data = process.env.MONTAGE_USER_DATA
  if (!data) throw new Error('Set MONTAGE_USER_DATA (the isolated data folder of the running app) or pass --session <session.json>')
  return join(data, 'automation', 'session.json')
}

export function readSession(opts = {}) {
  const s = JSON.parse(readFileSync(sessionPath(opts), 'utf8'))
  if (s.version !== 1 || typeof s.endpoint !== 'string' || !s.tokens) throw new Error('Unrecognised session file')
  return s
}

/** One request, one reply. `scope`: 'read' | 'edit' picks the token. Resolves to the parsed response object. */
export function call(session, scope, op, fields = {}, timeoutMs = 15000) {
  const token = scope === 'edit' ? session.tokens.edit : session.tokens.read
  const id = randomUUID().slice(0, 12)
  return new Promise((res, rej) => {
    const sock = net.connect(session.endpoint)
    let buf = ''
    const timer = setTimeout(() => (sock.destroy(), rej(new Error('Timed out waiting for the app'))), timeoutMs)
    sock.setEncoding('utf8')
    sock.on('connect', () => sock.write(`${JSON.stringify({ id, token, op, ...fields })}\n`))
    sock.on('data', (c) => {
      buf += c
      const i = buf.indexOf('\n')
      if (i >= 0) {
        clearTimeout(timer)
        sock.destroy()
        res(JSON.parse(buf.slice(0, i)))
      }
    })
    sock.on('error', (e) => (clearTimeout(timer), rej(e)))
  })
}

/** Like `call` but throws on an error reply and returns `result`. */
export async function callOk(session, scope, op, fields) {
  const r = await call(session, scope, op, fields)
  if (!r.ok) throw Object.assign(new Error(`${r.error.code}: ${r.error.message}`), { code: r.error.code })
  return r.result
}

function parseArgs(argv) {
  const o = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--destructive' || a === '--offline') o[a.slice(2)] = true
    else if (a === '--session' || a === '--scope') o[a.slice(2)] = argv[++i]
    else o._.push(a)
  }
  return o
}

// ---- MCP (stdio, newline-delimited JSON-RPC 2.0) -------------------------------------------------------------------------------

const TOOLS = [
  { name: 'mirage_list_commands', description: 'List every Montage Mirage command with id, label, scope (read/edit/destructive) and whether automation may run it.', inputSchema: { type: 'object', properties: {}, additionalProperties: false } },
  { name: 'mirage_state', description: 'Read plain app facts (locked, version, focus). Refused while the app is locked.', inputSchema: { type: 'object', properties: {}, additionalProperties: false } },
  {
    name: 'mirage_run_command',
    description: 'Run one command by id in the app. Needs the edit scope for edit commands; destructive commands also need destructive: true.',
    inputSchema: { type: 'object', properties: { command: { type: 'string' }, destructive: { type: 'boolean' } }, required: ['command'], additionalProperties: false }
  },
  { name: 'mirage_screenshot', description: 'Capture the editor window as a PNG.', inputSchema: { type: 'object', properties: {}, additionalProperties: false } }
]

export async function mcpDispatch(session, scope, msg) {
  const reply = (result) => ({ jsonrpc: '2.0', id: msg.id, result })
  const text = (v) => ({ content: [{ type: 'text', text: typeof v === 'string' ? v : JSON.stringify(v) }] })
  try {
    switch (msg.method) {
      case 'initialize':
        return reply({ protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'montage-mirage-automation', version: '1' } })
      case 'tools/list':
        return reply({ tools: TOOLS })
      case 'tools/call': {
        const { name, arguments: a = {} } = msg.params ?? {}
        if (name === 'mirage_list_commands') return reply(text(await callOk(session, scope, 'list')))
        if (name === 'mirage_state') return reply(text(await callOk(session, scope, 'state')))
        if (name === 'mirage_screenshot') {
          const r = await callOk(session, scope, 'screenshot')
          return reply({ content: [{ type: 'image', data: r.base64, mimeType: r.mime }] })
        }
        if (name === 'mirage_run_command') return reply(text(await callOk(session, scope, 'run', { command: String(a.command ?? ''), ...(a.destructive === true ? { destructive: true } : {}) })))
        return { jsonrpc: '2.0', id: msg.id, error: { code: -32602, message: 'Unknown tool' } }
      }
      default:
        if (msg.id === undefined) return null // notification
        return { jsonrpc: '2.0', id: msg.id, error: { code: -32601, message: 'Method not found' } }
    }
  } catch (e) {
    // Tool failures are reported as tool results so the agent can read the code (forbidden-scope, locked, ...).
    return reply({ isError: true, content: [{ type: 'text', text: String(e.message) }] })
  }
}

async function runMcp(opts) {
  const scope = opts.scope === 'edit' ? 'edit' : 'read'
  let buf = ''
  process.stdin.setEncoding('utf8')
  process.stdin.on('data', (c) => {
    buf += c
    let i
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim()
      buf = buf.slice(i + 1)
      if (!line) continue
      let msg
      try {
        msg = JSON.parse(line)
      } catch {
        continue
      }
      // Read the session on every call so a restarted app (new tokens) keeps working.
      Promise.resolve()
        .then(() => mcpDispatch(readSession(opts), scope, msg))
        .catch((e) => ({ jsonrpc: '2.0', id: msg.id, result: { isError: true, content: [{ type: 'text', text: String(e.message) }] } }))
        .then((r) => r && process.stdout.write(`${JSON.stringify(r)}\n`))
    }
  })
  await new Promise((r) => process.stdin.on('end', r))
}

// ---- CLI ---------------------------------------------------------------------------------------------------------------------

async function main(argv) {
  const o = parseArgs(argv)
  const cmd = o._[0]
  if (cmd === 'commands' && o.offline) {
    // Needs the TypeScript loader: `npm run mirage:catalogue`.
    const { commandCatalogue } = await import(new URL('../src/shared/automation/commandMeta.ts', import.meta.url).href)
    console.log(JSON.stringify(commandCatalogue(), null, 2))
    return 0
  }
  if (cmd === 'mcp') {
    await runMcp(o)
    return 0
  }
  const session = readSession(o)
  switch (cmd) {
    case 'ping':
      console.log(JSON.stringify(await callOk(session, 'read', 'ping')))
      return 0
    case 'commands':
    case 'list':
      console.log(JSON.stringify((await callOk(session, 'read', 'list')).commands, null, 2))
      return 0
    case 'state':
      console.log(JSON.stringify(await callOk(session, 'read', 'state')))
      return 0
    case 'run': {
      if (!o._[1]) throw new Error('Usage: run <command id> [--destructive]')
      console.log(JSON.stringify(await callOk(session, 'edit', 'run', { command: o._[1], ...(o.destructive ? { destructive: true } : {}) })))
      return 0
    }
    case 'screenshot': {
      if (!o._[1]) throw new Error('Usage: screenshot <out.png>')
      const r = await callOk(session, 'read', 'screenshot')
      mkdirSync(dirname(resolve(o._[1])), { recursive: true })
      writeFileSync(resolve(o._[1]), Buffer.from(r.base64, 'base64'))
      console.log(resolve(o._[1]))
      return 0
    }
    default:
      console.error('Usage: mirage-cli ping | commands | state | run <id> [--destructive] | screenshot <out.png> | mcp [--scope read|edit]   (options: --session <file>)')
      return 2
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main(process.argv.slice(2)).then(
    (c) => process.exit(c),
    (e) => {
      console.error(String(e.message ?? e))
      process.exit(1)
    }
  )
}
