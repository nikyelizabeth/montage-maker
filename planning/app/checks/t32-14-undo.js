const H = window.__t32
const wait = H.wait
const st = () => { const s = H.eng().project.arrangement.scenes[0]; return { layout: s.layout.kind, panels: s.panels.map((x) => `${x.index}:${x.opacity ?? '-'}`).join(' ') } }
const click = async (sel) => { const b = document.querySelector(sel); b?.click(); await wait(900) }
const out = { start: st() }
await click('button[title^="Undo"]'); out.undo1 = st()
await click('button[title^="Redo"]'); out.redo1 = st()
await click('button[title^="Undo"]'); await click('button[title^="Undo"]'); out.undo2 = st()
await click('button[title^="Redo"]'); await click('button[title^="Redo"]'); out.redo2 = st()
return out
