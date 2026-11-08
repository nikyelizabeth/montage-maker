// T40: in the Export dialog choose "Part" and report the range controls.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const dlg = () => [...document.querySelectorAll('[role=dialog]')].find((d) => d.innerText.startsWith('Export video'))
const partBtn = [...dlg().querySelectorAll('button')].find((b) => b.innerText.trim() === 'Part')
partBtn.click()
await wait(600)
const d = dlg()
return { inputs: [...d.querySelectorAll('input')].map((i) => ({ type: i.type, value: i.value, ph: i.placeholder, label: i.closest('label')?.innerText.slice(0, 40) ?? i.getAttribute('aria-label'), title: i.title })), text: d.innerText.slice(d.innerText.indexOf('Part'), d.innerText.indexOf('Part') + 500) }
