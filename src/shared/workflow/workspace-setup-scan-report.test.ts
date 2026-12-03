import { describe, expect, it } from 'vitest'
import type { NestedRepoScanResult } from '../project/groups/project-group-types'
import {
  classifyScanError,
  reportOfNestedScan,
  scanErrorCodeOf,
  WORKSPACE_SCAN_REPO_CAP
} from './workspace-setup-scan-report'

const ROOT = '/work/ws'
const relative = (path: string): string | null =>
  path === ROOT ? null : path.slice(ROOT.length + 1)

function scan(overrides: Partial<NestedRepoScanResult> = {}): NestedRepoScanResult {
  return {
    selectedPath: ROOT,
    selectedPathKind: 'non_git_folder',
    repos: [],
    truncated: false,
    timedOut: false,
    stopped: false,
    durationMs: 12,
    maxDepth: 3,
    maxRepos: 21,
    timeoutMs: null,
    ...overrides
  }
}

describe('reportOfNestedScan', () => {
  it('reads "found 0" as complete only when nothing was skipped', () => {
    expect(reportOfNestedScan(scan(), relative)).toBeNull()
  })

  it('reports an unreadable root as a failure with the raw error, never as an empty folder', () => {
    const message = "EACCES: permission denied, scandir '/work/ws'"
    expect(
      reportOfNestedScan(
        scan({ unreadableFolders: 1, unreadable: [{ path: ROOT, code: 'EACCES', message }] }),
        relative
      )
    ).toEqual({ kind: 'failed', code: 'EACCES', raw: message })
  })

  it('reports unreadable children, timeout seconds and depth with the real limits', () => {
    expect(
      reportOfNestedScan(
        scan({
          unreadableFolders: 2,
          unreadable: [{ path: `${ROOT}/mobile`, code: 'EACCES', message: 'EACCES: x' }],
          timedOut: true,
          timeoutMs: 30_000,
          depthCapped: true,
          maxDepth: 8
        }),
        relative
      )
    ).toEqual({
      kind: 'partial',
      unreadable: ['mobile'],
      unreadableCount: 2,
      timeoutSeconds: 30,
      depthLimit: 8,
      raw: 'EACCES: x'
    })
  })

  it('stops at the cap: one more than the cap is too many, exactly the cap is complete', () => {
    const repos = (count: number) =>
      Array.from({ length: count }, (_, i) => ({
        path: `${ROOT}/r${i}`,
        displayName: `r${i}`,
        depth: 1
      }))
    expect(
      reportOfNestedScan(scan({ repos: repos(WORKSPACE_SCAN_REPO_CAP + 1) }), relative)
    ).toEqual({ kind: 'too-many', cap: 20 })
    expect(reportOfNestedScan(scan({ repos: repos(WORKSPACE_SCAN_REPO_CAP) }), relative)).toBeNull()
  })
})

describe('scan error classes', () => {
  it('maps system codes to the reason shown to the member', () => {
    expect(['EPERM', 'EACCES'].map(classifyScanError)).toEqual(['permission', 'permission'])
    expect(classifyScanError('ENOENT')).toBe('missing')
    expect(['EIO', 'ETIMEDOUT'].map(classifyScanError)).toEqual(['disk', 'disk'])
    expect(classifyScanError('EMFILE')).toBe('other')
    expect(classifyScanError(null)).toBe('other')
  })

  it('reads the code from an error text when the error object lost it', () => {
    expect(scanErrorCodeOf(new Error("EPERM: operation not permitted, scandir '/x'"))).toBe('EPERM')
    expect(scanErrorCodeOf(new Error('ssh_connection_unavailable'))).toBeNull()
  })
})
