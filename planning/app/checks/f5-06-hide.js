// F5b: undo the move, then hide the red layer with its eye (left in place for the screenshot); Properties card opened on the layer list.
const H = window.__f5
await H.undo()
const R = document.querySelector('.tl-scroll').getBoundingClientRect()
H.react('PointerDown', R.left + 8, R.top + 52 + 9)
await H.wait(800)
const v = H.stack().v
return { redEnabled: v.layers?.[0]?.enabled, undo: H.undoLabel() }
