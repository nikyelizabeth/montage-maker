// Minimal `electron` stand-in for unit tests of main-process modules (enabled by MM_STUB_USERDATA).
export const app = {
  getPath: () => process.env.MM_STUB_USERDATA,
  isPackaged: false,
  getVersion: () => '0.0.0-test'
}
// Main modules import shell; stub keeps those imports loadable without opening real OS paths.
export const shell = {
  openPath: async () => '',
  showItemInFolder: () => undefined,
  openExternal: async () => undefined,
  trashItem: async () => undefined
}
export default { app, shell }
