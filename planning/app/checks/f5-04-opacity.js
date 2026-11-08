// F5b: the top layer's opacity to 75 % from its row menu (left in place for the screenshot; the preview changes live).
const H = window.__f5
const R = document.querySelector('.tl-scroll').getBoundingClientRect()
H.react('ContextMenu', R.left + 40, R.top + 52 + 9)
await H.wait(300)
const b = [...document.querySelectorAll('.context-menu button, [role="menu"] button, [role="menuitem"]')].find((x) => /Opacity 75%/.test(x.textContent))
b?.click()
await H.wait(800)
const v = H.stack().v
return { opacity: v.layers?.[0]?.opacity, undo: H.undoLabel() }
