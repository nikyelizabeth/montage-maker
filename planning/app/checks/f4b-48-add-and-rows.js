const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const eng = window.__mmPreview
const sc = () => eng.project.arrangement.scenes[0]
document.querySelector('.preview-tools .add-panel button')?.click()
await wait(900)
const out = { panels: sc().panels.length }
const tl = document.querySelector('.timeline')
const hdr = [...tl.querySelectorAll('*')].find((e) => /^▾?\s*Panels \(\d+\)/.test(e.textContent.trim()) && e.children.length <= 2)
out.hdr = hdr?.textContent.trim()
const tlr = tl.getBoundingClientRect()
out.rows = [...tl.querySelectorAll('*')].filter((e) => e.children.length === 0 && /Panel|^P\d/.test(e.textContent.trim())).map((e) => { const b = e.getBoundingClientRect(); return [e.textContent.trim(), e.className, Math.round(b.left), Math.round(b.top)] }).slice(0, 12)
return out
