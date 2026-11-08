const e = window.__mmPreview
const s = e.getState()
const m = e.music
return { href: location.href.slice(-30), rate: s.rate, time: +s.time.toFixed(2), playing: s.playing, dir: s.dir, monitorGain: m?.monitor?.gain?.value ?? null, rateMuted: m?.rateMuted ?? null }
