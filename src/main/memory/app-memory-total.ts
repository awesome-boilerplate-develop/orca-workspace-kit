import os from 'node:os'
import {
  getAppEnvironment,
  type AppProcessMetric
} from '../../shared/app-lifecycle/app-environment'
import { accountAppProcesses } from './app-process-memory'
import { readRecentAppMemory } from './app-memory-publication'
import { resolveAccountedDaemonPid } from './local-daemon-pid'
import { clampMemoryMetric } from './memory-metric-clamp'

const CHIP_HOLD_MS = 60_000
const noMeasurement = (): undefined => undefined
let lastFootprint: { bytes: number; atMono: number } | undefined
let missedPolls = 0
let lastNonzero = 0
let inFlight: Promise<number> | null = null

function acceptFootprint(bytes: number, atMono: number): number {
  lastFootprint = { bytes, atMono }
  missedPolls = 0
  return bytes
}

export function readAppMemoryTotal(): Promise<number> {
  inFlight ??= measureAppMemory()
    .then((bytes) => {
      lastNonzero = bytes
      return bytes
    })
    .finally(() => {
      inFlight = null
    })
  return inFlight
}

async function measureAppMemory(): Promise<number> {
  const platform = os.platform()
  const recent = platform === 'darwin' ? readRecentAppMemory() : undefined
  if (recent) {
    return recent.metric === 'footprint'
      ? acceptFootprint(recent.bytes, recent.atMono)
      : recent.bytes
  }

  let metrics: AppProcessMetric[] = []
  try {
    metrics = getAppEnvironment().getAppMetrics()
  } catch {
    // A host can be shutting down before all metrics are available.
  }

  if (platform === 'darwin') {
    try {
      const { isFootprintSampleFresh, readDarwinProcessFootprints } =
        await import('./darwin-process-footprint')
      const sample = await readDarwinProcessFootprints({ helperOnly: true })
      if (sample && isFootprintSampleFresh(sample) && metrics.length > 0) {
        const { total } = accountAppProcesses({
          metrics,
          memoryOf: (pid) => sample.footprints.get(pid),
          psRowOf: noMeasurement,
          allowElectronFallback: false,
          daemonPid: resolveAccountedDaemonPid(platform)
        })
        if (total.memory > 0) {
          return acceptFootprint(total.memory, sample.capturedAtMono)
        }
      }
    } catch {
      // The chip can still use its hold or resident memory.
    }
    missedPolls++
    const age = lastFootprint ? performance.now() - lastFootprint.atMono : -1
    if (lastFootprint && age >= 0 && (age < CHIP_HOLD_MS || missedPolls < 2)) {
      return lastFootprint.bytes
    }
  }

  const { total } = accountAppProcesses({
    metrics,
    memoryOf: noMeasurement,
    psRowOf: noMeasurement,
    allowElectronFallback: true,
    daemonPid: null
  })
  if (total.memory > 0 || lastNonzero > 0) {
    return total.memory || lastNonzero
  }
  try {
    return Math.max(1, clampMemoryMetric(process.memoryUsage().rss))
  } catch {
    return 1
  }
}
