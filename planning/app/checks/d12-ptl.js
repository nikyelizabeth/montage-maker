const all=[...document.querySelectorAll('*')].filter(e=>/clip/i.test(e.className?.toString()||''))
const cl=all.slice(0,8).map(e=>{const s=getComputedStyle(e);return [e.className.toString().slice(0,40),s.opacity,s.backgroundColor,e.getBoundingClientRect().height|0]})
return {n:all.length, cl, canv:[...document.querySelectorAll('canvas')].map(c=>[c.width,c.height,c.className])}
