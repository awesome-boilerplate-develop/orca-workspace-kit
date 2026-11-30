import { describe, expect, it } from 'vitest'
import {
  planWorkspaceTabsMigration,
  resolveWorkspaceTabsMigration
} from './workspace-tabs-migration'

const repo = (id: string, path: string, extra: Record<string, unknown> = {}) => ({
  id,
  path,
  connectionId: null,
  executionHostId: null,
  ...extra
})

describe('planWorkspaceTabsMigration (D16)', () => {
  it('opens one tab per top-level workspace and never one for a repo inside another workspace', () => {
    const tabs = planWorkspaceTabsMigration({
      repos: [
        repo('api', '/w/fpt/api', { projectGroupId: 'g-fpt' }),
        repo('solo', '/w/solo'),
        repo('solo-child', '/w/solo/packages/lib'),
        repo('web', '/w/fpt/web', { projectGroupId: 'g-fpt' }),
        repo('hidden', '/w/hidden', { hiddenAt: 1 }),
        // Same path on another host is a different workspace.
        repo('remote-solo-child', '/w/solo/packages/lib', { executionHostId: 'runtime:env-1' }),
        repo('rooted', '/w/rooted')
      ],
      projectGroups: [
        { id: 'g-fpt', name: 'FPT', parentPath: '/w/fpt', connectionId: null },
        { id: 'g-manual', name: 'Manual', parentPath: null, connectionId: null },
        // A group whose root is already a registered repo reuses that repo.
        { id: 'g-rooted', name: 'Rooted', parentPath: '/w/rooted/', connectionId: null },
        { id: 'g-nested', name: 'Nested', parentPath: '/w/fpt/sub', connectionId: null }
      ]
    })
    expect(tabs).toEqual([
      {
        kind: 'group-root',
        groupId: 'g-fpt',
        path: '/w/fpt',
        name: 'FPT',
        hostId: 'local',
        connectionId: null
      },
      { kind: 'repo', repoId: 'solo' },
      { kind: 'repo', repoId: 'remote-solo-child' },
      { kind: 'repo', repoId: 'rooted' }
    ])
  })

  // No project is lost when a group root cannot be had (SSH host, hidden root, failed registration).
  it('replans a failed group root into its members, per host and group', async () => {
    const repos = [
      repo('api', '/srv/team/api', { executionHostId: 'ssh:box' }),
      repo('a', '/srv/team/apps/a', { executionHostId: 'ssh:box' }),
      repo('b', '/srv/team/apps/b', { executionHostId: 'ssh:box' }),
      repo('local-api', '/srv/team/api')
    ]
    const group = (id: string, parentPath: string, executionHostId: string | null) => ({
      id,
      name: id,
      parentPath,
      connectionId: null,
      executionHostId
    })
    const asked: string[] = []
    const tabs = await resolveWorkspaceTabsMigration({
      repos,
      projectGroups: [
        group('team', '/srv/team', 'ssh:box'),
        group('apps', '/srv/team/apps', 'ssh:box'),
        // The same group id on this computer resolves on its own.
        group('team', '/srv/team', null)
      ],
      resolveGroupRoot: async (tab) => {
        asked.push(`${tab.hostId}:${tab.groupId}`)
        return tab.hostId === 'ssh:box' && tab.groupId === 'team'
          ? null
          : `root-${tab.hostId}-${tab.groupId}`
      }
    })
    expect(tabs).toEqual(['api', 'root-ssh:box-apps', 'root-local-team'])
    expect(asked).toEqual(['ssh:box:team', 'local:team', 'ssh:box:apps'])
  })
})
