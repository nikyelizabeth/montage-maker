// Helpers on window.__t7 for the other t7 checks: drags with a real DataTransfer from a Media card to the picture.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const eng = () => window.__mmPreview
const proj = () => eng().project
const H = {
  wait,
  eng,
  proj,
  root: () => document.querySelector('.layer-handles'),
  at: (fx, fy) => { const r = document.querySelector('.layer-handles').getBoundingClientRect(); return { x: r.left + fx * r.width, y: r.top + fy * r.height } },
  cards: () => [...document.querySelectorAll('.panel.library .card')],
  label: () => document.querySelector('.preview-drop-label')?.textContent ?? null,
  labelRefused: () => !!document.querySelector('.preview-drop-label.refused'),
  highlight: () => { const el = document.querySelector('.panel-outline.drop'); if (!el) return null; const r = H.root().getBoundingClientRect(); const q = el.getBoundingClientRect(); return { x: +((q.left - r.left) / r.width).toFixed(3), y: +((q.top - r.top) / r.height).toFixed(3), w: +(q.width / r.width).toFixed(3), h: +(q.height / r.height).toFixed(3), refused: el.classList.contains('refused') } },
  undoLabel: () => { const b = document.querySelector('button[title^="Undo"]'); return b && !b.disabled ? b.title : null },
  undo: async () => { document.querySelector('button[title^="Undo"]').click(); await wait(300) },
  lanes: () => proj().arrangement.scenes.map((s) => ({ id: s.id, dur: +s.duration.toFixed(3), panels: s.panels.map((p) => ({ id: p.id, mirror: p.mirrorOf, clips: p.clips.map((c) => ({ id: c.id, src: c.sourceId, start: +c.start.toFixed(3), dur: +c.duration.toFixed(3), hold: +c.hold.toFixed(3), flip: c.flip ?? null })) })) })),
  /** Starts a drag on a Media card (dragstart with a fresh DataTransfer); returns it. */
  startDrag: (card) => { const dt = new DataTransfer(); card.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt })); return dt },
  over: async (dt, fx, fy, o = {}) => { const p = H.at(fx, fy); const el = document.elementFromPoint(p.x, p.y); const ev = new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt, clientX: p.x, clientY: p.y, ...o }); el.dispatchEvent(ev); await wait(120); return { prevented: ev.defaultPrevented, effect: dt.dropEffect } },
  drop: async (dt, fx, fy, o = {}) => { const p = H.at(fx, fy); const el = document.elementFromPoint(p.x, p.y); el.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt, clientX: p.x, clientY: p.y, ...o })); await wait(300) },
  end: (card, dt) => card.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: dt })),
  seek: async (t) => { eng().pause(); eng().seek(t); await wait(400) }
}
window.__t7 = H
await H.seek(1)
const p = proj()
return {
  resolution: p.render.resolution, layout: p.render.layout, media: p.media.map((m) => ({ id: m.id, kind: m.kind, nat: m.naturalDuration, path: m.path.slice(-30) })),
  cards: H.cards().length, lanes: H.lanes(), undo: H.undoLabel()
}
