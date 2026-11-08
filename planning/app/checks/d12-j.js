return (await window.api.jobs.list()).filter(x=>x.type==='extract').map(x=>JSON.stringify(x.extract).slice(0,900))
