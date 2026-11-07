/**
 * Child process of a crash drill: runs ONE scenario's operation under fault injection and dies at the chosen op.
 * Usage (spawned by run.ts): child.ts <scenario> <dir> <ctlDir> <crashAt> <kill|power> <seed>
 */
import path from 'node:path'
import { ack, finishRun, installFaults, mulberry32, type CrashMode } from './faultFs'
import { SCENARIOS } from './scenarios'

const [name, dir, ctl, crashAt, mode, seed] = process.argv.slice(2) as [string, string, string, string, CrashMode, string]
const scenario = SCENARIOS.find((s) => s.name === name)
if (!scenario) throw new Error(`unknown scenario ${name}`)
installFaults({ crashAt: Number(crashAt), mode, rand: mulberry32(Number(seed) * 7919 + Number(crashAt)), statusFile: path.join(ctl, 'status.json') })
const ackFile = path.join(ctl, 'acks.log')
await scenario.run(dir, (v) => ack(ackFile, v))
finishRun()
