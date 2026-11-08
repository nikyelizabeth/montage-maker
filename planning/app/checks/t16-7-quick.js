// B7: Quick mode → Titles: Add intro inserts an intro at the start (3 s, its title, one undo step);
// a second intro goes after it; Add outro goes at the end with "Thanks for watching" and a fade.
const H = window.__t16
H.btn('Quick')?.click()
await H.wait(500)
const sec = await H.open('text')
if (!sec) return { pass: false, why: 'no Titles section' }
const before = H.scenes()
const len0 = H.proj().arrangement.duration
H.btn('Add intro', sec)?.click()
await H.wait(400)
const undo1 = H.undoLabel()
H.btn('Add intro', sec)?.click()
await H.wait(400)
H.btn('Add outro', sec)?.click()
await H.wait(400)
const after = H.scenes()
const texts = H.proj().arrangement.texts ?? []
const textOf = (id) => texts.find((t) => t.scene === id)?.blocks[0]?.text ?? null
const list = [...sec.querySelectorAll('.card-list li .layer-name')].map((x) => x.textContent)
const res = {
  before: before.length,
  after: after.map((s) => ({ id: s.id, dur: s.dur, tpl: s.card?.template ?? null, inherit: !!s.card?.inherit, fx: s.fx })),
  added: +(H.proj().arrangement.duration - len0).toFixed(3),
  undo1,
  intro: textOf(after[0].id),
  outro: textOf(after[after.length - 1].id),
  list,
  tourStep: !!document.querySelector('[data-section=text] .texts > .row')
}
await H.seek(1.5)
res.pass =
  after.length === before.length + 3 &&
  after[0].card?.template === 'intro' && after[1].card?.template === 'intro' && after[after.length - 1].card?.template === 'outro' &&
  after[0].dur === 3 && res.added === 9 &&
  res.intro === 'Title' && res.outro === 'Thanks for watching' &&
  after[after.length - 1].fx.includes('sceneTransition') &&
  /Add intro/.test(undo1 ?? '') && list.length === 3 && res.tourStep
return res
