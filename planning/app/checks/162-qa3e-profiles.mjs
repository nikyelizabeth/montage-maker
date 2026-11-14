// check: oneoff owner=162-qa3e-profiles retire-after=1.6.2
// QA3e part 2: two profiles + a hidden profile in the app. Run (after npm run build): node planning/app/checks/162-qa3e-profiles.mjs
// Uses lib/profiles.mjs (random DevTools ports found through DevToolsActivePort; the picker is driven with real mouse input).
import { createServer } from 'node:http'
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir } from './lib/fresh.mjs'
import { setupBody, startFamily, wait } from './lib/profiles.mjs'

const log = []
const note = (k, v) => { log.push([k, v]); console.log(k, typeof v === 'string' ? v : JSON.stringify(v).slice(0, 900)) }
const out = (n) => path.join(shotsDir, `162-qa3e-${n}.png`)
const PIN = '4826'
let fam
const srv = createServer((req, res) => { res.setHeader('content-type', 'text/html'); res.end(`<!doctype html><title>Page ${req.url}</title><p>${req.url}</p>`) })
await new Promise((r) => srv.listen(0, '127.0.0.1', r))
const base = `http://127.0.0.1:${srv.address().port}`
const step = async (n, f) => { try { await f() } catch (e) { note('FAIL ' + n, String(e.message ?? e).slice(0, 500)) } }

// What a profile process knows about itself (per-profile data only).
const snapshot = (w) => fam.ev(w, `
const s = await window.api.getSettings();
const lib = await window.api.library.snapshot().catch(() => null);
const b = await window.api.browser.do('historyList', {}).catch((e) => ({ err: String(e) }));
const presets = await window.api.workspace.presets().catch(() => null);
const pl = await window.api.profiles.list();
const prof = await window.api.profile.get();
return { name: prof?.displayName ?? prof?.name ?? null, zoom: s.ui?.zoom ?? null, studios: Object.keys(s.ui?.studios ?? {}), recent: s.ui?.recent ?? null,
  presets: (presets ?? []).map((p) => p.name), historyUrls: (b.entries ?? []).map((e) => e.url), libraryExists: lib?.exists ?? null, libraryAssets: (lib?.assets ?? []).map((a) => a.name ?? a.path).slice(0, 5), libraryRecent: (lib?.recent ?? []).length,
  managerRows: pl.rows.map((r) => r.displayName), managerHidden: pl.hidden ?? false, home: document.body.innerText.replace(/\\s+/g, ' ').slice(0, 300) }`)

const mark = (w, tag, zoom, extra) => fam.ev(w, `
const s = await window.api.getSettings();
const ui = { ...s.ui, zoom: ${zoom}, recent: ['C:\\\\Users\\\\x\\\\${tag}-recent.montage.json'], studios: { video: { mode: s.ui.mode, quick: s.ui.quick, advanced: s.ui.advanced } } };
await window.api.setSettings({ ...s, ui });
const pre = await window.api.workspace.presetSave({ name: 'Layout ${tag}', mode: s.ui.mode, layout: s.ui[s.ui.mode], mixer: false, assistant: false });
const lib = ${extra ? `await window.api.library.create().then(() => window.api.library.import([${JSON.stringify(extra)}], 'copy', null, false, 'keep'))` : 'null'};
const op = await window.api.browser.do('open', { text: '${base}/${tag}' });
await new Promise((r) => setTimeout(r, 3500));
return { preset: JSON.stringify(pre).slice(0, 120), lib, open: op };`, 60000)

try {
  fam = await startFamily()
  let w = await fam.window()
  note('legacy window', w.target.url.slice(-40))
  note('setup log', (await fam.ev(w, setupBody('Alex'))).log)
  note('profile.setup', await fam.ev(w, `return await window.api.profile.setup()`, 60000))
  await fam.relaunch()

  // The family restarts into the picker or straight into profile 1 (auto-open).
  const first = await fam.waitFor(async () => (await fam.picker()) ?? (await fam.window()), 90000, 'picker or profile')
  note('after restart', first.target.url.startsWith('data:') ? 'picker' : 'profile window')
  if (first.target.url.startsWith('data:')) { note('picker cards', await fam.pickerCards()); await fam.pickerClick({}) }
  w = await fam.waitFor(() => fam.window(), 90000, 'profile 1 window')
  await wait(2000)
  note('setup log (profile 1)', (await fam.ev(w, setupBody('Alex'))).log)

  await step('security + accounts', async () => {
    note('setPrimary', await fam.ev(w, `return await window.api.security.setPrimary('', 'pin', '${PIN}')`))
    note('create Bea', await fam.ev(w, `return await window.api.profiles.create({ displayName: 'Bea' }, '${PIN}')`))
    note('create hidden', await fam.ev(w, `return await window.api.profiles.createHidden({ displayName: 'Ghost', username: 'ghost', password: 'ghost-pass-1' }, '${PIN}')`))
    note('mark Alex', await mark(w, 'alex', 1.25, 'C:\\Users\\nickh\\Projects\\montage-maker-dev\\planning\\spikes\\tm\\images\\photo01.png'.replace(/\\/g, '/')))
  })
  const alex = await snapshot(w)
  note('Alex snapshot', alex)
  note('Alex sees hidden anywhere', JSON.stringify(alex).includes('Ghost'))
  await fam.shot(w, out('alex-home'))

  const signOut = async (win) => {
    note('signOut', await fam.ev(win, `return await window.api.profile.signOut('pause', true)`, 60000).catch((e) => String(e)))
    return fam.waitFor(() => fam.picker(), 90000, 'the picker')
  }
  let pk = await signOut(w)
  await wait(1500)
  const cards1 = await fam.pickerCards()
  note('picker cards', cards1)
  note('picker lists Ghost', JSON.stringify(cards1).includes('Ghost'))
  await fam.shot(pk, out('picker'))

  await step('Bea', async () => {
    await fam.pickerClick({ name: 'Bea' })
    w = await fam.waitFor(async () => { const x = await fam.window(); return x && x.port !== pk.port ? x : null }, 90000, 'Bea window')
    await wait(2000)
    note('setup log (Bea)', (await fam.ev(w, setupBody('Bea'))).log)
    const before = await snapshot(w)
    note('Bea before marks (must not show Alex data)', before)
    note('Bea has Alex data', /alex/i.test(JSON.stringify({ z: before.zoom, p: before.presets, h: before.historyUrls, r: before.recent, l: before.libraryExists })) || before.zoom === 1.25)
    note('mark Bea', await mark(w, 'bea', 0.9, null))
    const after = await snapshot(w)
    note('Bea snapshot', after)
    await fam.shot(w, out('bea-home'))
    pk = await signOut(w)
  })

  await step('Alex again', async () => {
    await wait(1500)
    await fam.pickerClick({ name: 'Alex' }).catch(async () => fam.pickerClick({}))
    w = await fam.waitFor(async () => { const x = await fam.window(); return x && x.port !== pk.port ? x : null }, 90000, 'Alex window')
    await wait(2000)
    note('unlock Alex', await fam.ev(w, `return await window.api.security.unlock('primary', '${PIN}')`))
    await wait(1500)
    await fam.ev(w, setupBody('Alex')).catch(() => {})
    const again = await snapshot(w)
    note('Alex again', again)
    note('Alex data intact and separate from Bea', again.zoom === 1.25 && !again.presets.includes('Layout bea') && !again.historyUrls.some((u) => u.endsWith('/bea')) && again.historyUrls.some((u) => u.endsWith('/alex')))
    pk = await signOut(w)
  })

  await step('hidden revealed by username', async () => {
    await wait(1500)
    await fam.pickerClick({ selector: 'a[href*="user"]' }).catch(async () => fam.pickerClick({ selector: '.auto a' }))
    await wait(1200)
    note('form page', (await fam.pickerCards()).text.slice(0, 200))
    await fam.pickerType('input[name="u"]', 'ghost')
    await fam.pickerType('input[name="p"]', 'ghost-pass-1')
    await fam.pickerKey('Enter')
    w = await fam.waitFor(async () => { const x = await fam.window(); return x && x.port !== pk.port ? x : null }, 90000, 'Ghost window')
    await wait(2000)
    await fam.ev(w, setupBody('Ghost')).catch(() => {})
    const g = await snapshot(w)
    note('Ghost snapshot', g)
    note('Ghost sees no other profile and none of their data', g.managerRows.length === 0 && g.managerHidden && g.zoom !== 1.25 && g.zoom !== 0.9 && g.historyUrls.length === 0)
    await fam.shot(w, out('ghost-home'))
    pk = await signOut(w)
    await wait(1500)
    const cards2 = await fam.pickerCards()
    note('picker after Ghost signed out', cards2)
    note('picker lists Ghost after reveal+sign-out', JSON.stringify(cards2).includes('Ghost'))
    await fam.shot(pk, out('picker-after-ghost'))
  })
} catch (e) { note('FAIL', String(e.stack ?? e).slice(0, 700)) } finally {
  srv.close()
  writeFileSync(path.join(shotsDir, '162-qa3e-profiles-log.json'), JSON.stringify(log, null, 1))
  if (fam) await fam.stop()
  process.exit(0)
}
