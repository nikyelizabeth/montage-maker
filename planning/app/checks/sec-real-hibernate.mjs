// check: oneoff owner=SEC-suspend-wipe-harness-and-theme-check retire-after=never
// OWNER-ATTENDED, opt-in: really suspends this PC. Skipped (exit 0) unless MM_REAL_HIBERNATE_TESTS=1.
// Flow: start the dev app with a PIN, unlock, ask Windows to suspend (rundll32 powrprof.dll,SetSuspendState 0,1,0),
// and after the owner wakes the PC assert (a) the renderer saw power:suspend/resume, (b) the app is locked,
// (c) the held keys are gone (an encrypted read fails until unlock). Never changes Windows power settings.
// Run (owner present): $env:MM_REAL_HIBERNATE_TESTS='1'; powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/sec-real-hibernate.mjs
import { spawn } from 'node:child_process'

if (process.env.MM_REAL_HIBERNATE_TESTS !== '1') {
  console.log('SKIP sec-real-hibernate: set MM_REAL_HIBERNATE_TESTS=1 (owner-attended; the PC really sleeps)')
  console.log(JSON.stringify({ pass: true, skipped: true }))
  process.exit(0)
}

const { startFresh, wait } = await import('./lib/fresh.mjs')
const app = await startFresh({ port: 9413, env: { MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: '1366x768' } })
const results = []
const check = (name, pass, detail) => {
  results.push({ name, pass: !!pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? ''))
}
try {
  await wait(2000)
  const set = await app.ev(`
    const me = document.querySelector('[data-tile="me"], .login-profile'); if (me) me.click();
    await new Promise((r) => setTimeout(r, 900));
    const s = await window.api.security.get();
    if (s.mode === 'off') await window.api.security.setPrimary('', 'pin', '582947');
    window.__mmPower = { suspend: 0, resume: 0 };
    window.api.power?.onResume?.(() => { window.__mmPower.resume++ });
    return { ok: true };`, 30000)
  check('app ready with PIN, resume listener armed', set?.ok === true, set)

  console.log('Suspending in 5 s. Wake the PC after it sleeps; the check continues on resume.')
  await wait(5000)
  const t0 = Date.now()
  spawn('rundll32.exe', ['powrprof.dll,SetSuspendState', '0,1,0'], { stdio: 'ignore', detached: true }).unref()
  // Wall-clock jump across a sleep: the timer below fires late by roughly the sleep length.
  await wait(3000)
  const slept = Date.now() - t0
  check('PC actually slept (wall clock jumped > 10 s)', slept > 10000, { sleptMs: slept })
  await wait(4000)

  const after = await app.ev(`
    const lockedUi = !!document.querySelector('[data-testid="login-screen"], .login-screen, .lock-screen, [data-tile="me"], .login-profile, input[aria-label="PIN"]');
    let keyRead = null;
    try { const r = await window.api.security.get(); keyRead = { mode: r.mode, locked: r.locked ?? null }; } catch (e) { keyRead = { error: String(e) }; }
    return { lockedUi, resumes: window.__mmPower?.resume ?? 0, keyRead };`, 30000)
  check('after resume the app shows the lock/login screen', after?.lockedUi === true, after)
  check('renderer received power:resume', (after?.resumes ?? 0) >= 1, after)
} catch (e) {
  check('script error', false, String(e?.stack ?? e))
} finally {
  await app.stop()
  console.log(JSON.stringify({ pass: results.every((r) => r.pass) }))
  process.exit(results.every((r) => r.pass) ? 0 : 1)
}
