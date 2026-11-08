// Snapshot of the timeline scroller (zoom shows as scrollWidth; scroll as scrollLeft/Top); first call saves, second compares.
const s = document.querySelector('.tl-scroll')
const snap = { has: !!s, scroller: s && [s.clientWidth, s.clientHeight, s.scrollLeft, s.scrollTop, s.scrollWidth], popped: document.body.innerText.includes('shown in a separate window') }
const prev = sessionStorage.getItem('dcSnap')
if (!prev) { sessionStorage.setItem('dcSnap', JSON.stringify(snap)); return { saved: snap } }
sessionStorage.removeItem('dcSnap')
return { before: JSON.parse(prev), after: snap, same: JSON.stringify(JSON.parse(prev).scroller) === JSON.stringify(snap.scroller) }
