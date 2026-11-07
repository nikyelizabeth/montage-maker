// Minimal `electron` stand-in for unit tests of main-process modules (enabled by MM_STUB_USERDATA).
export const app = {
  getPath: () => process.env.MM_STUB_USERDATA,
  isPackaged: false,
  getVersion: () => '0.0.0-test'
}
export default { app }
