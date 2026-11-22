/** Image Studio IPC for the Image page (the view never calls window.api itself). Every call is refused by main while `imageStudio` is dark. */
export const imageStudioClient = {
  pick: (): Promise<string | null> => window.api.imageStudio.pick(),
  open: (file: string, edits?: unknown): ReturnType<typeof window.api.imageStudio.open> => window.api.imageStudio.open(file, edits),
  export: (src: string, options: { format: 'png' | 'jpeg' | 'webp'; quality: number }, edits?: unknown): ReturnType<typeof window.api.imageStudio.export> =>
    window.api.imageStudio.export(src, options, edits)
}
