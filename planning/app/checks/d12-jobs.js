const j=await window.api.jobs.list(); return {j:j.map(x=>({t:x.type,s:x.status,e:x.error,o:x.outputs,p:x.progress})), dlg:[...document.querySelectorAll('.modal')].map(d=>d.innerText.slice(0,300))}
