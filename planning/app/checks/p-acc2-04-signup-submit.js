const i = document.querySelector('input[name=n]')
i.value = 'Casey'
setTimeout(() => document.querySelector('form').requestSubmit(), 50)
return { heading: document.querySelector('h1')?.innerText, typed: i.value }
