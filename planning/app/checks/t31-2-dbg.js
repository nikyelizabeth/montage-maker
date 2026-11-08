const cands = [...document.querySelectorAll('[class*=split],[class*=resiz],[class*=divider],[role=separator]')].map((e) => e.className + '|' + e.tagName + '|' + JSON.stringify([...Object.values(e.getBoundingClientRect().toJSON())].slice(0, 4).map(Math.round)))
const sc = [...document.querySelectorAll('div')].filter((d) => d.scrollHeight > d.clientHeight + 5 && d.querySelector('canvas'))
return { cands, sc: sc.map((d) => d.className + ' ' + d.scrollTop + '/' + d.scrollHeight) }
