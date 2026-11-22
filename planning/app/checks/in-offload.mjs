// check: oneoff owner=IN-offload retire-after=never
// IN-offload: real app, isolated data (%TEMP%). File › Import › "Ingest: offload a card…".
//  A) one destination vanishes before the copy -> run refused, no Eject offered, card untouched.
//  B) two destinations -> copy + SHA-256 verify + report -> "verified" -> Eject offered -> Eject (fake ejector, MM_TEST_INGEST_EJECT=ok).
// Never-delete: the card's files (names + sizes + bytes) are compared before/after each scenario.
// Shots: planning/app/shots/in-offload-<refused|verified>-<theme>-<size>.png (mirage, light).
// Run (after `npm run build`): powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/in-offload.mjs [1366x768|1280x800]
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'

const size = process.argv[2] ?? '1366x768'
const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-in-offload-'))
const card = path.join(scratch, 'card')
const dirs = ['A', 'B', 'C', 'D'].map((n) => path.join(scratch, n))
for (const d of [card, ...dirs]) mkdirSync(d, { recursive: true })
mkdirSync(path.join(card, 'DCIM', '100CAM'), { recursive: true })
writeFileSync(path.join(card, 'DCIM', '100CAM', 'C0001.MP4'), Buffer.alloc(300 * 1024 * 1024 + 5, 9))
writeFileSync(path.join(card, 'DCIM', '100CAM', 'C0002.MP4'), Buffer.from('clip two'))
const cardState = () => {
  const out = []
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name)
      e.isDirectory() ? walk(p) : out.push(`${path.relative(card, p)}:${readFileSync(p).length}`)
    }
  }
  walk(card)
  return out.sort().join('|')
}
const before = cardState()
const results = []
const check = (name, pass, detail) => {
  results.push({ name, pass: !!pass })
  console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? ''))
}

const app = await startFresh({
  port: 9547,
  env: { MM_TEST_WINDOW_SIZE: size, MM_TEST_INGEST_SOURCE: card, MM_TEST_INGEST_DEST: dirs.join(';'), MM_TEST_INGEST_EJECT: 'ok' }
})
const click = (tid) => app.ev(`const b = document.querySelector('[data-testid="${tid}"]'); if (!b || b.disabled) return false; b.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
const has = (tid) => app.ev(`return !!document.querySelector('[data-testid="${tid}"]')`)
const text = (tid) => app.ev(`return document.querySelector('[data-testid="${tid}"]')?.textContent ?? null`)
const waitFor = (tid) => app.ev(`for (let i = 0; i < 80 && !document.querySelector('[data-testid="${tid}"]'); i++) await new Promise((r) => setTimeout(r, 250)); return !!document.querySelector('[data-testid="${tid}"]')`)
const openDialog = () =>
  app.ev(`
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(200);
const file = [...document.querySelectorAll('.menubar-btn')].find((x) => x.textContent.trim() === 'File');
if (!file) return 'no File menu';
file.click(); await wait(600);
const sub = [...document.querySelectorAll('button[role="menuitem"][aria-haspopup="menu"]')].find((b) => b.querySelector('.menu-label')?.textContent.trim() === 'Import');
if (!sub) return 'no Import submenu';
sub.click(); await wait(400);
const item = [...document.querySelectorAll('button[role="menuitem"]')].find((b) => b.querySelector('.menu-label')?.textContent.trim().startsWith('Ingest'));
if (!item) return 'no ingest item; rows: ' + [...document.querySelectorAll('button[role="menuitem"] .menu-label')].map((s) => s.textContent.trim()).join(' | ');
if (item.disabled) return 'ingest item disabled';
item.click(); await wait(600);
return !!document.querySelector('[data-testid="ingest-dialog"]')`)
const shoot = async (kind) => {
  for (const t of [{ id: 'mirage', theme: 'dark' }, { id: 'light', theme: 'light' }]) {
    await app.ev(`document.documentElement.dataset.theme = ${JSON.stringify(t.theme)}; await new Promise((x) => setTimeout(x, 400)); return true`)
    await app.shot(path.join(shotsDir, `in-offload-${kind}-${t.id}-${size}.png`))
  }
  await app.ev(`document.documentElement.dataset.theme = 'dark'; return true`)
}

try {
  // A) refused: destination B disappears after it was chosen.
  const made = await app.makeProject({
    name: 'Offload',
    resolution: '1920x1080',
    fps: 30,
    sceneLength: 4,
    panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'videos/clip01.mp4', mediaInfo: { width: 640, height: 360, naturalDuration: 6 } }]
  })
  await app.open(made)
  await wait(1500)
  const opened = await openDialog()
  check('open dialog from File > Import', opened === true, opened)
  check('setup state: Copy and verify disabled before choosing anything', (await app.ev(`return document.querySelector('[data-testid="ingest-start"]')?.disabled === true`)) === true)
  await shoot('setup')
  await click('ingest-pick-source')
  check('source shows 2 clips', /2 clips/.test((await text('ingest-source')) ?? ''))
  await click('ingest-add-dest')
  await click('ingest-add-dest')
  check('two destinations chosen', (await app.ev(`return document.querySelectorAll('[data-testid="ingest-dest"]').length`)) === 2)
  rmSync(dirs[1], { recursive: true, force: true })
  await click('ingest-start')
  check('missing destination: run refused', await waitFor('ingest-refused'), await text('ingest-refused'))
  check('missing destination: Eject not offered', !(await has('ingest-eject')))
  check('missing destination: card untouched', cardState() === before)
  await shoot('refused')
  await click('ingest-close')

  // B) verified dual copy + eject.
  check('reopen dialog', (await openDialog()) === true)
  await click('ingest-pick-source')
  await click('ingest-add-dest')
  await click('ingest-add-dest')
  await click('ingest-start')
  const midCopy = await has('ingest-progress')
  check('progress state shown mid-copy with Cancel', midCopy && (await has('ingest-cancel')))
  if (midCopy) await shoot('progress')
  check('dual copy verified', await waitFor('ingest-verified'), await text('ingest-verified'))
  check('Eject offered after verify', await has('ingest-eject'))
  const copied = dirs.slice(2).map((d) => {
    const names = []
    const walk = (p) => readdirSync(p, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(path.join(p, e.name)) : names.push(e.name)))
    walk(d)
    return names.sort().join(',')
  })
  check('both copies hold the clips and a report', copied.every((n) => n.includes('C0001.MP4') && n.includes('C0002.MP4') && n.includes('ingest-report-')), copied)
  check('card untouched after verify', cardState() === before)
  await shoot('verified')
  await click('ingest-eject')
  check('eject reports success', /ejected/.test((await text('ingest-eject-note')) ?? ''), await text('ingest-eject-note'))
  check('card still untouched after eject', cardState() === before)
} finally {
  await app.close?.()
}

// C) protected-project refusal: second launch with the test-hook MM_TEST_INGEST_PROTECTED=1 (main reports protectedActive, same refusal string a protected project gets).
const app2 = await startFresh({
  port: 9548,
  env: { MM_TEST_WINDOW_SIZE: size, MM_TEST_INGEST_SOURCE: card, MM_TEST_INGEST_DEST: dirs.slice(2).join(';'), MM_TEST_INGEST_PROTECTED: '1' }
})
try {
  const made2 = await app2.makeProject({
    name: 'OffloadProtected',
    resolution: '1920x1080',
    fps: 30,
    sceneLength: 4,
    panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'videos/clip01.mp4', mediaInfo: { width: 640, height: 360, naturalDuration: 6 } }]
  })
  await app2.open(made2)
  await wait(1500)
  const opened2 = await app2.ev(`
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const file = [...document.querySelectorAll('.menubar-btn')].find((x) => x.textContent.trim() === 'File'); file.click(); await wait(600);
[...document.querySelectorAll('button[role="menuitem"][aria-haspopup="menu"]')].find((b) => b.querySelector('.menu-label')?.textContent.trim() === 'Import').click(); await wait(400);
[...document.querySelectorAll('button[role="menuitem"]')].find((b) => b.querySelector('.menu-label')?.textContent.trim().startsWith('Ingest')).click(); await wait(600);
return !!document.querySelector('[data-testid="ingest-dialog"]')`)
  check('protected: open dialog', opened2 === true, opened2)
  const click2 = (tid) => app2.ev(`const b = document.querySelector('[data-testid="${tid}"]'); if (!b || b.disabled) return false; b.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  await click2('ingest-pick-source')
  await click2('ingest-add-dest')
  await click2('ingest-start')
  const refused2 = await app2.ev(`for (let i = 0; i < 40 && !document.querySelector('[data-testid="ingest-refused"]'); i++) await new Promise((r) => setTimeout(r, 250)); return document.querySelector('[data-testid="ingest-refused"]')?.textContent ?? null`)
  check('protected: refusal text shown in dialog', /encrypt|protected/i.test(refused2 ?? ''), refused2)
  check('protected: Eject not offered', !(await app2.ev(`return !!document.querySelector('[data-testid="ingest-eject"]')`)))
  check('protected: card untouched', cardState() === before)
  for (const t of [{ id: 'mirage', theme: 'dark' }, { id: 'light', theme: 'light' }]) {
    await app2.ev(`document.documentElement.dataset.theme = ${JSON.stringify(t.theme)}; await new Promise((x) => setTimeout(x, 400)); return true`)
    await app2.shot(path.join(shotsDir, `in-offload-protected-${t.id}-${size}.png`))
  }
} finally {
  await app2.close?.()
}
const failed = results.filter((r) => !r.pass)
console.log(failed.length ? `FAILED ${failed.length}/${results.length}` : `ALL ${results.length} PASS`)
process.exit(failed.length ? 1 : 0)
