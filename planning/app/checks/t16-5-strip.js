// B5: with the app opened on t16-5-bgsound.montage.json (project background video with sound on):
// the mixer shows the "Backgrounds" strip; the preview's events carry a 'background' event; the strip's
// M removes it from the preview events, S silences the music, ↺ resets; each is one undo step.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const e = window.__mmPreview
if (!e) return { pass: false, why: 'no preview' }
const btn = (t, root = document) => [...root.querySelectorAll('button')].find((b) => b.textContent.trim() === t)
if (!document.querySelector('.mixer-panel')) btn('Mixer')?.click()
await wait(500)
const panel = document.querySelector('.mixer-panel')
if (!panel) return { pass: false, why: 'mixer did not open' }
const section = [...panel.querySelectorAll('.mixer-section')].find((s) => s.querySelector('h4')?.textContent.trim() === 'Background sound')
if (!section) return { pass: false, why: 'no Background sound section', sections: [...panel.querySelectorAll('h4')].map((h) => h.textContent) }
section.scrollIntoView()
const chans = () => {
  const ev = e.events ?? []
  return { background: ev.filter((x) => x.channel === 'background').map((x) => ({ at: +x.at.toFixed(2), d: +x.duration.toFixed(2), in: +x.in.toFixed(2), loop: x.loop })), music: ev.filter((x) => x.channel === 'music').length }
}
const res = { initial: chans(), meter: !!section.querySelector('[data-meter="background"]') }
const mute = section.querySelector('button[aria-label="Mute Backgrounds"]')
const solo = section.querySelector('button[aria-label="Solo Backgrounds"]')
mute.click()
await wait(400)
res.muted = { ...chans(), pressed: mute.getAttribute('aria-pressed') }
mute.click()
await wait(400)
solo.click()
await wait(400)
res.soloed = { ...chans(), pressed: solo.getAttribute('aria-pressed') }
// Screenshot with the solo on.
return {
  ...res,
  pass:
    res.meter &&
    res.initial.background.length > 0 &&
    res.muted.background.length === 0 &&
    res.muted.pressed === 'true' &&
    res.soloed.background.length > 0 &&
    res.soloed.music === 0
}
