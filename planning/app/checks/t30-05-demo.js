const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const e = () => window.__mmPreview
;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '? Tutorial')?.click()
await wait(500)
const btn = [...document.querySelectorAll('button')].find((b) => /demo/i.test(b.textContent))
if (!btn) return { error: 'no demo button', buttons: [...document.querySelectorAll('.modal button, [role=dialog] button, aside button')].map((b) => b.textContent.trim()).filter(Boolean).slice(0, 40) }
btn.click()
let st = null
for (let i = 0; i < 120; i++) {
  await wait(1000)
  st = e().getState()
  if ((e().project?.media?.length ?? 0) > 0 && st.preparing.total > 0 && st.preparing.ready + st.preparing.failed === st.preparing.total) break
}
return { media: e().project.media.map((m) => ({ k: m.kind, n: m.originalName, d: m.naturalDuration })), duration: st.duration, preparing: st.preparing }
