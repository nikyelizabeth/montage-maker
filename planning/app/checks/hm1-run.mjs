// check: oneoff owner=hm1-run retire-after=never
// HM-1: Home -> Media Player tile -> player start panel -> close -> still on Home, no project. Run: node planning/app/checks/hm1-run.mjs
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const rec = (name, pass, detail) => console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 500)}`)
let app
try {
  app = await startFresh({ port: 9371 })
  const home = await app.ev(`
    const h = document.querySelector('[data-hub="player"]');
    return { onHome: !!document.querySelector('main.hub-view'), tile: !!h, label: h?.textContent ?? null, tiles: [...document.querySelectorAll('.hub-tile')].map((b) => b.dataset.hub) };`)
  rec('Home shows the Media Player tile', home.tile, home)
  await app.shot(path.join(shotsDir, '165-hm1-home.png'))
  const opened = await app.ev(`
    document.querySelector('[data-hub="player"]').click();
    await new Promise((r) => setTimeout(r, 500));
    const d = document.querySelector('.player-launcher');
    return { dialog: !!d, buttons: [...(d?.querySelectorAll('button') ?? [])].map((b) => b.textContent.trim()), focus: document.activeElement?.dataset?.player ?? null, recent: d?.querySelector('.player-launch-body p')?.textContent ?? null };`)
  rec('tile opens the start panel (Open file(s), no Library button is fine until the picker exists)', opened.dialog && opened.buttons.some((b) => b.startsWith('Open file')), opened)
  await app.shot(path.join(shotsDir, '165-hm1-launcher.png'))
  const closed = await app.ev(`
    document.querySelector('.player-launcher button[aria-label="Close the player"]').click();
    await new Promise((r) => setTimeout(r, 400));
    return { dialog: !!document.querySelector('.player-launcher'), onHome: !!document.querySelector('main.hub-view'), continueTile: !!document.querySelector('[data-hub="continue"]') };`)
  rec('close returns to Home with no project (no Continue tile)', !closed.dialog && closed.onHome && !closed.continueTile, closed)
  await app.shot(path.join(shotsDir, '165-hm1-back.png'))
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  await wait(200)
  process.exit(0)
}
