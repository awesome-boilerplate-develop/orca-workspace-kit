// @vitest-environment happy-dom

import { describe, expect, it } from 'vitest'
import { useAppStore } from '@/store/index'
import type { AppState } from '@/store/types'
import type { WorkspaceSessionState } from '../../../../../../shared/workspace-session/workspace-session-state-types'
import type { Tab } from '../../../../../../shared/workspace-layout/tab-groups/tab-types'
import { workspaceSessionStateSchema } from '../../../../../../shared/workspace-session/workspace-session-schema'
import { buildWorkspaceSessionPayload } from '../../persistence/workspace-session'
import { claimOwnedTab } from './owned-tab-claim'
import { loadWorkspaceLayout } from '../../../../../../shared/workspace-layout/persistence/workspace-layout-load'
import { saveWorkspaceLayout } from '../../../../../../shared/workspace-layout/persistence/workspace-layout-save'
import { nameBasedLoadContext } from '../../../../../../shared/workspace-layout/persistence/workspace-layout-minted-ids'
import { applyLayoutCommand } from '../../../../../../shared/workspace-layout/workspace-layout-commands'

// A lost flag puts Project Setup's agent in the tab strip; a dropped row loses the session itself.
// Both the window's save and main's own layout rewrite (no window open) must keep the tab owned.

const WORKTREE = 'repo::/repo'
const OWNER = { kind: 'workflow-setup', workspaceKey: 'repo' } as const
const OWNED_LEAF = '7c9e6679-7425-40de-944b-e07fc1f90ae7'

function resetStore(): void {
  useAppStore.setState(useAppStore.getInitialState(), true)
  useAppStore.setState(
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: a partial catalog with only the fields hydration validity reads.
    {
      repos: [{ id: 'repo', path: '/repo', kind: 'git', executionHostId: 'local' }],
      worktreesByRepo: {
        repo: [{ id: WORKTREE, repoId: 'repo', path: '/repo', hostId: 'local', branch: 'main' }]
      },
      detectedWorktreesByRepo: {},
      folderWorkspaces: [],
      activeWorktreeId: WORKTREE
    } as unknown as Partial<AppState>
  )
}

function chatTab(id: string, sortOrder: number): Tab {
  return {
    id,
    entityId: `session-${id}`,
    groupId: 'group',
    worktreeId: WORKTREE,
    executionHostId: 'local',
    contentType: 'agent-session',
    agentSessionAgent: 'claude',
    label: id,
    customLabel: null,
    color: null,
    sortOrder,
    createdAt: sortOrder + 1
  }
}

function session(tabs: Tab[]): WorkspaceSessionState {
  return {
    activeRepoId: 'repo',
    activeWorktreeId: WORKTREE,
    activeTabId: null,
    tabsByWorktree: {},
    terminalLayoutsByTabId: {},
    activeTabTypeByWorktree: { [WORKTREE]: 'agent-session' },
    unifiedTabs: { [WORKTREE]: tabs },
    tabGroups: {
      [WORKTREE]: [
        {
          id: 'group',
          worktreeId: WORKTREE,
          activeTabId: tabs.at(-1)?.id ?? null,
          tabOrder: tabs.map((tab) => tab.id)
        }
      ]
    }
  }
}

/** Claims `owned`, saves through the window's writer and main's schema, then restores. */
function claimSaveRestore(tabs: Tab[]): AppState {
  resetStore()
  useAppStore.getState().hydrateTabsSession(session(tabs))
  expect(claimOwnedTab(WORKTREE, 'owned', OWNER)).toBe(true)
  const saved = workspaceSessionStateSchema.parse(
    JSON.parse(JSON.stringify(buildWorkspaceSessionPayload(useAppStore.getState())))
  )
  resetStore()
  useAppStore.getState().hydrateTabsSession(saved)
  return useAppStore.getState()
}

function expectOwnedAndHidden(state: AppState): void {
  const owned = state.unifiedTabsByWorktree[WORKTREE]?.find((tab) => tab.id === 'owned')
  expect(owned?.ownedBy).toEqual(OWNER)
  expect(owned?.groupId).toBe('owned-tab:owned')
  for (const group of state.groupsByWorktree[WORKTREE] ?? []) {
    expect(group.tabOrder).not.toContain('owned')
    expect(group.activeTabId).not.toBe('owned')
    expect(group.recentTabIds ?? []).not.toContain('owned')
  }
}

describe('owned tabs across restarts', () => {
  it('come back owned and out of every group, beside the workspace’s own tabs', () => {
    const state = claimSaveRestore([chatTab('visible', 0), chatTab('owned', 1)])
    expectOwnedAndHidden(state)
    expect(state.groupsByWorktree[WORKTREE]?.map((group) => group.tabOrder)).toEqual([['visible']])
    // The group's selection falls back to the tab it had before the owned one opened.
    expect(state.groupsByWorktree[WORKTREE]?.[0]?.activeTabId).toBe('visible')
  })

  it('survive in a workspace that shows no tab at all', () => {
    const state = claimSaveRestore([chatTab('owned', 0)])
    expectOwnedAndHidden(state)
    expect(state.groupsByWorktree[WORKTREE] ?? []).toEqual([])
  })

  it('stay owned and in no group when main rewrites the layout without a window', () => {
    const owned = (tab: Tab): Tab => ({ ...tab, ownedBy: OWNER, groupId: `owned-tab:${tab.id}` })
    const terminal: Tab = {
      ...chatTab('owned-term', 2),
      entityId: 'owned-term',
      contentType: 'terminal',
      agentSessionAgent: undefined
    }
    const stored: WorkspaceSessionState = {
      ...session([chatTab('visible', 0)]),
      unifiedTabs: {
        [WORKTREE]: [chatTab('visible', 0), owned(chatTab('owned', 1)), owned(terminal)]
      },
      tabsByWorktree: {
        [WORKTREE]: [
          {
            id: 'owned-term',
            ptyId: 'pty-owned',
            worktreeId: WORKTREE,
            title: 'Claude',
            customTitle: null,
            color: null,
            sortOrder: 0,
            createdAt: 3
          }
        ]
      },
      // The hidden agent's live process and screen: losing them orphans the running agent.
      terminalLayoutsByTabId: {
        'owned-term': {
          root: { type: 'leaf', leafId: OWNED_LEAF },
          activeLeafId: OWNED_LEAF,
          expandedLeafId: null,
          ptyIdsByLeafId: { [OWNED_LEAF]: 'pty-owned' },
          buffersByLeafId: { [OWNED_LEAF]: 'setup agent scrollback' }
        }
      }
    }
    // What a phone opening a chat does to a windowless host: load, one command, save.
    const loaded = loadWorkspaceLayout('local', stored, nameBasedLoadContext())
    const applied = applyLayoutCommand(
      loaded.layout,
      {
        type: 'openAgentSessionTab',
        workspace: WORKTREE,
        sessionId: 'session-phone',
        agent: 'claude',
        tabId: 'phone'
      },
      { mintId: () => 'minted', mintLeafId: () => 'leaf', now: () => 10 }
    )
    expect(applied.ok).toBe(true)
    const saved = saveWorkspaceLayout({
      ...loaded,
      layout: applied.ok ? applied.model : loaded.layout
    })
    const tabs = saved.unifiedTabs?.[WORKTREE] ?? []
    for (const id of ['owned', 'owned-term']) {
      const tab = tabs.find((candidate) => candidate.id === id)
      expect(tab?.ownedBy).toEqual(OWNER)
      expect(tab?.groupId).toBe(`owned-tab:${id}`)
    }
    expect(saved.tabGroups?.[WORKTREE]?.flatMap((group) => group.tabOrder).sort()).toEqual([
      'phone',
      'visible'
    ])
    expect(saved.tabsByWorktree[WORKTREE]?.find((row) => row.id === 'owned-term')?.ptyId).toBe(
      'pty-owned'
    )
    expect(saved.terminalLayoutsByTabId['owned-term']).toMatchObject({
      ptyIdsByLeafId: { [OWNED_LEAF]: 'pty-owned' },
      buffersByLeafId: { [OWNED_LEAF]: 'setup agent scrollback' }
    })
  })

  it('survive main’s rewrite of a workspace that shows no tab at all', () => {
    const stored: WorkspaceSessionState = {
      ...session([]),
      unifiedTabs: {
        [WORKTREE]: [{ ...chatTab('owned', 0), ownedBy: OWNER, groupId: 'owned-tab:owned' }]
      },
      tabGroups: {}
    }
    const saved = saveWorkspaceLayout(loadWorkspaceLayout('local', stored, nameBasedLoadContext()))
    expect(saved.unifiedTabs?.[WORKTREE]?.map((tab) => [tab.id, tab.ownedBy, tab.groupId])).toEqual(
      [['owned', OWNER, 'owned-tab:owned']]
    )
    expect(saved.tabGroups?.[WORKTREE]).toBeUndefined()
  })
})
