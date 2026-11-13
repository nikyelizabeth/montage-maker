// check: regression
import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { helperKind, helperSpawn } from '../src/main/helperSpawn'
import { WATCHDOG_SOURCE } from '../src/main/ai/llamaServer'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const mainDir = path.join(root, 'src', 'main')

function walk(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    const p = path.join(dir, n)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (/\.ts$/.test(n)) out.push(p)
  }
  return out
}

/** Every `webPreferences: { ... }` object literal in src/main with its balanced-brace body. */
function webPreferenceBlocks(): { file: string; body: string }[] {
  const res: { file: string; body: string }[] = []
  for (const f of walk(mainDir)) {
    const src = readFileSync(f, 'utf8')
    let i = 0
    while ((i = src.indexOf('webPreferences:', i)) >= 0) {
      const open = src.indexOf('{', i)
      let depth = 0
      let j = open
      for (; j < src.length; j++) {
        if (src[j] === '{') depth++
        else if (src[j] === '}' && --depth === 0) break
      }
      res.push({ file: path.relative(root, f).replace(/\\/g, '/'), body: src.slice(open, j + 1).replace(/\/\/.*$/gm, '') })
      i = j
    }
  }
  return res
}

// App windows that load our own pages with the preload bridge. They keep sandbox:false for now (follow-up: sandboxed preload,
// the preload only uses contextBridge/ipcRenderer/webFrame/webUtils). Every other window must be fully sandboxed.
const PRELOAD_WINDOWS: Record<string, number> = {
  'src/main/index.ts': 1,
  'src/main/monitorWindows.ts': 1,
  'src/main/playerWindow.ts': 1,
  'src/main/pictureOutputWindow.ts': 1,
  'src/main/textRender.ts': 1,
  'src/main/workspaceWindows.ts': 2
}

test('every window: contextIsolation on, no node integration, web security on', () => {
  const blocks = webPreferenceBlocks()
  assert.ok(blocks.length >= 12, `found ${blocks.length} webPreferences blocks`)
  for (const b of blocks) {
    assert.match(b.body, /contextIsolation:\s*true/, `${b.file}: ${b.body}`)
    assert.doesNotMatch(b.body, /nodeIntegration:\s*true|nodeIntegrationInWorker:\s*true|nodeIntegrationInSubFrames:\s*true/, b.file)
    assert.doesNotMatch(b.body, /webSecurity:\s*false|allowRunningInsecureContent:\s*true|enableBlinkFeatures|experimentalFeatures:\s*true/, b.file)
    assert.doesNotMatch(b.body, /sandbox:\s*(?:[^tf\s]|t(?!rue\b)|f(?!alse\b))/, b.file)
  }
})

test('only the listed preload windows are unsandboxed; every other window is sandboxed', () => {
  const unsandboxed = new Map<string, number>()
  for (const b of webPreferenceBlocks()) {
    if (/sandbox:\s*false/.test(b.body)) {
      unsandboxed.set(b.file, (unsandboxed.get(b.file) ?? 0) + 1)
      assert.match(b.body, /preload:/, `${b.file}: sandbox:false is only allowed together with the app preload`)
    } else {
      assert.match(b.body, /sandbox:\s*true/, `${b.file}: sandbox must be explicitly true`)
      assert.doesNotMatch(b.body, /preload:/, `${b.file}: a sandboxed window loading remote/untrusted content gets no preload`)
    }
  }
  assert.deepEqual(Object.fromEntries(unsandboxed), PRELOAD_WINDOWS)
})

test('windows are created only through reviewed modules', () => {
  const makers = new Set<string>()
  for (const f of walk(mainDir)) {
    if (/new (BrowserWindow|WebContentsView|BrowserView)\(/.test(readFileSync(f, 'utf8'))) makers.add(path.relative(root, f).replace(/\\/g, '/'))
  }
  // A new direct constructor call must be reviewed here (and get the settings checked above).
  assert.deepEqual([...makers].sort(), ['src/main/browser.ts', 'src/main/ipcGuard.ts'])
})

test('helper mode: flag parsing and spawn forms', () => {
  assert.equal(helperKind(['x', '--mm-helper=wipe']), 'wipe')
  assert.equal(helperKind(['x', '--mm-helper=watchdog']), 'watchdog')
  assert.equal(helperKind(['x', '--mm-helper=shell']), null)
  assert.equal(helperKind(['x']), null)
  const e = helperSpawn('watchdog', WATCHDOG_SOURCE, ['1', '2', '3'], true)
  assert.deepEqual(e.args, ['--mm-helper=watchdog'])
  assert.deepEqual(JSON.parse(e.env['MM_HELPER_ARGV']!), ['1', '2', '3'])
  assert.ok(!('ELECTRON_RUN_AS_NODE' in e.env))
  const n = helperSpawn('watchdog', WATCHDOG_SOURCE, ['1', '2', '3'], false)
  assert.deepEqual(n.args.slice(0, 2), ['-e', WATCHDOG_SOURCE])
})

test('release build config turns the dangerous Electron fuses off and the integrity fuses on', () => {
  const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'))
  const f = pkg.build.electronFuses
  assert.equal(f.runAsNode, false)
  assert.equal(f.enableNodeOptionsEnvironmentVariable, false)
  assert.equal(f.enableNodeCliInspectArguments, false)
  assert.equal(f.onlyLoadAppFromAsar, true)
  assert.equal(f.enableEmbeddedAsarIntegrityValidation, true)
  assert.equal(f.enableCookieEncryption, true)
})

test('no source relies on ELECTRON_RUN_AS_NODE any more (the fuse is off in release builds)', () => {
  for (const f of walk(path.join(root, 'src'))) {
    const src = readFileSync(f, 'utf8')
    for (const line of src.split('\n')) {
      if (line.includes('ELECTRON_RUN_AS_NODE')) assert.match(line.trim(), /^(\/\/|\*|\/\*)/, `${f}: ${line}`)
    }
  }
})
