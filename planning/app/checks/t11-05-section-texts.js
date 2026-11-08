// From the Layout section: "Edit in preview" opens the mode for the scene at the playhead (scene 1,
// 2×1, at 2 s). Panel 1's right edge dragged to a quarter of the frame: its two panel texts (T6, T8,
// "Your text") are drawn inside the narrower panel (screenshot); frame texts stay where they were.
const H = window.__t11
;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Keep changes')?.click()
// Leave the mode if an earlier check left it open.
H.barBtn('Done')?.click()
await H.seek(2)
const sec = document.querySelector('[data-section="layout"]')
if (sec?.classList.contains('closed')) sec.querySelector('.section-toggle')?.click()
await H.wait(300)
const btn = [...document.querySelectorAll('[data-section="layout"] button')].find((b) => b.textContent.trim() === 'Edit in preview')
btn?.click()
await H.wait(400)
const si = H.proj().arrangement.scenes.findIndex((s) => s.id === 's1')
const open = !!H.layer()
const bar = H.bar()
await H.clickPic(0.1, 0.15)
const r = document.querySelector('.layout-box.sel .layout-handle.r')
await H.drag([0.5, 0.5], [0.25, 0.5], {}, 8, true, r)
const rects = H.rects(si)
const res = { section: !!sec, btn: !!btn, open, bar, sel: document.querySelector('.layout-box.sel')?.dataset.panel, rects, undo: H.undoLabel() }
res.pass = !!btn && open && /scene 1/.test(bar ?? '') && /2×1/.test(bar ?? '') && rects[0][2] <= 330 && rects[1][0] === 640 && /Resize panel/.test(res.undo ?? '')
return res
