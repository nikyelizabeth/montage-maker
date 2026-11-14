// check: oneoff owner=162-qa3d-profiles retire-after=1.6.2
// QA3d part 2: two profiles + hidden profile. node planning/app/checks/162-qa3d-profiles.mjs (after npm run build)
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const log = []
const note = (k, v) => { log.push([k, v]); console.log(k, typeof v === 'string' ? v : JSON.stringify(v).slice(0, 800)) }
const step = async (n, f) => { try { await f() } catch (e) { note('FAIL ' + n, String(e.message ?? e).slice(0, 500)) } }
const stamp = Date.now()
const data = path.join(tmpdir(), 'mm-h1', `qa3d-prof-${stamp}`)
const reg = `${data}-profiles`
mkdirSync(reg, { recursive: true })
let app
try {
  app = await startFresh({ port: 9396, data, env: { MM_ENABLE_LOCK: '1', MM_PROFILES_TEST: '1', MM_PROFILES_ROOT: reg } })
  await step('availability', async () => {
    note('profiles.list', await app.ev(`const r = await window.api.profiles.list(); return { available: r.available, rows: r.rows.map((x) => x.displayName) }`))
    note('profile.setup', await app.ev(`return await window.api.profile.setup()`))
    await wait(4000)
    note('targets', (await (await fetch('http://127.0.0.1:9396/json').catch(() => ({ json: async () => [] }))).json()).map((t) => `${t.type}|${t.title}|${t.url.slice(-40)}`))
    note('registry-files', existsSync(reg))
  })
} catch (e) { note('FAIL', String(e.message ?? e)) } finally {
  writeFileSync(path.join(shotsDir, '162-qa3d-profiles-log.json'), JSON.stringify(log, null, 1))
  if (app) await app.stop()
}
