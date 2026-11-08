const c = document.querySelector('.tl-canvas')
return { dpr: devicePixelRatio, canvas: c && [c.width, c.height], css: c && [c.style.width, c.style.height], paints: c?.dataset.paints }
