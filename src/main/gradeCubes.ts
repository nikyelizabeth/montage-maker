/**
 * Write baked grade .cube files into the render cache for FFmpeg `lut3d` (COLOUR-K5).
 */

import { createHash } from 'node:crypto'
import { mkdir, writeFile, access } from 'node:fs/promises'
import path from 'node:path'
import { gradeCubeText, gradeKeyPart } from '../shared/colour/clipGrade'
import { cleanGradeSpec, isIdentityGrade, type GradeSpec } from '../shared/colour/gradeSpec'

const pending = new Map<string, Promise<string>>()

/** Absolute path to a .cube for this grade, or '' when identity. Creates the file once per cache key. */
export async function ensureGradeCube(cacheDir: string, grade: GradeSpec | null | undefined): Promise<string> {
  if (!grade || isIdentityGrade(cleanGradeSpec(grade))) return ''
  const key = gradeKeyPart(grade)
  if (!key) return ''
  const existing = pending.get(key)
  if (existing) return existing
  const job = (async (): Promise<string> => {
    const dir = path.join(cacheDir, 'grade-luts')
    await mkdir(dir, { recursive: true })
    const name = `g-${createHash('sha1').update(key).digest('hex').slice(0, 16)}.cube`
    const file = path.join(dir, name)
    try {
      await access(file)
    } catch {
      await writeFile(file, gradeCubeText(cleanGradeSpec(grade)), 'utf8')
    }
    return file
  })()
  pending.set(key, job)
  try {
    return await job
  } finally {
    // keep resolved path cached via pending map
  }
}
