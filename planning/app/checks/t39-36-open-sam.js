const a = [...document.querySelectorAll('a')].find((x) => x.innerText.includes('Sam'))
a.click()
return 'clicked ' + a.getAttribute('href')
