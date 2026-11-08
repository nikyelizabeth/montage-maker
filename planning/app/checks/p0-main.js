// P0 spike: run with electron.exe <this file> <mode> ...
// modes:
//   lock <userDataDir> <holdMs>      single-instance lock with additionalData; prints JSON lines
//   stdin <holdMs>                   (a) read a secret handed over on inherited/piped stdin
//   pipeowner <pipeName> <holdMs>    (a) child-created pipe server; prints when listening
const { app } = require('electron')
const net = require('net')
const mode = process.argv[2]
const out = (o) => process.stdout.write(JSON.stringify(o) + '\n')

if (mode === 'lock') {
  const dir = process.argv[3]
  const hold = Number(process.argv[4] || 3000)
  if (dir && dir !== '-') app.setPath('userData', dir)
  const t0 = Date.now()
  const got = app.requestSingleInstanceLock({ from: process.pid, secretLike: 'extra-' + process.pid })
  out({ ev: 'lock', pid: process.pid, got, userData: app.getPath('userData'), ms: Date.now() - t0 })
  if (!got) {
    setTimeout(() => app.exit(0), 100)
  } else {
    app.on('second-instance', (_e, argv, cwd, additionalData) => out({ ev: 'second', argv: argv.slice(-2), cwd, additionalData }))
    setTimeout(() => app.exit(0), hold)
  }
  app.on('window-all-closed', () => {})
} else if (mode === 'stdin') {
  const hold = Number(process.argv[3] || 2000)
  let buf = ''
  const t0 = Date.now()
  process.stdin.setEncoding('utf8')
  process.stdin.on('data', (d) => {
    buf += d
    if (buf.includes('\n')) out({ ev: 'stdin', got: buf.trim(), ms: Date.now() - t0, isTTY: !!process.stdin.isTTY })
  })
  process.stdin.on('error', (e) => out({ ev: 'stdin-error', msg: String(e) }))
  setTimeout(() => app.exit(0), hold)
} else if (mode === 'pipeowner') {
  const name = process.argv[3]
  const hold = Number(process.argv[4] || 2000)
  const srv = net.createServer((s) => {
    s.on('data', (d) => {
      out({ ev: 'pipe-data', got: String(d).trim() })
      s.end('ack\n')
    })
  })
  srv.listen({ path: '\\\\.\\pipe\\' + name, exclusive: true }, () => out({ ev: 'listening', pid: process.pid }))
  setTimeout(() => app.exit(0), hold)
}
app.on('window-all-closed', () => {})
