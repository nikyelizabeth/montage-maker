// Report what is on screen (profile picker? project? timeline canvas size).
const c = document.querySelector('.tl-scroll canvas, canvas')
const r = c?.getBoundingClientRect()
return { picker: /Choose who/.test(document.body.innerText), scenes: window.__mmPreview?.project.arrangement.scenes.map((s) => s.panels.length), canvas: r ? [Math.round(r.width), Math.round(r.height)] : null, win: [innerWidth, innerHeight, devicePixelRatio] }
