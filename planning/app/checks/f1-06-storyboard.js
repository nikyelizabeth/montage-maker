// F1: the drawn panel shows in the Storyboard outline (scene panels list).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const sb = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Storyboard')
sb?.click()
await wait(900)
const panel = document.querySelector('.storyboard, [class*="storyboard"]')
const text = (panel?.innerText ?? document.body.innerText).replace(/\s+/g, ' ')
return { opened: !!sb, found: !!panel, panelsMention: text.match(/[^.]{0,60}Panel 5[^.]{0,60}/g)?.slice(0, 3) ?? null, head: text.slice(0, 300) }
