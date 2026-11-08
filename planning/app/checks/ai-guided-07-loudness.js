// AI-GUIDED: does main return loudness numbers for the Library items (IPC library:loudness)? Which are loud?
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
const snap = await window.api.library.snapshot()
const ids = snap.assets.map((a) => a.id)
const l = await window.api.assistant.loudness(ids)
const rows = Object.entries(l).map(([id, v]) => ({ name: snap.assets.find((a) => a.id === id)?.originalName, ...v }))
return { assets: ids.length, measured: rows.length, kinds: [...new Set(snap.assets.map((a) => a.kind))], sample: rows.slice(0, 6), loud: rows.filter((r) => r.lufs > -9 || r.peak > -1).length, terms: snap.assets.slice(0, 2).map((a) => a.terms) }
