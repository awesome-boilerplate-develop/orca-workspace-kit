import { describe, expect, it } from 'vitest'
import type { WorkspaceTeamDocs } from '../workspace-kit/workspace-instructions-config'
import { createEmptyWorkspaceSetupDraft, scannedWorkspaceRepo } from './workspace-setup-draft'
import type { WorkspaceSetupPathState } from './workspace-setup-host-ops'
import { rulesTeamDocsSources } from './workspace-setup-rules-team-docs'

type Row = {
  name: string
  docs: WorkspaceTeamDocs
  states: Record<string, WorkspaceSetupPathState> | null
  expected: { linkPath: string; status: string }
}

// The Rules agent reads only what the host has now; a repository the URL names that is not there is the Apply clone.
const ROWS: Row[] = [
  {
    name: 'local folder on the host',
    docs: { folder: './api/docs/' },
    states: { 'api/docs': 'directory' },
    expected: { linkPath: 'api/docs', status: 'readable' }
  },
  {
    name: 'local folder the host does not have',
    docs: { folder: 'notes' },
    states: { notes: 'missing' },
    expected: { linkPath: 'notes', status: 'missing' }
  },
  {
    name: 'external folder',
    docs: { externalFolder: '/srv/team-docs/' },
    states: { '/srv/team-docs': 'directory' },
    expected: { linkPath: '/srv/team-docs', status: 'readable' }
  },
  {
    name: 'URL of a repository already in the workspace, with a folder inside it',
    docs: { repo: 'api', url: 'https://github.com/acme/api.git', path: 'docs' },
    states: { api: 'git-repo', 'api/docs': 'directory' },
    expected: { linkPath: 'api/docs', status: 'readable' }
  },
  {
    name: 'URL cloned on Apply',
    docs: { repo: 'team-docs', url: 'https://github.com/acme/team-docs' },
    states: { 'team-docs': 'missing' },
    expected: { linkPath: 'team-docs', status: 'after-apply' }
  },
  {
    name: 'existing repository whose docs folder is missing',
    docs: { repo: 'api', url: 'https://github.com/acme/api.git', path: 'guides' },
    states: { api: 'git-repo', 'api/guides': 'missing' },
    expected: { linkPath: 'api/guides', status: 'missing' }
  },
  {
    name: 'no host answer yet',
    docs: { folder: 'api/docs' },
    states: null,
    expected: { linkPath: 'api/docs', status: 'checking' }
  }
]

describe('team docs sources the Rules agent can read', () => {
  it.each(ROWS)('$name', ({ docs, states, expected }) => {
    const draft = createEmptyWorkspaceSetupDraft('multi-repo')
    draft.repos = [scannedWorkspaceRepo('api')]
    draft.docs = { ...draft.docs, team: docs }
    expect(rulesTeamDocsSources(draft, states)).toEqual([
      expect.objectContaining({ repoPath: null, ...expected })
    ])
  })
})
