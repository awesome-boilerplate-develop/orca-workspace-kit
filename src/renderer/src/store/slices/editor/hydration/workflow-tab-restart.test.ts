// @vitest-environment happy-dom

import { describe, expect, it } from 'vitest'
import { useAppStore } from '@/store/index'
import type { AppState } from '@/store/types'
import type { WorkspaceSessionState } from '../../../../../../shared/workspace-session/workspace-session-state-types'
import type { Tab } from '../../../../../../shared/workspace-layout/tab-groups/tab-types'
import { workflowTabExecutionHostId } from '../../../../../../shared/workflow/workflow-tab-id'
import { buildWorkspaceSessionPayload } from '../../../../lib/workspace/persistence/workspace-session'

const WORKTREE = 'repo::/repo'
const VIEW = 'repo::/repo::workflow'
// Written by the first Step 3 build: the host lived in the id.
const LEGACY_VIEW = 'repo::/repo::workflow@local'

function resetStore(): void {
  useAppStore.setState(useAppStore.getInitialState(), true)
  useAppStore.setState(
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: a partial catalog with only the fields hydration validity reads.
    {
      repos: [{ id: 'repo', path: '/repo', kind: 'folder', executionHostId: 'local' }],
      worktreesByRepo: {
        repo: [{ id: WORKTREE, repoId: 'repo', path: '/repo', hostId: 'local', branch: '' }]
      },
      detectedWorktreesByRepo: {},
      folderWorkspaces: [],
      activeWorktreeId: WORKTREE
    } as unknown as Partial<AppState>
  )
}

function workflowTab(id: string, label: string, sortOrder: number, extra: Partial<Tab> = {}): Tab {
  return {
    id,
    entityId: id,
    groupId: 'group',
    worktreeId: WORKTREE,
    contentType: 'workflow',
    label,
    customLabel: null,
    color: null,
    sortOrder,
    createdAt: sortOrder + 1,
    ...extra
  }
}

function session(tabs: Tab[], active: string): WorkspaceSessionState {
  return {
    activeRepoId: 'repo',
    activeWorktreeId: WORKTREE,
    activeTabId: null,
    tabsByWorktree: {},
    terminalLayoutsByTabId: {},
    // No file records: a workflow view never has one on disk.
    openFilesByWorktree: {},
    activeFileIdByWorktree: { [WORKTREE]: active },
    activeTabTypeByWorktree: { [WORKTREE]: 'editor' },
    unifiedTabs: { [WORKTREE]: tabs },
    tabGroups: {
      [WORKTREE]: [
        { id: 'group', worktreeId: WORKTREE, activeTabId: active, tabOrder: tabs.map((t) => t.id) }
      ]
    }
  }
}

/** Startup's order: the tab model, then the editor files behind it. */
function hydrate(saved: WorkspaceSessionState): void {
  useAppStore.getState().hydrateTabsSession(saved)
  useAppStore.getState().hydrateEditorSession(saved)
}

function expectRestored(order: string[], active: string): void {
  const state = useAppStore.getState()
  expect(state.groupsByWorktree[WORKTREE]?.[0]?.tabOrder).toEqual(order)
  expect(state.groupsByWorktree[WORKTREE]?.[0]?.activeTabId).toBe(active)
  expect(
    state.unifiedTabsByWorktree[WORKTREE]?.every((tab) => tab.contentType === 'workflow')
  ).toBe(true)
  expect(state.openFiles.map((file) => [file.id, file.mode]).sort()).toEqual(
    order.map((id) => [id, 'workflow']).sort()
  )
  expect(state.activeFileIdByWorktree[WORKTREE]).toBe(active)
  expect(state.activeTabType).toBe('editor')
}

/** Restores, saves, restores the saved payload, and checks both restores. */
function roundTrip(first: WorkspaceSessionState, order: string[], active: string): void {
  resetStore()
  hydrate(first)
  expectRestored(order, active)
  const saved = buildWorkspaceSessionPayload(useAppStore.getState())
  expect(saved.openFilesByWorktree?.[WORKTREE]).toBeUndefined()
  resetStore()
  hydrate(saved)
  expectRestored(order, active)
}

describe('workflow tabs across restarts', () => {
  it('rebuild from their saved tab alone, and the session they save restores them again', () => {
    roundTrip(session([workflowTab(VIEW, 'Project Setup', 0)], VIEW), [VIEW], VIEW)
    expect(useAppStore.getState().openFiles[0]?.relativePath).toBe('Project Setup')
  })

  it('keep every tab of a bucket, each on its own host, in order and with the selection', () => {
    const tabs = [
      workflowTab(LEGACY_VIEW, 'Overview', 0),
      workflowTab(VIEW, 'Project Setup', 1, { executionHostId: 'ssh:box' })
    ]
    roundTrip(session(tabs, VIEW), [LEGACY_VIEW, VIEW], VIEW)
    const hosts = useAppStore
      .getState()
      .unifiedTabsByWorktree[WORKTREE]?.map((tab) => [tab.id, workflowTabExecutionHostId(tab)])
    // The stamped owner wins; an unstamped legacy id still names its own host, so neither shadows the other.
    expect(hosts).toEqual([
      [LEGACY_VIEW, 'local'],
      [VIEW, 'ssh:box']
    ])
  })
})
