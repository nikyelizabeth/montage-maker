const s = await window.api.library.snapshot()
return s.assets.map((a) => [a.originalName, a.origin, !!a.domain, a.source?.page, a.source?.title])
