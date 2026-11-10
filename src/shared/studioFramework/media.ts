/**
 * Studio framework: media, preview, importer and exporter registrations (ADR-001 §3). TYPES ONLY (G1 D1(b)): no runtime
 * registry until a studio needs one. Media classification stays in main; an entry never widens what main accepts.
 */
import type { Registration, StudioId } from './registration'

export type MediaKind = 'image' | 'gif' | 'video' | 'audio' | 'midi' | 'sampler-patch' | (string & {})

export interface MediaTypeRegistration extends Registration {
  kind: MediaKind
  extensions: readonly string[]
}

export interface PreviewRegistration extends Registration {
  kind: MediaKind
  surface: 'thumb' | 'hover' | 'audition' | 'monitor'
  /** false => never offered for protected items (no plaintext on disk, no shared cache). */
  protectedSafe: boolean
}

export interface ImporterRegistration extends Registration {
  kinds: readonly MediaKind[]
  dialogFilters: readonly { name: string; extensions: readonly string[] }[]
  /** An existing ipcGuard'ed IPC channel. */
  channel: string
}

export interface ExporterRegistration extends Registration {
  studio: StudioId
  outputs: readonly string[]
  estimate: 'project' | 'music' | 'split' | 'none'
  command: string
}
