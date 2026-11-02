import { shell } from 'electron'
import { rm, stat } from 'node:fs/promises'
import { planOutputDeletion, type DeletePlan, type DeleteResult, type OutputFact } from '../shared/jobCleanup'
import { markOutputsDeleted, recordedOutputs } from './jobs'
import { outputLibraryItem } from './library/outputs'
import { runOp } from './library/service'

/**
 * Deleting a job's output files from the Jobs tab. Files go to the Recycle Bin; what the Library got
 * from them is taken out through the Library's own remove first (copies kept inside it are set aside in
 * its Removed folder, never deleted here). The plan is always worked out again from the job records,
 * never from paths the window sends.
 */

export async function outputDeletionPlan(ids: string[]): Promise<DeletePlan> {
  const { outputs, blocked } = recordedOutputs(ids)
  const facts: OutputFact[] = []
  for (const o of outputs) {
    const st = await stat(o.file).catch(() => null)
    facts.push({
      jobId: o.jobId,
      file: o.file,
      size: st?.isFile() ? st.size : null,
      expected: o.expected,
      asset: o.library ? await outputLibraryItem(o.file, o.library.ref, o.library.domain, o.library.since) : null
    })
  }
  return planOutputDeletion(facts, blocked)
}

/**
 * Carries the plan out. `permanentPaths`: files the user agreed to delete for good because the
 * Recycle Bin didn't take them (listed after a first try reported them in `noRecycleBin`); only
 * those, and only if the Recycle Bin still refuses them.
 */
export async function deleteJobOutputs(ids: string[], permanentPaths: string[] = []): Promise<DeleteResult> {
  const agreed = new Set(permanentPaths.map((p) => p.toLowerCase()))
  const plan = await outputDeletionPlan(ids)
  const r: DeleteResult = { trashed: 0, deleted: 0, library: 0, missing: plan.missing.length, lockedLibrary: plan.lockedLibrary.length, blocked: plan.blocked.length, noRecycleBin: [], errors: [] }
  // Library items first: if the Library refuses, the files it still lists are left alone.
  const keep = new Set<string>()
  if (plan.library.length) {
    const res = await runOp({ op: 'remove', ids: plan.library.map((l) => l.assetId) })
    if (res.error) {
      r.errors.push(`Library: ${res.error}`)
      for (const l of plan.library) keep.add(l.file.toLowerCase())
    } else r.library = res.removed.length
  }
  const failedJobs = new Set<string>(plan.lockedLibrary.map((l) => l.jobId))
  for (const f of plan.files) {
    if (keep.has(f.path.toLowerCase())) {
      failedJobs.add(f.jobId)
      continue
    }
    try {
      await shell.trashItem(f.path)
      r.trashed++
    } catch (err) {
      if (agreed.has(f.path.toLowerCase())) {
        try {
          await rm(f.path, { force: true })
          r.deleted++
        } catch (e) {
          r.errors.push(`${f.path}: ${(e as Error).message.split('\n')[0]}`)
          failedJobs.add(f.jobId)
        }
      } else {
        // Usually: no Recycle Bin on that drive (network or removable). Still there: the user decides.
        const still = await stat(f.path).catch(() => null)
        if (still) {
          r.noRecycleBin.push(f.path)
          failedJobs.add(f.jobId)
        } else r.errors.push(`${f.path}: ${(err as Error).message.split('\n')[0]}`)
      }
    }
  }
  const blocked = new Set(plan.blocked.map((b) => b.jobId))
  markOutputsDeleted(ids.filter((id) => !blocked.has(id) && !failedJobs.has(id)))
  return r
}
