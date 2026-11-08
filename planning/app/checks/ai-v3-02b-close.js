// AI-V3: close leftover dialogs/menus and report recent files in settings.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
for (let i = 0; i < 4; i++) {
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  const c = [...document.querySelectorAll('[role=dialog] button')].find((b) => /^Close$/.test(b.textContent.trim()))
  c?.click()
  await wait(300)
}
const s = await window.api.getSettings()
return { dialogs: document.querySelectorAll('[role=dialog]').length, recent: s.ui.recent }
