// check: oneoff owner=163-qk-probe retire-after=1.6.3
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'
import path from 'node:path'
let app
try {
  app = await startFresh({ port: 9377 })
  const file = await app.makeProject({ name: 'qkp', sceneLength: 4, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  await app.open(file)
  await wait(1500)
  await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Advanced'); b?.click(); return !!b`)
  await wait(1200)
  console.log(JSON.stringify(await app.ev(`
return [...document.querySelectorAll('*')].filter((e) => e.children.length < 3 && /^Notes/.test(e.textContent.trim()) && e.textContent.length < 80).map((e) => e.tagName + '.' + e.className + '|' + e.getAttribute('role') + '|' + e.getAttribute('aria-expanded') + '|' + e.textContent.trim().slice(0, 60))`)))
  await app.shot(path.join(shotsDir, '163-qk-probe.png'))
} finally { await app?.stop(); process.exit(0) }
