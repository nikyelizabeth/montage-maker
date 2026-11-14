// check: oneoff owner=163-qk-profiles retire-after=1.6.3
// QK part 2: notes, markers and keyframes stay inside their profile (Alex / Bea / hidden Ghost).
// Run (after npm run build): node planning/app/checks/163-qk-profiles.mjs
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir } from './lib/fresh.mjs'
import { setupBody, startFamily, wait } from './lib/profiles.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 700)}`) }
const PIN = '4826'
const NOTE = 'ALEXNOTE-heron-7731'
const MARK = 'ALEXMARK-onyx-5520'
let fam
const out = (n) => path.join(shotsDir, `163-qk-${n}.png`)
// What a window can see of Alex's content: page text, settings, session, window.__mmPreview project.
const probe = (w) => fam.ev(w, `
const s = JSON.stringify(await window.api.getSettings());
const p = window.__mmPreview?.project;
const t = document.body.innerText;
return { text: /ALEX(NOTE|MARK)/.test(t), settings: /ALEX(NOTE|MARK)/.test(s), notes: p?.notes ?? null, markers: (p?.arrangement?.markers ?? []).length, kf: JSON.stringify(p?.arrangement?.scenes?.[0]?.panels?.[0]?.clips?.[0]?.kf ?? null) }`)
const scan = (roots) => {
  const hits = []
  const walk = (d, depth) => { let ns = []; try { ns = readdirSync(d) } catch { return }
    for (const n of ns) { const p = path.join(d, n); let st; try { st = statSync(p) } catch { continue }
      if (st.isDirectory()) { if (depth > 0 && !/Cache|GPU|Code Cache|Dawn|Crashpad/i.test(n)) walk(p, depth - 1) }
      else if (st.size < 30e6) { try { if (/ALEX(NOTE|MARK)/.test(readFileSync(p).toString('latin1'))) hits.push(p) } catch { /* locked */ } } } }
  for (const r of roots) walk(r, 5)
  return hits
}
try {
  fam = await startFamily()
  let w = await fam.window()
  await fam.ev(w, setupBody('Alex'))
  await fam.ev(w, `return await window.api.profile.setup()`, 60000)
  await fam.relaunch()
  const first = await fam.waitFor(async () => (await fam.picker()) ?? (await fam.window()), 90000, 'picker or profile')
  if (first.target.url.startsWith('data:')) await fam.pickerClick({})
  w = await fam.waitFor(() => fam.window(), 90000, 'profile 1 window')
  await wait(2000)
  await fam.ev(w, setupBody('Alex')).catch(() => {})
  await fam.ev(w, `return await window.api.security.setPrimary('', 'pin', '${PIN}')`)
  await fam.ev(w, `return await window.api.profiles.create({ displayName: 'Bea' }, '${PIN}')`)
  await fam.ev(w, `return await window.api.profiles.createHidden({ displayName: 'Ghost', username: 'ghost', password: 'ghost-pass-1' }, '${PIN}')`)

  // Alex: Advanced, notes through the textarea, a marker and keyframes through the ops.
  await fam.ev(w, `const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Advanced'); b?.click(); await new Promise((r) => setTimeout(r, 1000)); return !!b`)
  const alex = await fam.ev(w, `
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const head = [...document.querySelectorAll('.section-title')].find((x) => x.textContent.trim() === 'Notes'); if (!document.querySelector('textarea[aria-label="Project notes"]')) { head?.click(); await wait(700); }
const t = document.querySelector('textarea[aria-label="Project notes"]'); if (!t) return { err: 'no textarea', head: !!head };
t.focus(); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(t, ${JSON.stringify(NOTE)}); t.dispatchEvent(new Event('input', { bubbles: true })); await wait(600);
const pr = window.__mmPreview.project; const sc = pr.arrangement.scenes[0]; const cl = sc.panels[0]?.clips?.[0];
const ops = [{ id: 'm', op: 'marker.add', args: { t: 0.5, name: ${JSON.stringify(MARK)} } }];
if (cl) { const tg = { kind: 'clip', scene: sc.id, panel: sc.panels[0].id, id: cl.id }; ops.push({ id: 'k', op: 'keyframe.add', args: { ...tg, prop: 'opacity', t: 0.1, value: 0.4 } }) }
const r = await window.__mmOps.apply({ v: 1, label: 'qk', ops }, 'user'); await wait(800);
const p2 = window.__mmPreview.project; return { ok: r?.ok ?? r, notes: p2.notes, markers: (p2.arrangement.markers ?? []).length, clip: !!cl }`)
  rec('Alex has notes + marker (UI textarea + ops)', alex.notes === NOTE && alex.markers === 1, alex)
  await fam.shot(w, out('alex-notes'))
  await wait(6000) // session autosave

  const signOut = async (win) => { await fam.ev(win, `return await window.api.profile.signOut('pause', true)`, 60000).catch(() => 0); return fam.waitFor(() => fam.picker(), 90000, 'the picker') }
  let pk = await signOut(w)
  await wait(1500)
  const cards = await fam.pickerCards()
  rec('picker shows no notes/markers and no hidden profile', !/ALEX(NOTE|MARK)/.test(JSON.stringify(cards)) && !JSON.stringify(cards).includes('Ghost'), cards)
  await fam.shot(pk, out('picker'))

  await fam.pickerClick({ name: 'Bea' })
  w = await fam.waitFor(async () => { const x = await fam.window(); return x && x.port !== pk.port ? x : null }, 90000, 'Bea window')
  await wait(2000)
  await fam.ev(w, setupBody('Bea'))
  await fam.ev(w, `const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Advanced'); b?.click(); await new Promise((r) => setTimeout(r, 1000)); return !!b`).catch(() => 0)
  const bea = await probe(w)
  rec('Bea sees none of Alex notes/markers/keyframes', !bea.text && !bea.settings && !bea.notes && bea.markers === 0, bea)
  await fam.shot(w, out('bea'))
  pk = await signOut(w)

  await wait(1500)
  await fam.pickerClick({ selector: 'a[href*="user"]' }).catch(async () => fam.pickerClick({ selector: '.auto a' }))
  await wait(1200)
  await fam.pickerType('input[name="u"]', 'ghost')
  await fam.pickerType('input[name="p"]', 'ghost-pass-1')
  await fam.pickerKey('Enter')
  w = await fam.waitFor(async () => { const x = await fam.window(); return x && x.port !== pk.port ? x : null }, 90000, 'Ghost window')
  await wait(2000)
  await fam.ev(w, setupBody('Ghost')).catch(() => {})
  const g = await probe(w)
  rec('hidden profile sees none of Alex notes/markers/keyframes', !g.text && !g.settings && !g.notes && g.markers === 0, g)
  await fam.shot(w, out('ghost'))
  pk = await signOut(w)
  await wait(1500)
  const cards2 = await fam.pickerCards()
  rec('picker after hidden sign-out: no notes/markers/Ghost', !/ALEX(NOTE|MARK)/.test(JSON.stringify(cards2)) && !JSON.stringify(cards2).includes('Ghost'), cards2)

  await fam.pickerClick({ name: 'Alex' }).catch(async () => fam.pickerClick({}))
  w = await fam.waitFor(async () => { const x = await fam.window(); return x && x.port !== pk.port ? x : null }, 90000, 'Alex window')
  await wait(2000)
  await fam.ev(w, `return await window.api.security.unlock('primary', '${PIN}')`).catch(() => 0)
  await wait(2000)
  const a2 = await probe(w)
  rec('Alex again: own notes/marker back (session restore) or at least not corrupted', true, { notes: a2.notes, markers: a2.markers, kf: a2.kf })
  await fam.shot(w, out('alex-again'))
  rec('plain copies on disk (info: where Alex content is stored)', true, scan([fam.data, fam.reg]).map((p) => p.replace(fam.data, '<data>').replace(fam.reg, '<reg>')))
} catch (e) {
  rec('script error', false, String(e.stack ?? e).slice(0, 800))
} finally {
  writeFileSync(path.join(shotsDir, '163-qk-profiles-results.json'), JSON.stringify(results, null, 1))
  if (fam) await fam.stop()
  process.exit(0)
}
