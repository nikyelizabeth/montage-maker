// Probe: what is on screen after a fresh start (first-run setup, lock, or editor).
return {
  title: document.title,
  hasPreview: !!window.__mmPreview,
  buttons: [...document.querySelectorAll('button')].map((b) => b.textContent.trim()).filter(Boolean).slice(0, 40),
  text: document.body.innerText.slice(0, 600)
}
