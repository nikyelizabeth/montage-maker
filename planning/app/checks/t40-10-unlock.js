// T40 step 2: the legacy folder started with profiles on. Report state, unlock with the PIN if locked.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
out.before = await window.api.security.get().then((s) => ({ mode: s.mode, locked: s.locked }))
out.text = document.body.innerText.slice(0, 200)
if (out.before.locked) {
  out.unlock = await window.api.security.unlock('primary', '4821').then((r) => JSON.stringify(r).slice(0, 80))
  await wait(1500)
  out.after = await window.api.security.get().then((s) => ({ mode: s.mode, locked: s.locked }))
}
out.profileSetupState = await window.api.profiles.list().then((l) => ({ available: l.available, rows: l.rows.length })).catch((e) => String(e))
return out
