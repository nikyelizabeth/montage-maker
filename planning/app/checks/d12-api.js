const o={}
for (const k of Object.keys(window.api)) { const v=window.api[k]; o[k]= typeof v==='object'&&v? Object.keys(v).join(','): typeof v }
return o
