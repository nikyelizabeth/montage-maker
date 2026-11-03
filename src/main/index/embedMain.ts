// Electron side of the embedding service (AI plan E1): forks the index worker as a utilityProcess.
// Nothing in a window ever talks to it; only main calls the service.
import { utilityProcess } from 'electron'
import workerPath from './worker?modulePath'
import { EmbedService, type EmbedServiceDeps, type WorkerHandle } from './embedService'

function forkWorker(): WorkerHandle {
  // Minimal environment, no stdio: the worker has nothing to print and no use for the app's variables.
  const child = utilityProcess.fork(workerPath, [], { serviceName: 'Montage Maker media analysis', stdio: 'ignore', env: {} })
  return child as unknown as WorkerHandle
}

export function createEmbedService(deps: Omit<EmbedServiceDeps, 'fork'>): EmbedService {
  return new EmbedService({ ...deps, fork: forkWorker })
}
