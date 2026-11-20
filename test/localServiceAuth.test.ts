import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { buildLlamaArgs, buildLlamaEnv } from '../src/main/ai/llamaServer'
import { LOCAL_BIND_HOST, localServiceAuthOk, localServiceAuthStatus } from '../src/main/localServiceAuth'

test('llama args bind loopback only; key stays in env not argv', () => {
  assert.equal(LOCAL_BIND_HOST, '127.0.0.1')
  const args = buildLlamaArgs({ modelPath: 'm.gguf', port: 51234, variant: 'cpu' })
  assert.deepEqual(args.slice(0, 4), ['--host', '127.0.0.1', '--port', '51234'])
  const env = buildLlamaEnv({ SystemRoot: 'C:\\Windows', TEMP: 'C:\\T' }, 'tok'.repeat(8), 'C:\\llama')
  assert.equal(env['LLAMA_API_KEY'], 'tok'.repeat(8))
  assert.ok(!args.join(' ').includes(env['LLAMA_API_KEY']!))
})

test('localServiceAuthOk: missing token refused; wrong origin refused; loopback + bearer ok', () => {
  const token = 'a'.repeat(24)
  assert.equal(localServiceAuthOk({ authorization: 'Bearer x', remoteAddress: '127.0.0.1' }, token).ok, false)
  assert.equal((localServiceAuthOk({ authorization: `Bearer ${token}`, remoteAddress: '10.0.0.2' }, token) as { reason: string }).reason, 'host')
  assert.equal(
    (localServiceAuthOk({ authorization: `Bearer ${token}`, remoteAddress: '127.0.0.1', origin: 'https://evil.test' }, token) as { reason: string })
      .reason,
    'origin'
  )
  assert.equal(localServiceAuthOk({ authorization: `Bearer ${token}`, remoteAddress: '127.0.0.1' }, token).ok, true)
  assert.equal(localServiceAuthStatus('token'), 401)
})

// LA-discovery boundary: localServiceAuth gates our llama-server (bearer + Origin). External Ollama/LM Studio
// probes use classifyLocalEndpoint only and never weaken this gate for the built-in server.
test('LA-discovery boundary: non-loopback peers stay refused (auth gate unchanged)', () => {
  const token = 'c'.repeat(24)
  for (const addr of ['192.168.0.5', '10.1.2.3', '172.16.0.9']) {
    const r = localServiceAuthOk({ authorization: `Bearer ${token}`, remoteAddress: addr }, token)
    assert.equal(r.ok, false)
    if (!r.ok) assert.equal(r.reason, 'host')
  }
})

test('HTTP gate: request without token is refused (401)', async () => {
  const token = 'b'.repeat(24)
  const server = http.createServer((req, res) => {
    const result = localServiceAuthOk(
      {
        remoteAddress: req.socket.remoteAddress,
        authorization: req.headers.authorization,
        origin: typeof req.headers.origin === 'string' ? req.headers.origin : null
      },
      token
    )
    if (!result.ok) {
      res.writeHead(localServiceAuthStatus(result.reason))
      res.end('denied')
      return
    }
    res.writeHead(200)
    res.end('ok')
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  const port = (server.address() as { port: number }).port
  try {
    const noTok = await fetch(`http://127.0.0.1:${port}/health`)
    assert.equal(noTok.status, 401)
    const badOrigin = await fetch(`http://127.0.0.1:${port}/health`, {
      headers: { authorization: `Bearer ${token}`, origin: 'https://other.example' }
    })
    assert.equal(badOrigin.status, 403)
    const ok = await fetch(`http://127.0.0.1:${port}/health`, { headers: { authorization: `Bearer ${token}` } })
    assert.equal(ok.status, 200)
    assert.equal(await ok.text(), 'ok')
  } finally {
    await new Promise<void>((r) => server.close(() => r()))
  }
})
