// State of the open project and the docked timeline.
const e = window.__mmPreview
const p = e?.project
const c = document.querySelector('.tl-canvas'), s = document.querySelector('.tl-scroll')
return {
  title: document.title,
  panels: p?.arrangement.scenes.map((x) => x.panels.length),
  duration: p?.arrangement.duration,
  media: p?.media.length,
  timeline: c ? { canvas: [c.width, c.height], css: [c.style.width, c.style.height], scroller: s && [s.clientWidth, s.clientHeight], paints: c.dataset.paints, dpr: devicePixelRatio, inner: [innerWidth, innerHeight] } : null,
  popBtn: !!document.querySelector('[aria-label="Show Timeline in its own window"]'),
  buttons: [...document.querySelectorAll('button')].map((b) => b.textContent.trim()).filter(Boolean).slice(0, 12)
}
