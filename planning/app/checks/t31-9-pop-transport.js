const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const t = (s) => [...document.querySelectorAll('button[title]')].find((b) => b.title.startsWith(s))
const st = () => { const s = window.__mmPreview?.getState?.(); return s ? { rate: s.rate, time: +s.time.toFixed(2), playing: s.playing, dir: s.dir } : null }
const out = { hasPreview: !!window.__mmPreview }
out.start = st()
t('Faster preview')?.click(); await wait(300); out.faster1 = st()
t('Faster preview')?.click(); await wait(300); out.faster2 = st()
t('Back to normal speed')?.click(); await wait(300); out.reset = st()
t('Slower preview')?.click(); await wait(300); out.slower = st()
t('Play the montage')?.click(); await wait(1500); out.playing = st()
t('Faster preview')?.click(); await wait(500); out.fasterWhilePlaying = st()
t('Stop:')?.click(); await wait(400); out.stopped = st()
return out
