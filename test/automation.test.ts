import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import net from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { COMMANDS } from '../src/shared/commands'
import { commandCatalogue, scopeAllows, scopeFor } from '../src/shared/automation/commandMeta'
import { MAX_LINE_BYTES, parseRequest, RateLimiter } from '../src/shared/automation/protocol'
import { handleRequest, sendToEditor, type AuditEntry, type HandlerDeps } from '../src/main/automation/handler'
import { aclTrusteesOk, AuditLog, startAutomationServer, system32, type RunningServer } from '../src/main/automation/server'

const TOKENS = { read: 'r'.repeat(64), edit: 'e'.repeat(64) }

function deps(over: Partial<HandlerDeps> = {}): { d: HandlerDeps; ran: string[]; audit: AuditEntry[] } {
  const ran: string[] = []
  const audit: AuditEntry[] = []
  const d: HandlerDeps = {
    tokens: TOKENS,
    enabled: () => true,
    locked: () => false,
    decoy: () => false,
    protectedVisible: () => false,
    dispatch: (id) => (ran.push(id), true),
    screenshot: async () => 'UE5H',
    facts: () => ({ version: 'test' }),
    audit: (e) => audit.push(e),
    now: () => 0,
    ...over
  }
  return { d, ran, audit }
}
const req = (o: Record<string, unknown>) => {
  const p = parseRequest(JSON.stringify({ id: '1', token: TOKENS.edit, ...o }))
  assert.ok(p.ok, 'request parses')
  return p.request
}

test('every registry command has automation metadata with an id, label, params schema and scope', () => {
  const cat = commandCatalogue()
  assert.equal(cat.length, COMMANDS.length)
  assert.deepEqual(cat.map((m) => m.id), COMMANDS.map((c) => c.id))
  for (const m of cat) {
    assert.ok(m.id && m.label, m.id)
    assert.ok(['read', 'edit', 'destructive'].includes(m.scope), m.id)
    assert.equal(m.params.type, 'object')
    assert.equal(m.params.additionalProperties, false)
    assert.ok(Array.isArray(m.needs))
  }
})

test('keys, passwords, exports and network commands are not exposed; deletes are destructive', () => {
  const by = Object.fromEntries(commandCatalogue().map((m) => [m.id, m]))
  for (const id of ['project.recovery', 'project.protect', 'project.removePassword', 'project.changePassword', 'file.saveUnencrypted', 'file.export', 'music.exportWav', 'security.signOut', 'profile.open', 'file.sendTimeline']) {
    assert.equal(by[id]?.exposed, false, id)
  }
  assert.equal(by['timeline.rippleDelete']?.scope, 'destructive')
  assert.equal(by['music.deleteClips']?.scope, 'destructive')
  assert.equal(by['playback.stop']?.scope, 'read')
  assert.equal(by['timeline.split']?.scope, 'edit')
  assert.equal(scopeFor({ id: 'x.y', category: 'Edit' }), 'edit')
  assert.ok(scopeAllows('edit', 'edit') && !scopeAllows('read', 'edit') && scopeAllows('read', 'read'))
})

test('parseRequest rejects malformed, oversize, unknown-field and param-carrying requests', () => {
  assert.equal(parseRequest('nope').ok, false)
  assert.equal(parseRequest('[]').ok, false)
  assert.equal(parseRequest(JSON.stringify({ id: '1', token: 't', op: 'ping', extra: 1 })).ok, false)
  assert.equal(parseRequest(JSON.stringify({ id: '1', token: 't', op: 'launch' })).ok, false)
  assert.equal(parseRequest(JSON.stringify({ id: '1', token: 't', op: 'run' })).ok, false)
  assert.equal(parseRequest(JSON.stringify({ id: '1', token: 't', op: 'run', command: '../etc' })).ok, false)
  assert.equal(parseRequest(JSON.stringify({ id: '1', token: 't', op: 'run', command: 'edit.undo', params: { a: 1 } })).ok, false)
  const big = parseRequest(JSON.stringify({ id: '1', token: 't', op: 'ping', pad: 'x'.repeat(MAX_LINE_BYTES) }))
  assert.ok(!big.ok && big.code === 'too-large')
  const missingToken = parseRequest(JSON.stringify({ id: '1', op: 'ping' }))
  assert.ok(!missingToken.ok && missingToken.code === 'unauthorized')
  assert.equal(parseRequest(JSON.stringify({ id: '1', token: 't', op: 'run', command: 'edit.undo' })).ok, true)
})

test('rate limiter allows the quota per second then recovers', () => {
  const l = new RateLimiter(3)
  assert.deepEqual([0, 1, 2, 3].map((t) => l.allow(t)), [true, true, true, false])
  assert.equal(l.allow(1001), true)
})

test('handler: off, bad token, scopes, destructive flag, hidden ids, unknown ids', async () => {
  const off = deps({ enabled: () => false })
  assert.equal((await handleRequest(req({ op: 'ping' }), off.d)).ok, false)

  const { d, ran, audit } = deps()
  const bad = await handleRequest(req({ op: 'ping', token: 'x'.repeat(64) }), d)
  assert.ok(!bad.ok && bad.error.code === 'unauthorized')

  const readTok = TOKENS.read
  const noEdit = await handleRequest(req({ op: 'run', command: 'timeline.split', token: readTok }), d)
  assert.ok(!noEdit.ok && noEdit.error.code === 'forbidden-scope')
  const readRun = await handleRequest(req({ op: 'run', command: 'playback.stop', token: readTok }), d)
  assert.ok(readRun.ok)

  const nodestr = await handleRequest(req({ op: 'run', command: 'timeline.rippleDelete' }), d)
  assert.ok(!nodestr.ok && nodestr.error.code === 'destructive-flag-required')
  const yesdestr = await handleRequest(req({ op: 'run', command: 'timeline.rippleDelete', destructive: true }), d)
  assert.ok(yesdestr.ok)

  const hidden = await handleRequest(req({ op: 'run', command: 'project.recovery', destructive: true }), d)
  assert.ok(!hidden.ok && hidden.error.code === 'command-not-exposed')
  const unknown = await handleRequest(req({ op: 'run', command: 'no.suchThing' }), d)
  assert.ok(!unknown.ok && unknown.error.code === 'unknown-command')

  assert.deepEqual(ran, ['playback.stop', 'timeline.rippleDelete'])
  assert.equal(audit.length, 7, 'one audit entry per call')
  assert.ok(audit.every((e) => !JSON.stringify(e).includes(TOKENS.edit)), 'no token in the audit log')
})

test('handler: locked refuses run/state/screenshot; decoy runs and captures nothing', async () => {
  const locked = deps({ locked: () => true })
  for (const op of ['state', 'screenshot'] as const) {
    const r = await handleRequest(req({ op }), locked.d)
    assert.ok(!r.ok && r.error.code === 'locked', op)
  }
  const run = await handleRequest(req({ op: 'run', command: 'timeline.split' }), locked.d)
  assert.ok(!run.ok && run.error.code === 'locked')
  assert.deepEqual(locked.ran, [])

  let shots = 0
  const decoy = deps({ decoy: () => true, screenshot: async () => (shots++, 'x') })
  const r = await handleRequest(req({ op: 'run', command: 'timeline.split' }), decoy.d)
  assert.ok(r.ok)
  await handleRequest(req({ op: 'screenshot' }), decoy.d)
  assert.deepEqual(decoy.ran, [])
  assert.equal(shots, 0)
})

const keys = (r: { ok: boolean; result?: unknown; error?: { code: string } }): string =>
  JSON.stringify(r.ok ? ['ok', ...Object.keys(r.result as object).sort()] : ['err', r.error?.code])

test('decoy: every op answers with the same shape as a normal session while nothing runs or is captured', async () => {
  let shots = 0
  const normal = deps({ facts: () => ({ version: 'v', focused: true }) })
  const decoy = deps({ decoy: () => true, facts: () => ({ version: 'v', focused: true }), screenshot: async () => (shots++, 'REAL') })
  const calls: Record<string, unknown>[] = [
    { op: 'ping' },
    { op: 'list' },
    { op: 'state' },
    { op: 'screenshot' },
    { op: 'run', command: 'timeline.split' },
    { op: 'run', command: 'timeline.rippleDelete' },
    { op: 'run', command: 'timeline.rippleDelete', destructive: true },
    { op: 'run', command: 'project.recovery', destructive: true },
    { op: 'run', command: 'no.suchThing' },
    { op: 'run', command: 'timeline.split', token: TOKENS.read }
  ]
  for (const c of calls) {
    const a = (await handleRequest(req(c), normal.d)) as never
    const b = (await handleRequest(req(c), decoy.d)) as never
    assert.equal(keys(b), keys(a), JSON.stringify(c))
  }
  const list = (await handleRequest(req({ op: 'list' }), decoy.d)) as { result: { commands: unknown[] } }
  assert.ok(list.result.commands.length > 100, 'real list')
  const state = (await handleRequest(req({ op: 'state' }), decoy.d)) as { result: { focused: boolean } }
  assert.equal(state.result.focused, false, 'neutral state')
  assert.deepEqual(decoy.ran, [], 'decoy dispatches nothing')
  assert.equal(shots, 0, 'decoy captures nothing')
})

test('handler: screenshot is refused when protected content may be visible, and nothing is captured', async () => {
  let shots = 0
  const { d } = deps({ protectedVisible: () => true, screenshot: async () => (shots++, 'x') })
  const r = await handleRequest(req({ op: 'screenshot' }), d)
  assert.ok(!r.ok && r.error.code === 'disabled')
  assert.equal(shots, 0)
  const open = deps({ screenshot: async () => (shots++, 'x') })
  assert.equal((await handleRequest(req({ op: 'screenshot' }), open.d)).ok, true)
  assert.equal(shots, 1)
})

test('handler: the real context applies — a project-writable command is refused for a locked project', async () => {
  const id = COMMANDS.find((c) => c.needs?.includes('project-writable') && commandCatalogue().find((m) => m.id === c.id)?.exposed)?.id
  assert.ok(id, 'an exposed project-writable command exists')
  const free = deps({ context: () => ({ projectLocked: false }) })
  const locked = deps({ context: () => ({ projectLocked: true }) })
  const a = await handleRequest(req({ op: 'run', command: id, destructive: true }), free.d)
  const b = await handleRequest(req({ op: 'run', command: id, destructive: true }), locked.d)
  assert.ok(a.ok, 'runs when writable')
  assert.ok(!b.ok && b.error.code === 'disabled')
  assert.deepEqual(locked.ran, [])
})

test('allow-list: the exposed set equals the reviewed snapshot; browser, plugin, record and capture stay held; privateToggle is destructive', () => {
  const snap = JSON.parse(readFileSync(fileURLToPath(new URL('../docs/automation/exposed-commands.json', import.meta.url)), 'utf8')) as { _note?: string; exposed: string[] }
  // _note is the reviewed-allow-list explanation; regenerating this file must keep it (not only the exposed array).
  assert.equal(typeof snap._note, 'string')
  assert.match(String(snap._note), /NOT exposed unless/i, 'docs/automation/exposed-commands.json must keep its _note explaining reviewer gate')
  const exposed = commandCatalogue().filter((m) => m.exposed).map((m) => m.id)
  assert.deepEqual(exposed, snap.exposed, 'a new or re-classified registry id must be reviewed and added to docs/automation/exposed-commands.json')
  const by = Object.fromEntries(commandCatalogue().map((m) => [m.id, m]))
  for (const id of ['file.newBrowserWindow', 'browser.newPrivateWindow', 'browser.history', 'music.record', 'player.captureFrame', 'music.insertPlugin', 'music.pluginRelink', 'music.pluginSavePreset', 'music.pluginLoadPreset', 'security.open', 'prefs.open']) {
    assert.equal(by[id]?.exposed, false, id)
  }
  assert.equal(by['browser.privateToggle']?.scope, 'destructive')
  // Default is closed: a command in an unreviewed category is hidden.
  assert.equal(commandCatalogue([{ ...COMMANDS[0]!, id: 'zzz.new', category: 'Media' }])[0]!.exposed, false)
})

test('dispatch goes to the editor window only', () => {
  const sent: string[] = []
  const mk = (name: string, destroyed = false) => ({ isDestroyed: () => destroyed, webContents: { send: (ch: string, id: string) => sent.push(`${name}:${ch}:${id}`) } })
  const editor = mk('editor')
  mk('browser')
  assert.equal(sendToEditor(editor, 'menu:command', 'edit.undo', () => true), true)
  assert.deepEqual(sent, ['editor:menu:command:edit.undo'], 'only the editor receives it')
  assert.equal(sendToEditor(mk('gone', true), 'menu:command', 'edit.undo', () => true), false)
  assert.equal(sendToEditor(null, 'menu:command', 'edit.undo', () => true), false)
  assert.equal(sendToEditor(editor, 'menu:command', 'x.y', () => false), false)
})

// --- transport -------------------------------------------------------------------------------------------------------------------

function talk(endpoint: string, lines: string[], waitFor = lines.length): Promise<string[]> {
  return new Promise((resolve, reject) => {
    const out: string[] = []
    let buf = ''
    const s = net.connect(endpoint, () => lines.forEach((l) => s.write(`${l}\n`)))
    s.setEncoding('utf8')
    s.setTimeout(3000, () => (s.destroy(), reject(new Error('timeout'))))
    s.on('data', (c: string) => {
      buf += c
      let i
      while ((i = buf.indexOf('\n')) >= 0) {
        out.push(buf.slice(0, i))
        buf = buf.slice(i + 1)
      }
      if (out.length >= waitFor) (s.destroy(), resolve(out))
    })
    s.on('close', () => resolve(out))
    s.on('error', reject)
  })
}

async function withServer(over: Partial<HandlerDeps>, f: (s: RunningServer, ran: string[]) => Promise<void>): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'mm-auto-'))
  const { d, ran } = deps(over)
  const s = await startAutomationServer({ dir, deps: d })
  try {
    await f(s, ran)
  } finally {
    await s.close()
    rmSync(dir, { recursive: true, force: true })
  }
}

test('transport: a pipe/socket, not a TCP port; token file written; token required; run reaches the dispatcher; audit written', async () => {
  await withServer({}, async (s, ran) => {
    assert.ok(process.platform === 'win32' ? s.endpoint.startsWith('\\\\.\\pipe\\mirage-automation-') : s.endpoint.endsWith('.sock'), 'endpoint is a pipe/socket path, never host:port')
    const session = JSON.parse(readFileSync(s.sessionFile, 'utf8')) as { tokens: { read: string; edit: string }; endpoint: string }
    assert.equal(session.endpoint, s.endpoint)
    assert.equal(session.tokens.edit.length, 64)
    const [noTok, ok] = await talk(s.endpoint, [JSON.stringify({ id: 'a', op: 'ping' }), JSON.stringify({ id: 'b', token: session.tokens.edit, op: 'run', command: 'timeline.split' })])
    assert.equal((JSON.parse(noTok!) as { ok: boolean }).ok, false)
    assert.equal((JSON.parse(ok!) as { ok: boolean }).ok, true)
    assert.deepEqual(ran, ['timeline.split'])
    await s.flushAudit()
    const audit = readFileSync(s.auditFile, 'utf8').trim().split('\n')
    assert.ok(audit.length >= 2)
    assert.ok(audit.some((l) => l.includes('"op":"start"')) && audit.some((l) => l.includes('"op":"connect"')), 'lifecycle events')
    assert.ok(!readFileSync(s.auditFile, 'utf8').includes(session.tokens.edit))
  })
})

test('CLI client and MCP bridge run through the same token and scopes', async () => {
  // @ts-expect-error plain .mjs without types
  const cli = (await import('../scripts/mirage-cli.mjs')) as {
    readSession: (o: { session: string }) => unknown
    call: (s: unknown, scope: string, op: string, f?: object) => Promise<{ ok: boolean; error?: { code: string } }>
    mcpDispatch: (s: unknown, scope: string, m: object) => Promise<{ result?: { isError?: boolean; content?: { type: string; text?: string }[]; tools?: { name: string }[] } }>
  }
  await withServer({}, async (s, ran) => {
    const session = cli.readSession({ session: s.sessionFile })
    assert.equal((await cli.call(session, 'read', 'ping')).ok, true)
    const denied = await cli.call(session, 'read', 'run', { command: 'timeline.split' })
    assert.equal(denied.error?.code, 'forbidden-scope')
    assert.equal((await cli.call(session, 'edit', 'run', { command: 'timeline.split' })).ok, true)
    const tools = await cli.mcpDispatch(session, 'read', { jsonrpc: '2.0', id: 1, method: 'tools/list' })
    assert.deepEqual(tools.result?.tools?.map((t) => t.name).sort(), ['mirage_list_commands', 'mirage_run_command', 'mirage_screenshot', 'mirage_state'])
    const mcpDenied = await cli.mcpDispatch(session, 'read', { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'mirage_run_command', arguments: { command: 'timeline.split' } } })
    assert.equal(mcpDenied.result?.isError, true)
    assert.match(mcpDenied.result?.content?.[0]?.text ?? '', /forbidden-scope/)
    assert.deepEqual(ran, ['timeline.split'])
  })
})

test('transport: malformed JSON and oversize lines are rejected; the connection survives malformed, dies on oversize', async () => {
  await withServer({}, async (s) => {
    const [r] = await talk(s.endpoint, ['{not json'])
    assert.equal((JSON.parse(r!) as { error: { code: string } }).error.code, 'bad-request')
    const big = await talk(s.endpoint, ['x'.repeat(MAX_LINE_BYTES + 10)], 1)
    assert.equal((JSON.parse(big[0]!) as { error: { code: string } }).error.code, 'too-large')
  })
})

test('transport: 21st request inside one second is rate limited', async () => {
  await withServer({}, async (s) => {
    const tok = s.tokens.read
    const lines = Array.from({ length: 22 }, (_, i) => JSON.stringify({ id: `p${i}`, token: tok, op: 'ping' }))
    const out = (await talk(s.endpoint, lines)).map((l) => JSON.parse(l) as { ok: boolean; error?: { code: string } })
    assert.ok(out.some((r) => !r.ok && r.error?.code === 'rate-limited'))
  })
})

// ---- FIX-automation-pipe-acl-session-file ----

test('acl: only the current user and SYSTEM pass; Everyone, inherited extras and deny ACEs fail', () => {
  const me = 'S-1-5-21-1-2-3-1001'
  assert.equal(aclTrusteesOk(`C:\\x\n\nD:PAI(A;OICI;FA;;;${me})(A;OICI;FA;;;SY)`, me), true)
  assert.equal(aclTrusteesOk(`D:PAI(A;OICI;FA;;;${me})(A;OICI;FA;;;S-1-5-18)`, me), true)
  assert.equal(aclTrusteesOk(`D:PAI(A;OICI;FA;;;${me})(A;OICI;0x1200a9;;;WD)`, me), false)
  assert.equal(aclTrusteesOk(`D:PAI(A;OICI;FA;;;${me})(A;OICI;FA;;;BA)`, me), false)
  assert.equal(aclTrusteesOk(`D:AI(A;OICI;FA;;;${me})(D;;FA;;;S-1-1-0)`, me), false)
  assert.equal(aclTrusteesOk('D:P', me), false)
})

test('acl (win32): session folder and token file are readable back as current-user-only', { skip: process.platform !== 'win32' }, async () => {
  await withServer({}, async (s) => {
    const sid = /(S-1-\d+(?:-\d+)+)/.exec(execFileSync(system32('whoami.exe'), ['/user', '/fo', 'csv', '/nh'], { encoding: 'utf8' }))![1]!
    for (const p of [dirname(s.sessionFile), s.sessionFile]) {
      const tmp = mkdtempSync(join(tmpdir(), 'mm-acl-t-'))
      try {
        execFileSync(system32('icacls.exe'), [p, '/save', join(tmp, 'a.txt')], { stdio: 'ignore' })
        const sddl = readFileSync(join(tmp, 'a.txt')).toString('utf16le')
        assert.equal(aclTrusteesOk(sddl, sid), true, `${p}: ${sddl}`)
        assert.ok(!/;(WD|BU|AU|IU|BA);|S-1-1-0|S-1-5-32-545/.test(sddl), 'no Everyone/Users/Administrators ACE')
      } finally {
        rmSync(tmp, { recursive: true, force: true })
      }
    }
  })
})

test('acl: the server refuses to start (no listener, no token file) when the ACL cannot be verified', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mm-auto-'))
  try {
    const { d } = deps()
    const endpoint = process.platform === 'win32' ? `\\\\.\\pipe\\mirage-acl-fail-${process.pid}` : join(dir, 'x.sock')
    await assert.rejects(
      startAutomationServer({ dir, deps: d, endpoint, ownerOnly: (_d, f) => { if (f) throw new Error('acl not verified') } }),
      /acl not verified/
    )
    assert.equal(existsSync(join(dir, 'session.json')), false)
    await assert.rejects(talk(endpoint, ['{}'], 1))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('stale session.json is replaced at start and removed by close()', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mm-auto-'))
  try {
    writeFileSync(join(dir, 'session.json'), JSON.stringify({ stale: true, tokens: { read: 'old', edit: 'old' } }))
    const { d } = deps()
    const s = await startAutomationServer({ dir, deps: d })
    const now = JSON.parse(readFileSync(s.sessionFile, 'utf8')) as { stale?: boolean; tokens: { edit: string } }
    assert.equal(now.stale, undefined)
    assert.equal(now.tokens.edit, s.tokens.edit)
    await s.close()
    assert.equal(existsSync(s.sessionFile), false)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

function closedWithin(sock: net.Socket, ms: number): Promise<boolean> {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(false), ms)
    sock.on('close', () => (clearTimeout(t), resolve(true)))
    sock.on('error', () => undefined)
  })
}

test('connections: silent and trickling clients are dropped, a legitimate client still gets a slot', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mm-auto-'))
  const { d } = deps()
  const s = await startAutomationServer({ dir, deps: d, limits: { authMs: 300, lineMs: 300, idleMs: 5000, lifetimeMs: 5000 } })
  try {
    const peers = Array.from({ length: 4 }, () => net.connect(s.endpoint))
    await Promise.all(peers.map((p) => new Promise<void>((r) => p.once('connect', () => r()))))
    const trickle = setInterval(() => peers[0]!.writable && peers[0]!.write('x'), 50)
    const closed = await Promise.all(peers.map((p) => closedWithin(p, 1500)))
    clearInterval(trickle)
    assert.deepEqual(closed, [true, true, true, true])
    const out = await talk(s.endpoint, [JSON.stringify({ id: 'a', token: s.tokens.read, op: 'ping' })])
    assert.equal((JSON.parse(out[0]!) as { ok: boolean }).ok, true)
  } finally {
    await s.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('connections: an authenticated client is not cut by the auth deadline but a partial line still is', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mm-auto-'))
  const { d } = deps()
  const s = await startAutomationServer({ dir, deps: d, limits: { authMs: 200, lineMs: 400, idleMs: 5000, lifetimeMs: 5000 } })
  try {
    const sock = net.connect(s.endpoint)
    await new Promise<void>((r) => sock.once('connect', () => r()))
    let got = ''
    sock.on('data', (c) => (got += c))
    sock.write(`${JSON.stringify({ id: 'a', token: s.tokens.read, op: 'ping' })}\n`)
    await new Promise((r) => setTimeout(r, 500))
    assert.match(got, /"ok":true/)
    assert.equal(sock.destroyed, false, 'authenticated and idle within the limit: still connected')
    sock.write('{"id":"b"')
    assert.equal(await closedWithin(sock, 1500), true, 'unfinished line is dropped')
  } finally {
    await s.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

// ---- FIX-automation-allowlist-screenshot-decoy: back-pressure and audit ----

test('flood: more than 32 pending lines closes the connection', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mm-auto-'))
  let release: () => void = () => undefined
  const gate = new Promise<void>((r) => (release = r))
  // A slow handler keeps requests pending so the queue depth is what is measured.
  const { d } = deps({ facts: () => ({ version: 'x' }), screenshot: async () => (await gate, 'x') })
  const s = await startAutomationServer({ dir, deps: d })
  try {
    const sock = net.connect(s.endpoint)
    await new Promise<void>((r) => sock.once('connect', () => r()))
    sock.on('error', () => undefined)
    const line = JSON.stringify({ id: 'f', token: s.tokens.read, op: 'screenshot' })
    sock.write(`${Array.from({ length: 200 }, () => line).join('\n')}\n`)
    assert.equal(await closedWithin(sock, 2000), true, 'connection dropped')
  } finally {
    release()
    await s.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('audit: a 10 000-line unauthenticated flood keeps authenticated entries and writes at most a handful of failure lines; rotation keeps 5 files', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mm-audit-'))
  try {
    const file = join(dir, 'audit.log')
    let t = 0
    const log = new AuditLog(file, () => t)
    const iso = (): string => new Date(t).toISOString()
    for (let i = 0; i < 5; i++) log.write({ t: iso(), op: 'run', command: 'timeline.split', granted: 'edit', outcome: 'ok' })
    for (let i = 0; i < 10_000; i++) {
      t = i // 10 s of virtual time
      log.write({ t: iso(), op: 'unknown', outcome: 'unauthorized' })
    }
    await log.flush()
    const lines = readFileSync(file, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as AuditEntry)
    assert.equal(lines.filter((l) => l.granted === 'edit').length, 5, 'authenticated entries intact')
    const fails = lines.filter((l) => l.outcome === 'unauthorized')
    assert.ok(fails.length <= 12, `failure lines: ${fails.length}`)
    assert.equal(fails.reduce((n, l) => n + 1 + (l.count ?? 0), 0), 10_000, 'every failure is accounted for by a count')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('audit: rotation keeps audit.log plus five older files', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mm-audit-'))
  try {
    const file = join(dir, 'audit.log')
    writeFileSync(file, 'x'.repeat(1024 * 1024 + 1))
    for (let i = 1; i <= 5; i++) writeFileSync(`${file}.${i}`, `old${i}`)
    const log = new AuditLog(file, () => 0)
    log.write({ t: 'now', op: 'start', outcome: 'ok' })
    await log.flush()
    assert.equal(readFileSync(`${file}.2`, 'utf8'), 'old1')
    assert.equal(readFileSync(`${file}.5`, 'utf8'), 'old4')
    assert.equal(existsSync(`${file}.6`), false, 'the oldest is dropped')
    assert.ok(readFileSync(`${file}.1`, 'utf8').startsWith('xxx'))
    assert.ok(readFileSync(file, 'utf8').includes('"op":"start"'))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
