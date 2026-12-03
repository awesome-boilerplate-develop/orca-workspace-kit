import type { NestedRepoScanResult } from '../project/groups/project-group-types'

/** The most repositories one workspace setup takes from a scan. */
export const WORKSPACE_SCAN_REPO_CAP = 20

/** Why a scan is not a full answer; absent means it read everything and found what it found. */
export type WorkspaceScanReport =
  /** Nothing was read: the root itself could not be scanned. `code` is the system error code when there is one. */
  | { kind: 'failed'; code: string | null; raw: string }
  /** Some folders were skipped; the repos found are real but may not be all. */
  | {
      kind: 'partial'
      /** Root-relative names of the first unreadable folders. */
      unreadable: string[]
      unreadableCount: number
      timeoutSeconds: number | null
      depthLimit: number | null
      raw: string | null
    }
  /** More repositories than the cap: the scan stopped at the cap. */
  | { kind: 'too-many'; cap: number }

export type ScanErrorClass = 'permission' | 'missing' | 'disk' | 'other'

export function classifyScanError(code: string | null): ScanErrorClass {
  switch (code) {
    case 'EPERM':
    case 'EACCES':
      return 'permission'
    case 'ENOENT':
    case 'ENOTDIR':
      return 'missing'
    case 'EIO':
    case 'ETIMEDOUT':
    case 'ENXIO':
    case 'ENODEV':
    case 'EHOSTDOWN':
    case 'ENETDOWN':
    case 'ENOTCONN':
      return 'disk'
    default:
      return 'other'
  }
}

/** The leading `EACCES` of an error text such as "EACCES: permission denied, scandir '…'". */
export function scanErrorCodeOf(error: unknown): string | null {
  const code = (error as { code?: unknown } | null)?.code
  if (typeof code === 'string') {
    return code
  }
  const text = error instanceof Error ? error.message : typeof error === 'string' ? error : ''
  return /\b(E[A-Z0-9]{3,})\b/.exec(text)?.[1] ?? null
}

/**
 * Reads a host scan result into what the member must be told. `relative` maps an absolute folder to a root-relative
 * name (or null when it is the root). Over the cap is checked first: the scan stopped there, so nothing else is known.
 */
export function reportOfNestedScan(
  scan: NestedRepoScanResult,
  relative: (path: string) => string | null,
  cap: number = WORKSPACE_SCAN_REPO_CAP
): WorkspaceScanReport | null {
  if (scan.repos.length > cap) {
    return { kind: 'too-many', cap }
  }
  const unreadable = scan.unreadable ?? []
  const rootError = unreadable.find((folder) => relative(folder.path) === null)
  if (rootError) {
    return {
      kind: 'failed',
      code: rootError.code ?? scanErrorCodeOf(rootError.message),
      raw: rootError.message
    }
  }
  const unreadableCount = scan.unreadableFolders ?? 0
  const timeoutSeconds = scan.timedOut
    ? Math.max(1, Math.round((scan.timeoutMs ?? scan.durationMs) / 1000))
    : null
  const depthLimit = scan.depthCapped === true ? scan.maxDepth : null
  if (unreadableCount === 0 && timeoutSeconds === null && depthLimit === null && !scan.truncated) {
    return null
  }
  return {
    kind: 'partial',
    unreadable: unreadable.flatMap((folder) => relative(folder.path) ?? []),
    unreadableCount,
    timeoutSeconds,
    depthLimit,
    raw: unreadable[0]?.message ?? null
  }
}
