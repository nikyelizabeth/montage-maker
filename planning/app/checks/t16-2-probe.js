// Reads the test media (size, length) the way the app adds overlay/background files.
const T = 'C:/Users/nickh/AppData/Local/Temp/mm-test/samples/'
const r = await window.api.preview.overlayFiles([T + 'clip.mp4', T + 'photo1.jpg', T + 'anim.gif', T + 'photo3.jpg', T + 'photo2.png', T + 'photo4.png'])
return { failed: r.failed, items: r.items.map((m) => ({ path: m.path, kind: m.kind, width: m.width, height: m.height, naturalDuration: m.naturalDuration, size: m.size, mtime: m.mtime })) }
