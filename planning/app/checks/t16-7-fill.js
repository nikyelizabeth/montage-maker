// B7: drop a Media card on the left (empty) panel of the inserted scene in the preview: it gets a clip
// of that file for the whole scene; the other panel stays empty; the scene keeps its length; one undo step.
const H = window.__t16
const idx = H.scenes().findIndex((s) => s.card && !s.card.template && s.panels.length === 2)
if (idx < 0) return { pass: false, why: 'no inserted scene with 2 panels' }
const sc = H.scenes()[idx]
await H.seek(sc.start + 1)
const card = H.cards()[2]
const want = H.proj().media[Number(card.querySelector('.index').textContent) - 1].id
const dt = H.startDrag(card)
const o = await H.over(dt, 0.25, 0.5)
const label = document.querySelector('.preview-drop-label')?.textContent ?? null
await H.drop(dt, 0.25, 0.5)
H.end(card, dt)
await H.wait(600)
const s = H.proj().arrangement.scenes[idx]
const clips = s.panels.map((p) => p.clips.map((c) => ({ src: c.sourceId, start: +c.start.toFixed(3), dur: +c.duration.toFixed(3) })))
const res = { label, over: o, clips, dur: s.duration, undo: H.undoLabel() }
await H.seek(sc.start + 1.5)
res.pass = clips[0].length === 1 && clips[0][0].src === want && clips[0][0].dur === sc.dur && clips[1].length === 0 && s.duration === sc.dur && !!res.undo
return res
