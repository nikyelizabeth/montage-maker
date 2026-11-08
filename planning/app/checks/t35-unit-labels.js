// Every short unit label (.muted/.unit in a field row) must be one line tall.
const spans = [...document.querySelectorAll('.field > .muted, .row > .muted, label > .muted, .unit')].filter((e) => e.offsetParent && e.textContent.trim().length <= 5)
const bad = spans
  .map((e) => ({ t: e.textContent.trim(), h: e.getBoundingClientRect().height, lh: parseFloat(getComputedStyle(e).lineHeight) || parseFloat(getComputedStyle(e).fontSize) * 1.3 }))
  .filter((x) => x.h > x.lh * 1.6)
return { width: window.innerWidth, checked: spans.length, bad }
