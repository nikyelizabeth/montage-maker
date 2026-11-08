// Two identical exports the Library matched to one item: deleting the second job's outputs must not take the first job's Library item.
const A = '2b0abf05-b9b2-44ff-bad9-dd413b51c5aa'
const B = '53348afd-b6b2-4034-a30b-80206f5a5d3f'
const planB = await window.api.jobs.deletePlan([B])
const planA = await window.api.jobs.deletePlan([A])
const r = await window.api.jobs.deleteOutputs([B], false)
const planA2 = await window.api.jobs.deletePlan([A])
const fileA = planA.files[0]?.path
const stillA = fileA ? (await window.api.findMissing([fileA])).length === 0 : false
return {
  planB: { files: planB.files.length, library: planB.library.length },
  planA: { files: planA.files.length, library: planA.library.length },
  resultB: r,
  planA2: { files: planA2.files.length, library: planA2.library.length },
  stillA,
  pass: planB.library.length === 0 && planA.library.length === 1 && r.trashed === 1 && r.library === 0 && planA2.library.length === 1 && stillA
}
