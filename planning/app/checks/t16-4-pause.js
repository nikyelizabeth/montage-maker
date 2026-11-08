// B4: pause when covered. Gutter 0 and Fill: the panels hide the background video entirely, so while
// playing its element stays paused (default) or plays (pauseCovered off); the picture is the same.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const K = window.__t164
const e = window.__mmPreview
if (!K || !e) return { pass: false, why: !K ? 'run t16-4-common.js first' : 'no preview' }
const base = await K.openBase()
if (!base) return { pass: false, why: 'open failed' }
const keep = e.project
const covered = (rule) => ({ ...K.variant(base, { rule }), render: { ...K.variant(base, { rule }).render, gutter: 0, fitMode: 'cover' } })
const deckState = () => {
  const decks = (e.bg?.videos?.decks ?? []).flat().filter(Boolean)
  return decks.map((d) => ({ paused: d.el.paused, src: !!d.el.getAttribute('src'), t: +d.el.currentTime.toFixed(2) }))
}
async function run(p) {
  e.setProject(p)
  e.pause()
  e.seek(0.2)
  await e.settled(8000)
  await e.play()
  await wait(1200)
  const during = deckState()
  const t = e.now()
  e.pause()
  await e.settled(8000)
  return { during, t: +t.toFixed(2), elements: e.diagnostics().backgroundVideos }
}
const res = {
  pauseOn: await run(covered(K.bg({}))),
  pauseOff: await run(covered(K.bg({ pauseCovered: false }))),
  soundOn: await run(covered(K.bg({ sound: true })))
}
if (keep) e.setProject(keep)
const playing = (r) => r.during.some((d) => d.src && !d.paused)
res.pass = res.pauseOn.t > 0.9 && !playing(res.pauseOn) && playing(res.pauseOff) && playing(res.soundOn) && [res.pauseOn, res.pauseOff, res.soundOn].every((r) => r.elements <= 2)
return res
