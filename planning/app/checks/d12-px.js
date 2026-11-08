const c=document.querySelector('canvas.tl-canvas'); const x=c.getContext('2d'); 
const rows=[]; for(let y=0;y<c.height;y+=12){ const d=x.getImageData(Math.floor(c.width*0.3),y,1,1).data; rows.push(y+':'+[...d].join(',')) }
return {css:[c.clientWidth,c.clientHeight], rows}
