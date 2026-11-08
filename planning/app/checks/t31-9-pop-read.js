const s = window.__mmPreview.getState()
return { rate: s.rate, time: +s.time.toFixed(2), playing: s.playing, dir: s.dir, stopTitle: [...document.querySelectorAll('button[title^="Stop"]')].map((b) => b.title) }
