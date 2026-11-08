window.__mmPreview.pause()
window.__mmPreview.seek(20)
await new Promise((r) => setTimeout(r, 600))
return window.__mmPreview.now()
