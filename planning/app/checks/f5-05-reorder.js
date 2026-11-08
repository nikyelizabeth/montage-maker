// F5b: undo the opacity change, then move the red layer below the video from its row menu (left in place).
const H = window.__f5
await H.undo()
const R = document.querySelector('.tl-scroll').getBoundingClientRect()
H.react('ContextMenu', R.left + 40, R.top + 52 + 9)
await H.wait(300)
const b = [...document.querySelectorAll('.context-menu button, [role="menu"] button, [role="menuitem"]')].find((x) => /Move layer down/.test(x.textContent))
b?.click()
await H.wait(800)
const v = H.stack().v
return { bottom: v.options[0], top: v.layers?.[0]?.options?.[0], undo: H.undoLabel() }
