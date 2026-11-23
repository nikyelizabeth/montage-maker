/**
 * Paths that main itself handed out through the native pick dialog (`ingest:pick`) in this session. `ingest:run`
 * accepts only these, so a compromised renderer cannot name an arbitrary folder to read from or write copies into.
 */
import path from 'node:path'

const norm = (p: string): string => {
  const r = path.resolve(p)
  return process.platform === 'win32' ? r.toLowerCase() : r
}

export class PathGrants {
  private source: string | null = null
  private readonly dests = new Set<string>()

  grantSource(p: string): void {
    this.source = norm(p)
  }

  grantDestination(p: string): void {
    this.dests.add(norm(p))
  }

  /** Null when every path was picked in this session, else the reason to refuse. */
  check(req: { source?: unknown; destinations?: unknown }): string | null {
    if (typeof req.source !== 'string' || !this.source || norm(req.source) !== this.source) {
      return 'The card folder was not chosen in this window. Choose it again.'
    }
    const dests = Array.isArray(req.destinations) ? req.destinations : []
    for (const d of dests) {
      if (typeof d !== 'string' || !this.dests.has(norm(d))) return 'A destination folder was not chosen in this window. Choose it again.'
    }
    return null
  }

  clear(): void {
    this.source = null
    this.dests.clear()
  }
}
