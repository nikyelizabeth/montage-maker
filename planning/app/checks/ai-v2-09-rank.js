// V2: rank check against planning/spikes/tm/scenes/README-scenes.txt (top-3).
const snap = await window.api.library.snapshot()
const names = {}
for (const a of snap.assets) names[a.id] = a.originalName
const cases = { sunset: 'sunset-over-sea', beach: 'beach-day', forest: 'pine-forest', 'snow mountains': 'snowy-mountains', 'city at night': 'night-city-skyline', dog: 'text-dog', cat: 'text-cat', 'birthday cake': 'text-birthday-cake', car: 'text-car' }
const out = { cases: {} }
for (const [q, want] of Object.entries(cases)) {
  const ids = await window.api.library.similar(q)
  const top = ids.slice(0, 3).map((i) => names[i])
  out.cases[q] = { want, top, pass: top.some((t) => String(t).includes(want)), first: String(top[0]).includes(want), n: ids.length }
}
out.passed = Object.values(out.cases).filter((c) => c.pass).length + '/' + Object.keys(cases).length
return out
