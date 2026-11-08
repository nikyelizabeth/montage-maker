const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
;[...document.querySelectorAll('button')].find(b=>/^Don.t save/.test(b.textContent.trim()))?.click()
for (let i=0;i<40;i++){ await sleep(1000); if (/6 items|Demo project opened/.test(document.body.innerText)) break }
return document.body.innerText.match(/\d+ items[^\n]*/)?.[0]
