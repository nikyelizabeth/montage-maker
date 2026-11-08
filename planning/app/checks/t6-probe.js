const e = window.__mmPreview
return {
  title: document.title,
  hasPreview: !!e,
  text: document.body.innerText.slice(0, 800),
  buttons: [...document.querySelectorAll('button')].map((b) => b.textContent.trim() || b.title).filter(Boolean).slice(0, 60),
  api: Object.keys(window.api || {}).slice(0, 200)
}
