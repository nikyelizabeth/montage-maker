// G2: make a test project whose four photo panels overlap (custom layout) and save it as %TEMP%\mm-c\g2.montage.json.
const p = JSON.parse(JSON.stringify(window.__mmPreview.project))
const sc = p.arrangement.scenes[0]
sc.panels = sc.panels.filter((q) => q.index < 4)
sc.layout = { kind: 'custom', rects: [{ x: 0, y: 0, w: 0.6, h: 0.6 }, { x: 0.4, y: 0, w: 0.6, h: 0.6 }, { x: 0, y: 0.4, w: 0.6, h: 0.6 }, { x: 0.4, y: 0.4, w: 0.6, h: 0.6 }] }
p.render.layout = 4
p.panels = p.panels.slice(0, 4)
p.arrangement.edited = true
const out = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\g2.montage.json'
const r = await window.api.saveProject(p, { plain: true, filePath: out })
return { r, panels: sc.panels.map((q) => q.id), media: p.media.length }
