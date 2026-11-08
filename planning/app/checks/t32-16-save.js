const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const adv = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Advanced')
adv?.click()
await wait(500)
const menu = () => [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Project'))
menu().click(); await wait(400)
const save = [...document.querySelectorAll('button, [role=menuitem]')].find((e) => e.textContent.trim().startsWith('Save') && !e.textContent.includes('as'))
save?.click()
await wait(2500)
const st = () => { const s = window.__mmPreview.project.arrangement.scenes[0]; return { layout: s.layout.kind, panels: s.panels.map((x) => `${x.index}:${x.opacity ?? '-'}`).join(' ') } }
return { saved: !!save, title: document.querySelector('.save-status')?.textContent, state: st() }
