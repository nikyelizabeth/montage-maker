/** Process-local document capability only: never persisted or treated as media/key authorization. */
export interface ProjectLifetimeToken { id: string; generation: number }
export interface ProjectAdoption { serial: number; protectionId: string | null; reuse?: ProjectLifetimeToken }
export type ProjectAdoptionReply = { ok: true; lifetime: ProjectLifetimeToken } | { ok: false; error: string }
export function projectLifetimeToken(value: unknown): ProjectLifetimeToken | null {
  const token = value as Partial<ProjectLifetimeToken> | null
  return token && typeof token.id === 'string' && /^[0-9a-f]{32}$/.test(token.id) && Number.isSafeInteger(token.generation) && token.generation! > 0
    ? { id: token.id, generation: token.generation! } : null
}
