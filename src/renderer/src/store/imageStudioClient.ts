/** Image Studio IPC for the Image page (the view never calls window.api itself). Every call is refused by main while `imageStudio` is dark. */
export const imageStudioClient = {
  pick: (): Promise<string | null> => window.api.imageStudio.pick(),
  /** Multi-select for sync targets (IMG-sync-edits). */
  pickMany: (): Promise<string[]> => window.api.imageStudio.pickMany(),
  open: (file: string, edits?: unknown): ReturnType<typeof window.api.imageStudio.open> => window.api.imageStudio.open(file, edits),
  export: (
    src: string,
    options: { format: 'png' | 'jpeg' | 'webp'; quality: number; stripMetadata?: boolean },
    edits?: unknown
  ): ReturnType<typeof window.api.imageStudio.export> => window.api.imageStudio.export(src, options, edits),
  /** Batch sync quick-edit settings via the existing job queue (progress/cancel in Jobs). */
  sync: (
    source: unknown,
    groups: string[],
    targets: { path: string; stack?: unknown }[]
  ): ReturnType<typeof window.api.imageStudio.sync> => window.api.imageStudio.sync(source, groups, targets),
  mergePick: (): Promise<string[]> => window.api.imageStudio.mergePick(),
  mergeSave: (mode: string, format: 'png' | 'jpeg' | 'webp'): Promise<string | null> =>
    window.api.imageStudio.mergeSave(mode, format),
  merge: (req: {
    mode: 'panorama' | 'hdr' | 'focus'
    sources: string[]
    dest: string
    format: 'png' | 'jpeg' | 'webp'
  }): ReturnType<typeof window.api.imageStudio.merge> => window.api.imageStudio.merge(req),
  thumbnailSave: (spec: unknown): Promise<string | null> => window.api.imageStudio.thumbnailSave(spec),
  thumbnail: (
    src: string,
    dest: string,
    spec: unknown,
    edits?: unknown
  ): ReturnType<typeof window.api.imageStudio.thumbnail> => window.api.imageStudio.thumbnail(src, dest, spec, edits),
  socialSave: (doc: unknown): Promise<string | null> => window.api.imageStudio.socialSave(doc),
  socialOpen: (doc: unknown, dest: string): ReturnType<typeof window.api.imageStudio.socialOpen> =>
    window.api.imageStudio.socialOpen(doc, dest),
  socialExport: (
    doc: unknown,
    dest: string,
    edits?: unknown
  ): ReturnType<typeof window.api.imageStudio.socialExport> => window.api.imageStudio.socialExport(doc, dest, edits)
}
