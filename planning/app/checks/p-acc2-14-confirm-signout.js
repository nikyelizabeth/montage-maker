const b = [...document.querySelectorAll('button')].find((x) => x.innerText.trim() === 'Delete everything and sign out')
setTimeout(() => b.click(), 50)
return 'clicking'
