return { handles: [...document.querySelectorAll('.pdirect-handle')].map((h) => h.className + '|' + h.getAttribute('data-pdirect-handle')), frame: !!document.querySelector('.pdirect-frame') }
