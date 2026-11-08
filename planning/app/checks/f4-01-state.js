const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await wait(500)
const s = await window.api.getSettings()
return {
  title: document.title,
  recent: s.ui?.recent ?? [],
  buttons: [...document.querySelectorAll('button')].map((b) => b.textContent.trim()).filter(Boolean).slice(0, 30),
  preview: !!window.__mmPreview
}
