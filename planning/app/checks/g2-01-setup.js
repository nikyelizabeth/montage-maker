// G2: first scene of the f1 project gets a 5th panel that overlaps the four others (centre, half size), then reports the draw order.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
;[...document.querySelectorAll('button, a')].find((b) => /^Finish later$/.test(b.textContent.trim()))?.click()
await wait(800)
const eng = window.__mmPreview
eng.pause()
eng.seek(1)
await wait(600)
const sc = () => eng.project.arrangement.scenes[0]
const r = await window.__mmOps.apply({ v: 1, label: 'g2 setup', ops: [{ id: 'a', op: 'panel.add', args: {} }, { id: 'b', op: 'scene.addPanel', args: { id: sc().id, x: 0.25, y: 0.25, w: 0.5, h: 0.5 } }] }, 'user')
await wait(900)
document.querySelector('.preview')?.scrollIntoView({ block: 'center' })
return { ok: r?.ok ?? r, panels: sc().panels.map((q) => ({ id: q.id, z: q.z ?? null })), kind: sc().layout.kind, sceneId: sc().id }
