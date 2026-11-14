// check: oneoff owner=session-new-music-recovery retire-after=never
// INVESTIGATE-session-null-for-new-music-project cp1/cp2: does crash recovery restore an unsaved NEW music project?
// Built app, isolated data. Home › New music (BPM 137) › Create, then a hard kill (no graceful quit) and a restart.
// Session autosave interval is the default (60 s, src/shared/autosavePolicy.ts). Writes planning/app/shots/session-new-music-recovery.json.
// Run (after npm run build): node planning/app/checks/session-new-music-recovery.mjs
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const out = { measuredAt: new Date().toISOString(), checks: [], samples: [] }
const check = (name, ok, info) => { out.checks.push({ name, ok: !!ok, info }); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`, info ? JSON.stringify(info) : '') }
const sessionInfo = `const s = await window.api.getSession(); if (!s) return null; const m = s.project?.music; const j = m ? JSON.stringify(m) : '';
return { filePath: s.filePath ?? null, hasMusic: !!m, bpm137: /"bpm":137\\b/.test(j), musicBytes: j.length }`

let app
try {
  app = await startFresh({ port: 9483, env: { MM_FLAG_MUSIC_STUDIO: '1' } })
  const made = await app.ev(`const until = async (f, ms) => { for (let i = 0; i < ms / 50; i++) { const v = f(); if (v) return v; await new Promise((r) => setTimeout(r, 50)) } return null };
const card = await until(() => document.querySelector('[data-hub="new-music"]'), 10000); if (!card) return { err: 'no-new-music-card' };
card.click();
const bpm = await until(() => document.querySelector('[data-testid="nm-bpm"]'), 5000); if (!bpm) return { err: 'no-nm-bpm' };
Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(bpm, '137'); bpm.dispatchEvent(new Event('input', { bubbles: true }));
await new Promise((r) => setTimeout(r, 200));
document.querySelector('[data-testid="nm-create"]').click();
const pill = await until(() => /Music/.test(document.querySelector('.studio-bar .studio-pill')?.textContent ?? '') || null, 10000);
return pill ? { ok: true } : { err: 'not-in-music-studio' }`, 30000)
  check('new music project created (BPM 137) and Music studio shown', made?.ok, made)
  const t0 = Date.now()
  // Sample the recovery session every 5 s for 75 s: it must appear within the autosave interval (60 s).
  let firstAt = null
  for (let i = 0; i <= 15; i++) {
    const s = await app.ev(sessionInfo, 5000).catch((e) => ({ err: String(e) }))
    const at = Math.round((Date.now() - t0) / 1000)
    out.samples.push({ at, s })
    if (s?.hasMusic && firstAt === null) firstAt = at
    if (i < 15) await wait(5000)
  }
  check('recovery session holds the new music project within the 60 s autosave interval', firstAt !== null && firstAt <= 66, { firstAt })
  // Crash: hard kill (no graceful quit, so no quit-time flush), then start again.
  await app.restart()
  await wait(3000)
  const back = await app.ev(sessionInfo, 5000).catch((e) => ({ err: String(e) }))
  const pill = await app.ev(`for (let i = 0; i < 100; i++) { const t = document.querySelector('.studio-bar .studio-pill')?.textContent ?? ''; if (/Music/.test(t)) return t; await new Promise((r) => setTimeout(r, 100)) } return document.querySelector('.studio-bar .studio-pill')?.textContent ?? null`, 15000)
  const bpmShown = await app.ev(`return [...document.querySelectorAll('input, [data-testid]')].some((e) => (e.value ?? e.textContent ?? '').trim() === '137' || /\\b137\\b/.test(e.getAttribute?.('aria-label') ?? ''))`, 5000).catch(() => null)
  check('after a hard kill and restart the song (BPM 137) is restored', back?.hasMusic && back?.bpm137, { back, pill, bpmShown })

  // Continuous editing: toggle track 1 mute every 10 s for 90 s (never idle for the 60 s interval), then hard kill.
  // A pure trailing debounce never writes here; with maxWait the session holds an edit made in the last interval.
  // Session's track-1 mute flag (what a crash would restore).
  const sessMute = `const s = await window.api.getSession(); const t = s?.project?.music?.tracks?.[0]; return t ? !!t.mute : null`
  const burst = []
  let toggles = 0
  // Let the restore's own write land first, so the burst starts with nothing pending (deadline = first toggle + 60 s,
  // which falls after toggle 9 of the 7 s rhythm: an odd count, so a write shows as mute = true).
  await wait(65_000)
  const c0 = Date.now()
  for (let i = 0; i < 13; i++) {
    const r = await app.ev(`const b = document.querySelector('[data-testid="arr-mute"]'); if (!b) return false; b.click(); return true`, 5000).catch(() => false)
    if (r) toggles++
    await wait(7_000)
    burst.push({ at: Math.round((Date.now() - c0) / 1000), toggles, session: await app.ev(sessMute, 5000).catch(() => 'err') })
  }
  const changes = burst.filter((b, i) => i > 0 && b.session !== burst[i - 1].session).length + (burst[0]?.session === true ? 1 : 0)
  out.continuous = { toggles, burst, sessionChanges: changes }
  check('continuous editing: 13 mute toggles, 7 s apart, ran', toggles === 13, { toggles })
  check('continuous editing: the recovery session was written during the 91 s edit burst (not starved)', changes >= 1, { changes, burst })
  await app.restart()
  await wait(3000)
  const after = await app.ev(sessMute, 5000).catch((e) => String(e))
  const sess = await app.ev(sessionInfo, 5000).catch((e) => ({ err: String(e) }))
  out.continuous.afterRestart = { mute: after, sess }
  check('continuous editing: after a hard kill the restored song is the last session write (BPM 137 kept)', !!sess?.bpm137 && after === burst.at(-1)?.session, { after, last: burst.at(-1), sess })
} catch (e) {
  check('run', false, { error: String(e?.stack ?? e) })
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 'session-new-music-recovery.json'), JSON.stringify(out, null, 2))
  process.exitCode = out.checks.every((c) => c.ok) ? 0 : 1
}
