const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const d = document.querySelector('[role=dialog],.modal,.dialog')
const a = [...d.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Apply')
a.click()
await sleep(2500)
const p = window.__mmPreview.project
return { scenes: p.arrangement.scenes.map((s) => ({ id: s.id, card: !!s.card, panels: (s.panels || []).map((q) => q.clips.length) })), chips: [...document.querySelectorAll('.panel.library button')].map((b) => b.textContent.trim()).filter((t) => /^(All|Shared|P\d)/.test(t)) }
