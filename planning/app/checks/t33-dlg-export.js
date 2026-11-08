const t = window.__t33
document.querySelector('.export-btn')?.click()
await t.sleep(900)
const d = document.querySelector('.modal')
return { dlg: d ? t.desc(d) : null, ...t.audit(d || document) }
