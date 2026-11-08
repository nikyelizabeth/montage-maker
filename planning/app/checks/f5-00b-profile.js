// F5b: choose the only profile on the picker (and open it without asking next time), if the picker is shown.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const cards = [...document.querySelectorAll('button')].filter((b) => b.textContent.includes('Tester'))
const auto = [...document.querySelectorAll('label')].find((l) => /automatically/i.test(l.textContent))?.querySelector('input')
if (auto && !auto.checked) auto.click()
cards[0]?.click()
await wait(2500)
return { picker: cards.length, editor: !!document.querySelector('.tl-scroll') }
