import type { ProcessMemoryMetric } from '../../shared/diagnostics/process-stats-types'

type PublishedAppMemory = { bytes: number; metric: ProcessMemoryMetric; atMono: number }
let latest: PublishedAppMemory | undefined

export function publishAppMemory(bytes: number, metric: ProcessMemoryMetric): void {
  if (Number.isFinite(bytes) && bytes > 0) {
    latest = { bytes, metric, atMono: performance.now() }
  }
}

export function readRecentAppMemory(): PublishedAppMemory | undefined {
  const age = latest ? performance.now() - latest.atMono : Infinity
  return age >= 0 && age <= 2_000 ? latest : undefined
}
