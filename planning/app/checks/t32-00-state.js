// What is on screen: buttons and headings.
return { title: document.title, h: [...document.querySelectorAll('h1,h2')].map((e) => e.textContent.trim()), b: [...document.querySelectorAll('button')].map((b) => b.textContent.trim()).slice(0, 30) }
