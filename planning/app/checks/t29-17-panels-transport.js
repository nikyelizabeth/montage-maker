const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const eng = () => window.__mmPreview
const out = {}
const count = () => { const p = eng().project; return { renderPanels: p.render.panels?.length ?? null, layout: p.render.layout, scene0: p.arrangement.scenes[0]?.panels.length ?? null } }
out.before = count()
const add = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '+ Add panel')
add?.click()
await wait(600)
out.afterAdd = count()
out.undoTitle = document.querySelector('button[title^="Undo"]')?.title ?? null
document.querySelector('button[title^="Undo"]')?.click()
await wait(500)
out.afterUndo = count()
// Transport: Faster / Slower / Reset and Stop.
const t = (s) => [...document.querySelectorAll('button[title]')].find((b) => b.title.startsWith(s))
const rate = () => eng().getState?.().rate ?? null
out.rate0 = rate()
t('Faster preview')?.click(); await wait(200); out.rateFaster = rate()
t('Slower preview')?.click(); await wait(200); t('Slower preview')?.click(); await wait(200); out.rateSlower = rate()
t('Back to normal speed')?.click(); await wait(200); out.rateReset = rate()
t('Stop:')?.click(); await wait(200); out.time = eng().getState().time
out.readouts = [...document.querySelectorAll('.transport-rate, .transport-bar')].map((e) => e.textContent.trim().slice(0, 60))
return out
