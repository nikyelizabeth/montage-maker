const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Dock back')
b?.click()
return { clicked: !!b }
