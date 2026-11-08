const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'New project')
if (btn) btn.click()
await new Promise((r) => setTimeout(r, 1500))
return {
  clicked: !!btn,
  buttons: [...document.querySelectorAll('button')].map((b) => b.textContent.trim() || b.getAttribute('aria-label')).filter(Boolean).slice(0, 40),
  hasStage: !!document.querySelector('.preview-stage'),
  preview: typeof window.__mmPreview
}
