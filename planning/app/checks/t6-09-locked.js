// A locked text (locked in the Text panel list): no editor (Enter, double-click), no nudge, no drag, no Delete; a note says why.
const H = window.__t6
const out = {}
const id = H.proj().arrangement.texts.at(-1).id
const me = () => H.proj().arrangement.texts.find((x) => x.id === id)
// Select it from the Text panel list (top first), then lock it there.
const ts = H.proj().arrangement.texts
document.querySelectorAll('.layer-list li')[ts.length - 1 - ts.findIndex((x) => x.id === id)]?.click()
await H.wait(250)
const lockBtn = document.querySelector('.layer-list li[aria-selected="true"] button[aria-label^="Lock"]')
if (!lockBtn) return { pass: false, error: 'no lock button on the selected row' }
lockBtn.click(); await H.wait(300)
out.locked = !!me().locked
const p0 = JSON.stringify(me())
const u0 = H.undoLabel()
const note = () => document.querySelector('.layer-handles .preview-badge')?.textContent ?? null
// Enter.
H.root().focus()
H.key(H.root(), 'Enter'); await H.wait(250)
out.enter = { editor: !!H.area(), note: note() }
// Double-click on its box.
const b = H.selBox()
const c = H.at(b.x + b.w / 2, b.y + b.h / 2)
for (let i = 0; i < 2; i++) { const el = document.elementFromPoint(c.x, c.y); H.ptr(el, 'pointerdown', c.x, c.y); H.ptr(el, 'pointerup', c.x, c.y, { buttons: 0 }); await H.wait(80) }
await H.wait(250)
out.dbl = { editor: !!H.area(), note: note() }
// Arrows, Shift+arrow, Delete.
H.root().focus()
for (const [k, o] of [['ArrowRight', {}], ['ArrowDown', { shiftKey: true }], ['Delete', {}]]) { H.key(H.root(), k, o); await H.wait(80) }
await H.wait(200)
out.keys = { unchanged: JSON.stringify(me() ?? null) === p0, note: note() }
// Drag its box.
await H.drag([b.x + b.w / 2, b.y + b.h / 2], [b.x + b.w / 2 + 0.1, b.y + b.h / 2], {}, 8)
out.drag = { unchanged: JSON.stringify(me() ?? null) === p0 }
out.undoUnchanged = H.undoLabel() === u0
out.boxLockedClass = !!document.querySelector('.layer-box.text-box.locked')
out.pass = out.locked && !out.enter.editor && /locked/.test(out.enter.note ?? '') && !out.dbl.editor && /locked/.test(out.dbl.note ?? '') && out.keys.unchanged && /locked/.test(out.keys.note ?? '') && out.drag.unchanged && out.undoUnchanged
return out
