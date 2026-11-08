const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Export');
return {title:b.title, t:document.body.innerText.slice(0,2500)}
