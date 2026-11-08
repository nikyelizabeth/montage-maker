return { text: document.body.innerText.slice(0, 800), links: [...document.querySelectorAll('a,button')].map((b) => (b.innerText || '').trim() + '|' + (b.getAttribute('href') || '').slice(0, 80)) }
