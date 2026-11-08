return [document.body.innerText.slice(0,150), [...document.querySelectorAll('.modal')].map(d=>d.innerText.slice(0,80))]
