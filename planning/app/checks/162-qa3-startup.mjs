// check: oneoff owner=162-qa3-startup retire-after=1.6.2
// QA3a: startup preference matrix after restart. node planning/app/checks/162-qa3-startup.mjs (after npm run build)
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const log = []
const note = (k, v) => { log.push([k, v]); console.log(k, JSON.stringify(v).slice(0, 500)) }
let app
const probe = () => app.ev(`const t = document.body.innerText.replace(/\\s+/g,' '); const act = [...document.querySelectorAll('.view-tabs button')].find((b) => b.className.includes('active') || b.getAttribute('aria-selected') === 'true' || b.getAttribute('aria-current')); return { hub: t.includes('New Video / Montage Project'), active: act?.textContent.trim() ?? null, head: t.slice(150, 330) }`)
try {
  app = await startFresh({ port: 9393 })
  await app.makeLibrary(['images/photo01.png'])
  for (const launch of [{ mode: 'home', workspace: 'montage' }, { mode: 'restore', workspace: 'montage' }, { mode: 'workspace', workspace: 'library' }, { mode: 'workspace', workspace: 'jobs' }, { mode: 'home', workspace: 'montage' }]) {
    await app.ev(`const s = await window.api.getSettings(); await window.api.setSettings({ ...s, ui: { ...s.ui, launch: ${JSON.stringify(launch)} } }); return 1`)
    await app.restart({ graceful: true })
    await new Promise((r) => setTimeout(r, 2500))
    note(`${launch.mode}/${launch.workspace}`, await probe())
    await app.shot(path.join(shotsDir, `162-qa3-startup-${launch.mode}-${launch.workspace}.png`))
  }
} catch (e) { note('FAIL', String(e.message ?? e)) } finally {
  writeFileSync(path.join(shotsDir, '162-qa3-startup-log.json'), JSON.stringify(log, null, 1))
  if (app) await app.stop()
}
