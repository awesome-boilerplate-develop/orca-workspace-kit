import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ProcessResult, ProcessSpec } from '@orca/process-host/process-spec'
import type { AppProcessMetric } from '../../shared/app-lifecycle/app-environment'

const MB = 1024 ** 2
const tabPid = process.pid + 1
const gpuPid = process.pid + 2
const daemonPid = process.pid + 3
const store = { getRepo: () => undefined, getWorktreeMeta: () => undefined }
const appMetrics: AppProcessMetric[] = [
  { pid: process.pid, type: 'Browser', memory: { workingSetSize: 900 } },
  { pid: tabPid, type: 'Tab', memory: { workingSetSize: 800 } },
  { pid: tabPid, type: 'Tab', memory: { workingSetSize: 800 } },
  { pid: gpuPid, type: 'GPU', memory: { workingSetSize: 700 } }
]
let metrics: () => AppProcessMetric[]
let helperTimeout: boolean
let rows: string
let exitListeners = process.listeners('exit')

vi.mock(import('node:fs/promises'), async (importOriginal) => ({
  ...(await importOriginal()),
  access: () => Promise.resolve()
}))
vi.mock(import('node:os'), async (importOriginal) => {
  const real = await importOriginal()
  return { ...real, default: { ...real.default, platform: () => 'darwin' } }
})
vi.mock('../../shared/app-lifecycle/app-environment', () => ({
  hasAppEnvironment: () => false,
  getAppEnvironment: () => ({ getAppMetrics: () => metrics() })
}))
vi.mock('@orca/process-host', () => ({
  runProcess: async (spec: ProcessSpec): Promise<ProcessResult> => {
    const result: ProcessResult = { code: 0, signal: null, stdout: '', stderr: '', timedOut: false }
    if (spec.program.endsWith('/orca-process-footprint')) {
      if (helperTimeout) {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 5_000)
        })
        spec.onChildTerminated?.()
        return { ...result, timedOut: true, code: null, signal: 'SIGTERM' }
      }
      spec.onChildTerminated?.()
      return { ...result, stdout: rows }
    }
    return {
      ...result,
      stdout: spec.program === 'ps' ? '' : 'System-wide memory free percentage: 30%'
    }
  }
}))

function sample(main: number): string {
  return [
    `${process.pid} ${main * MB}`,
    `${tabPid} ${11 * MB}`,
    `${gpuPid} ${13 * MB}`,
    `${daemonPid} ${2 * MB}`
  ].join('\n')
}

beforeEach(() => {
  vi.resetModules()
  vi.useFakeTimers({ toFake: ['performance', 'Date', 'setTimeout', 'clearTimeout'] })
  exitListeners = process.listeners('exit')
  metrics = () => appMetrics
  helperTimeout = false
  rows = sample(7)
})

afterEach(() => {
  for (const listener of process.listeners('exit')) {
    if (!exitListeners.includes(listener)) {
      process.removeListener('exit', listener)
    }
  }
  vi.doUnmock('./darwin-process-footprint')
  vi.restoreAllMocks()
  vi.useRealTimers()
})

it('matches footprint totals from the same sample and adopts a new collector total', async () => {
  const { readAppMemoryTotal } = await import('./app-memory-total')
  const { collectMemorySnapshot } = await import('./collector')
  const { setKnownLocalDaemonPidReader } = await import('./local-daemon-pid')
  setKnownLocalDaemonPidReader(() => daemonPid)
  expect(await readAppMemoryTotal()).toBe(34_603_008)
  expect((await collectMemorySnapshot(store)).app.memory).toBe(34_603_008)

  await vi.advanceTimersByTimeAsync(3_000)
  rows = sample(19)
  expect((await collectMemorySnapshot(store)).app.memory).toBe(47_185_920)
  metrics = () => appMetrics.slice(0, 1)
  expect(await readAppMemoryTotal()).toBe(47_185_920)
})

it('holds across isolated or early misses and recovers from resident memory on the first footprint', async () => {
  const { readAppMemoryTotal } = await import('./app-memory-total')
  const { setKnownLocalDaemonPidReader } = await import('./local-daemon-pid')
  setKnownLocalDaemonPidReader(() => daemonPid)
  expect(await readAppMemoryTotal()).toBe(34_603_008)
  helperTimeout = true
  const miss = async (advanceMs: number) => {
    await vi.advanceTimersByTimeAsync(advanceMs)
    const pending = readAppMemoryTotal()
    await vi.advanceTimersByTimeAsync(6_000)
    return pending
  }
  vi.setSystemTime(Date.now() + 3_600_000)
  expect(await miss(28_000)).toBe(34_603_008)
  expect(await miss(19_000)).toBe(34_603_008)
  expect(await miss(11_000)).toBe(2_457_600)

  helperTimeout = false
  rows = sample(19)
  await vi.advanceTimersByTimeAsync(25_000)
  expect(await readAppMemoryTotal()).toBe(47_185_920)
})

it('falls through missing self, failed metrics or imports, and unavailable process RSS', async () => {
  const { readAppMemoryTotal } = await import('./app-memory-total')
  expect(await readAppMemoryTotal()).toBe(32_505_856)
  rows = `${tabPid} 111\n`
  await vi.advanceTimersByTimeAsync(15_000)
  expect(await readAppMemoryTotal()).toBe(32_505_856)
  metrics = () => {
    throw new Error('metrics unavailable')
  }
  await vi.advanceTimersByTimeAsync(8_000)
  expect(await readAppMemoryTotal()).toBe(32_505_856)

  vi.resetModules()
  vi.doMock('./darwin-process-footprint', () => {
    throw new Error('import unavailable')
  })
  metrics = () => appMetrics
  const { readAppMemoryTotal: readWithoutHelper } = await import('./app-memory-total')
  expect(await readWithoutHelper()).toBe(2_457_600)

  vi.doUnmock('./darwin-process-footprint')
  vi.resetModules()
  metrics = () => []
  const { readAppMemoryTotal: readWithoutMetrics } = await import('./app-memory-total')
  const memoryUsage = vi.spyOn(process, 'memoryUsage').mockReturnValue({
    rss: 123_456,
    heapTotal: 0,
    heapUsed: 0,
    external: 0,
    arrayBuffers: 0
  })
  expect(await readWithoutMetrics()).toBe(123_456)
  vi.resetModules()
  memoryUsage.mockImplementation(() => {
    throw new Error('RSS unavailable')
  })
  const { readAppMemoryTotal: readWithoutRss } = await import('./app-memory-total')
  expect(await readWithoutRss()).toBe(1)
})
