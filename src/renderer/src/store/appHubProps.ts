export function hubContinueName(
  filePath: string | null,
  dirty: boolean,
  mediaLen: number,
  audioLen: number,
  projectName: string
): string | null {
  if (filePath || dirty || mediaLen > 0 || audioLen > 0) return projectName || 'Open project'
  return null
}

export function montageExportProps(mediaLen: number, rendering: unknown): { exportDisabled: boolean; exportTitle: string } {
  return {
    exportDisabled: mediaLen === 0 || !!rendering,
    exportTitle: mediaLen === 0 ? 'Add photos, GIFs or videos first' : 'Export the montage as a video'
  }
}

export function appLockTitle(securityMode: string): string {
  return securityMode === 'off' ? 'Set up a PIN or password' : 'Lock now (Ctrl+L)'
}
