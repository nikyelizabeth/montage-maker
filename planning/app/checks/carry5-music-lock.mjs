// check: oneoff owner=carry5-music-lock retire-after=never
// DAW-CARRY-5b CP5: music pop-outs and the lock. With the lock enabled (isolated data): the Arrangement, Music mixer and Piano roll
// pop-outs carry no path in their titles or headers; locking closes all three; a decoy unlock brings none back (and shows no
// remembered layout); unlocking the real PIN again leaves the app usable. Isolated data (startFresh).
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'
const app = await startFresh({ port: 9396, env: { MM_ENABLE_LOCK: '1', MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const KINDS = ['arrangement', 'musicMixer', 'pianoRoll']
const isKind = (k) => (t) => new RegExp(`[?&]view=${k}(&|$)`).test(t.url)
const openKinds = async () => { const t = await app.targets(); return KINDS.filter((k) => t.some(isKind(k))) }
const anyView = async () => (await app.targets()).filter((t) => /[?&]view=/.test(t.url)).length
const until = async (fn, ms = 6000) => { const end = Date.now() + ms; let v; while (Date.now() < end) { v = await fn(); if (v) return v; await wait(250) } return v }
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`)
  await wait(600)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`)
  await wait(2400)
  // Content, so the song counts as open for Remember pop-outs (the decoy must still restore nothing).
  await app.ev(`document.querySelector('[data-testid="lower-tab-piano"]')?.click(); await new Promise((r) => setTimeout(r, 300)); document.querySelector('[data-testid="midi-new-clip"]').click(); return true`)
  await wait(1200)
  await app.ev(`for (const k of ${JSON.stringify(KINDS)}) await window.api.workspace.popOut(k); return true`)
  check('Arrangement, Music mixer and Piano roll pop-outs open', (await until(async () => (await openKinds()).length === 3)) === true, await openKinds())
  await wait(1200)
  for (const k of KINDS) {
    const h = await app.evOn(isKind(k), `return { title: document.title, head: document.querySelector('.view-head')?.textContent ?? '' }`)
    check(`${k}: window title and header carry no path`, !/[\\/]|\.montage|\.mmproj|[A-Z]:/i.test(h.title + h.head), h)
  }
  // PIN + decoy PIN, then lock.
  const p = await app.ev(`return await window.api.security.setPrimary('', 'pin', '7391')`)
  const d = await app.ev(`return await window.api.security.setDecoy('7391', 'primary', '2580')`)
  check('a PIN and a decoy PIN are set', p?.ok !== false && d?.ok !== false, { p, d })
  await app.ev(`await window.api.security.lock(); return 1`)
  check('locking closes every music pop-out', (await until(async () => (await anyView()) === 0)) === true, await openKinds())
  await app.shot(path.join(shotsDir, 'carry5-music-locked-1366.png'))
  // Decoy unlock: no pop-out comes back, the window state reports none.
  const u = await app.ev(`return await window.api.security.unlock('primary', '2580')`)
  await wait(3000)
  const st = await app.ev(`const s = await window.api.security.get(); return { locked: s.locked, decoy: s.decoy }`)
  check('the decoy PIN opens a decoy session', st?.decoy === true && st?.locked === false, { u, st })
  // The decoy may not even ask for the window state (refused by the decoy gate); either way no window is open.
  const decoyState = await app.ev(`try { return (await window.api.workspace.state()).length } catch (e) { return 'refused' }`)
  check('nothing is restored in the decoy session', (await anyView()) === 0 && (decoyState === 0 || decoyState === 'refused'), { open: await openKinds(), decoyState })
  const decoyPop = await app.ev(`try { return await window.api.workspace.popOut('arrangement') } catch (e) { return 'refused' }`)
  await wait(1500)
  check('a music pop-out cannot be opened in the decoy session', (await anyView()) === 0, { decoyPop })
  // Back to the real session.
  await app.ev(`await window.api.security.lock(); return 1`)
  await wait(1000)
  const r = await app.ev(`return await window.api.security.unlock('primary', '7391')`)
  await wait(2500)
  const st2 = await app.ev(`const s = await window.api.security.get(); return { locked: s.locked, decoy: s.decoy }`)
  check('the real PIN unlocks the real session', st2?.locked === false && !st2?.decoy, { r, st2 })
  // The music pop-out still opens (and is closed again by the next lock).
  await app.ev(`await window.api.workspace.popOut('musicMixer'); return true`)
  check('a music pop-out opens again after the real unlock', (await until(async () => (await openKinds()).includes('musicMixer'))) === true, await openKinds())
  await app.ev(`await window.api.security.lock(); return 1`)
  check('and the next lock closes it', (await until(async () => (await anyView()) === 0)) === true, await openKinds())
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'carry5-music-lock-failure.png')).catch(() => {})
} finally { await app.stop() }
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
