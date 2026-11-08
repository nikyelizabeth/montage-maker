return { text: document.body.innerText, links: [...document.querySelectorAll('a')].map((a) => (a.id || '') + ' ' + a.getAttribute('href')) }
