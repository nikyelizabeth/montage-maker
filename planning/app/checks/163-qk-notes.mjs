// check: oneoff owner=163-qk-notes retire-after=1.6.3
// QK part 1: Project Notes (write, save, reopen) and a protected project with notes + markers + keyframes.
// Run (after npm run build): node planning/app/checks/163-qk-notes.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 700)}`) }
let app
const shot = (n) => app.shot(path.join(shotsDir, `163-qk-${n}.png`))
const NOTE = 'SECRETNOTE-zebra-4471 call the client'
const MARK = 'SECRETMARK-quartz-9902'
const PW = 'qk-pass-Word-1'
try {
  app = await startFresh({ port: 9376 })
  const file = await app.makeProject({ name: 'qk', sceneLength: 4, panels: [
    { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' },
    { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }
  ] })
  await app.open(file)
  await wait(1500)
  await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Advanced'); b?.click(); return !!b`)
  await wait(1200)

  // Notes: find the textarea (may sit in a collapsed Inspector section).
  let ta = await app.ev(`return !!document.querySelector('textarea[aria-label="Project notes"]')`)
  if (!ta) {
    const opened = await app.ev(`
const c = [...document.querySelectorAll('.section-title')].find((x) => x.textContent.trim() === 'Notes');
c?.click(); await new Promise((r) => setTimeout(r, 700)); return { clicked: c?.textContent.trim() ?? null, now: !!document.querySelector('textarea[aria-label="Project notes"]') }`)
    console.log('open notes', JSON.stringify(opened))
    ta = opened.now
  }
  rec('Notes textarea reachable in Advanced mode', ta, null)
  if (ta) {
    // Type like a user: focus, insertText through CDP is not exposed here; use the native setter + input event.
    await app.ev(`
const t = document.querySelector('textarea[aria-label="Project notes"]'); t.focus();
Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(t, ${JSON.stringify(NOTE)});
t.dispatchEvent(new Event('input', { bubbles: true })); return 1`)
    await wait(600)
    const n = await app.ev(`return window.__mmPreview.project.notes ?? null`)
    rec('typed notes reach the project', n === NOTE, n)
    await shot('01-notes')
  }

  // Marker + keyframe through the same ops the UI uses.
  const ops = await app.ev(`
const sc = window.__mmPreview.project.arrangement.scenes[0]; const p = sc.panels[0]; const cl = p.clips[0];
const t = { kind: 'clip', scene: sc.id, panel: p.id, id: cl.id };
const r = await window.__mmOps.apply({ v: 1, label: 'qk', ops: [
  { id: 'm', op: 'marker.add', args: { t: 1.5, name: ${JSON.stringify(MARK)}, note: 'marker note QK' } },
  { id: 'k0', op: 'keyframe.add', args: { ...t, prop: 'opacity', t: 0.5, value: 0.3 } },
  { id: 'k1', op: 'keyframe.add', args: { ...t, prop: 'opacity', t: 2, value: 1 } } ] }, 'user');
await new Promise((r) => setTimeout(r, 600));
const pr = window.__mmPreview.project;
return { ok: r?.ok ?? r, markers: pr.arrangement.markers, kf: pr.arrangement.scenes[0].panels[0].clips[0].kf }`)
  rec('marker and keyframes added', !!ops.markers?.length && !!ops.kf?.opacity, ops)
  await shot('02-markers')

  // Unprotected save + reopen: notes survive.
  const saved = await app.ev(`const p = JSON.parse(JSON.stringify(window.__mmPreview.project)); return await window.api.saveProject(p, { filePath: ${JSON.stringify(file)} })`)
  rec('unprotected save', !!saved, saved)
  const plain = readFileSync(file, 'utf8')
  rec('unprotected file holds notes (control)', plain.includes(NOTE) && plain.includes(MARK), null)
  await app.open(file)
  await wait(1500)
  const re = await app.ev(`const p = window.__mmPreview.project; return { notes: p.notes ?? null, markers: (p.arrangement.markers ?? []).map((m) => m.name), kf: !!p.arrangement.scenes[0].panels[0].clips[0].kf?.opacity }`)
  rec('reopen restores notes, markers, keyframes', re.notes === NOTE && re.markers.includes(MARK) && re.kf, re)

  // Protect and save.
  const prot = await app.ev(`
const rec = await window.api.project.protect(${JSON.stringify(PW)}, false, ${JSON.stringify(file)});
const p = JSON.parse(JSON.stringify(window.__mmPreview.project));
const out = await window.api.saveProject(p, { filePath: ${JSON.stringify(file)}, protection: rec.record });
return { out, keys: Object.keys(rec) }`, 60000)
  rec('protected save', !!prot.out, prot)
  const raw = readFileSync(file)
  const txt = raw.toString('latin1')
  const leaks = [NOTE, 'SECRETNOTE', MARK, 'SECRETMARK', 'marker note QK', 'opacity', 'photo01'].filter((s) => txt.includes(s))
  rec('protected file has no plain text of notes/markers/keyframes/media names', leaks.length === 0, { leaks, bytes: raw.length, head: txt.slice(0, 120) })

  // Reopen locked: nothing visible.
  await app.open(file).catch((e) => console.log('open (locked) threw as expected?', String(e.message).slice(0, 200)))
  await wait(1500)
  const locked = await app.ev(`const t = document.body.innerText; return { hasNote: t.includes('SECRET'), hasMark: t.includes('quartz'), text: t.replace(/\\s+/g, ' ').slice(0, 300), pw: !!document.querySelector('input[type=password]') }`).catch((e) => ({ err: String(e) }))
  rec('locked state shows no notes/markers', !locked.hasNote && !locked.hasMark, locked)
  await shot('03-locked')
  const lockedProj = await app.ev(`const p = window.__mmPreview?.project; return { notes: p?.notes ?? null, markers: p?.arrangement?.markers?.length ?? 0 }`).catch(() => null)
  rec('locked: Preview holds no notes/markers', !lockedProj || (!lockedProj.notes && !lockedProj.markers), lockedProj)

  // Unlock with password: content returns.
  if (process.env.QK_API) {
    const un = await app.ev(`const r = await window.api.project.unlockFile(${JSON.stringify(file)}, ${JSON.stringify(PW)}); const p = r.project ?? r; return { err: r.error ?? null, notes: p?.notes ?? null, markers: (p?.arrangement?.markers ?? []).map((m) => m.name) }`, 60000)
    rec('correct password restores notes and markers', un.notes === NOTE && un.markers.includes(MARK), un)
  }
  // Unlock through the dialog like a user, then see whether the autosaved session is sealed.
  const ui = await app.ev(`
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const inp = document.querySelector('.modal input[type=password], [role=dialog] input[type=password]'); if (!inp) return { dialog: false };
inp.focus(); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, ${JSON.stringify(PW)}); inp.dispatchEvent(new Event('input', { bubbles: true })); await wait(300);
const b = [...document.querySelectorAll('.modal button, [role=dialog] button')].find((x) => /^Unlock$/i.test(x.textContent.trim())); b?.click(); await wait(4000);
const p = window.__mmPreview.project; return { dialog: true, clicked: !!b, notes: p.notes ?? null, stillDialog: !!document.querySelector('.modal input[type=password]') }`, 60000)
  rec('unlock dialog opens the project with notes', ui.dialog && ui.notes === NOTE && !ui.stillDialog, ui)
  await app.ev(`const t = document.querySelector('.section-title'); return 1`)
  await shot('04-unlocked')
  await app.ev(`const t = window.__mmPreview.project; await window.api.saveSession?.(null).catch(() => 0); return 1`).catch(() => 0)
  await wait(8000)
  // Where do plain copies live? Scan the isolated data folder and the work folder.
  const { readdirSync, statSync } = await import('node:fs')
  const hits = []
  const walk = (d, depth) => { let ns = []; try { ns = readdirSync(d) } catch { return }
    for (const n of ns) { const p = path.join(d, n); let st; try { st = statSync(p) } catch { continue }
      if (st.isDirectory()) { if (depth > 0 && !/Cache|GPU|Code Cache|Dawn|Crashpad/i.test(n)) walk(p, depth - 1) }
      else if (st.size < 30e6) { try { const t = readFileSync(p).toString('latin1'); if (/SECRETNOTE|SECRETMARK/.test(t)) hits.push(p.replace(app.data, '<data>').replace(app.work, '<work>')) } catch { /* locked */ } } } }
  walk(app.data, 5); walk(app.work, 2)
  rec('plain copies of notes/markers on disk (info)', true, hits)
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, '163-qk-notes-results.json'), JSON.stringify(results, null, 1))
  process.exit(0)
}
