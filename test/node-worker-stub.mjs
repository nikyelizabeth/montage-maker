// Stand-in for electron-vite `?nodeWorker` imports in unit tests (enabled by MM_STUB_USERDATA). Never spawns a worker.
export default function createWorker() {
  throw new Error('node worker is not available under the unit-test runner')
}
