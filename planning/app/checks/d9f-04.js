const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const b = [...document.querySelectorAll('button, [role=button]')].find((x) => x.textContent.includes('Tester'))
b?.click(); await wait(3000)
return { clicked: !!b, sb: !!document.querySelector('.sb-bar') }
