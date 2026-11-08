// T40: wait for the export job, report the Jobs list text and the output files known to the Library.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const tab = [...document.querySelectorAll('button')].find((b) => b.innerText.trim().startsWith('Jobs'))
tab?.click()
let text = ''
for (let i = 0; i < 30; i++) {
  await wait(2000)
  text = document.body.innerText
  if (/Done|Finished|Complete|Failed|Error/i.test(text.slice(text.indexOf('Jobs')))) break
}
const snap = await window.api.library.snapshot()
return { text: text.slice(0, 900), assets: snap.assets.length, exports: snap.assets.filter((a) => a.origin && a.origin !== 'import').map((a) => [a.originalName, a.origin, a.duration, a.size]) }
