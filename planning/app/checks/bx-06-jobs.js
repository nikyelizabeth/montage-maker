// BX: wait for the extraction/convert jobs, then read the Jobs tab and the Library.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const find = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t)
find('Jobs')?.click()
let text = ''
for (let i = 0; i < 40; i++) {
  await wait(1500)
  text = document.body.innerText.replace(/\s+/g, ' ')
  if (!/Running|Queued|Downloading|Converting|Waiting/i.test(text.slice(text.indexOf('Jobs') + 4, text.indexOf('Jobs') + 1500))) break
}
const jobs = text.slice(0, 1400)
find('Library')?.click()
await wait(1500)
const lib = document.body.innerText.replace(/\s+/g, ' ')
return { jobs, library: lib.slice(0, 900) }
