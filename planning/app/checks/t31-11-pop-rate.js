const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const t = (s) => [...document.querySelectorAll('button[title]')].find((b) => b.title.startsWith(s))
const st = () => { const s = window.__mmPreview.getState(); return { rate: s.rate, time: +s.time.toFixed(2), playing: s.playing } }
const out = {}
t('Faster preview')?.click(); await wait(250); t('Faster preview')?.click(); await wait(250)
out.popAfterTwoFaster = st()
t('Play the montage')?.click(); await wait(1200)
out.popPlaying = st()
t('Slower preview')?.click(); await wait(300)
out.popSlowerMidPlay = st()
return out
