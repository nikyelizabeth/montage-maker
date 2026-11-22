// Electron side of the Live tracker: forks the tracker worker as a utilityProcess. Only main talks to it.
import { utilityProcess } from 'electron'
import workerPath from './trackWorker?modulePath'
import { TrackService, type TrackServiceDeps, type TrackWorkerHandle } from './trackService'

function forkWorker(): TrackWorkerHandle {
  const child = utilityProcess.fork(workerPath, [], { serviceName: 'Montage Maker live tracking', stdio: 'ignore', env: {} })
  return child as unknown as TrackWorkerHandle
}

export function createTrackService(deps: Omit<TrackServiceDeps, 'fork'>): TrackService {
  return new TrackService({ ...deps, fork: forkWorker })
}
