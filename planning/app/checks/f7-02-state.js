// F7: what the project holds after the drop, plus preview state.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await wait(2500)
const p = window.__mmPreview?.project
return { media: (p?.media ?? []).map((m) => ({ n: m.name, kind: m.kind, dur: m.naturalDuration })), scenes: p?.arrangement?.scenes?.length, duration: p?.arrangement?.duration, text: document.querySelector('.media-panel, section')?.textContent?.slice(0, 200) }
