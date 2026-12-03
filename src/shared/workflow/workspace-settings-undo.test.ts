import { describe, expect, it } from 'vitest'
import { applyMemberDraftEdit } from './workspace-setup-member-edits'
import {
  createEmptyWorkspaceSetupDraft,
  scannedWorkspaceRepo,
  type WorkspaceSetupDraft
} from './workspace-setup-draft'
import { workspaceSettingsChanges } from './workspace-settings-changes'
import { settingsUndoChanges } from './workspace-settings-undo'

const sso = { repo: '', url: 'https://example.com/sso-docs.git' }
const whole = { repo: '', url: 'https://example.com/docs.git' }

const saved: WorkspaceSetupDraft = {
  ...createEmptyWorkspaceSetupDraft('multi-repo', { rootHasGit: true }),
  agent: { agentId: 'claude', useAsWorkspaceDefault: false },
  docs: {
    team: whole,
    teamSource: null,
    teamChosenByMember: false,
    teamFromConfig: true,
    links: []
  },
  repos: ['api', 'mobile', 'sso'].map((path) => ({
    ...scannedWorkspaceRepo(path),
    fromConfig: true,
    ...(path === 'sso' ? { docs: sso } : {})
  }))
}

const edit = (draft: WorkspaceSetupDraft, ...edits: Parameters<typeof applyMemberDraftEdit>[1][]) =>
  edits.reduce(applyMemberDraftEdit, draft)

describe('restore-saved', () => {
  it('restores a Docs block exactly and leaves every other step alone', () => {
    const edited = edit(
      saved,
      {
        kind: 'team-docs',
        team: { repo: '', url: 'https://example.com/other.git' },
        teamSource: null
      },
      {
        kind: 'repo',
        path: 'api',
        patch: { docs: { repo: '', url: 'https://example.com/api-docs.git' } }
      },
      { kind: 'repo', path: 'sso', patch: { docs: undefined } },
      { kind: 'repo', path: 'mobile', patch: { roles: ['reference'] } },
      { kind: 'agent', agent: { agentId: 'codex', useAsWorkspaceDefault: false } }
    )

    const api = applyMemberDraftEdit(edited, {
      kind: 'restore-saved',
      scope: { kind: 'docs-repo', path: 'api' },
      saved
    })
    expect(api.repos.find((row) => row.path === 'api')?.docs).toBeUndefined()
    expect(api.docs.team).toEqual(edited.docs.team)
    expect(api.repos.find((row) => row.path === 'sso')?.docs).toBeUndefined()

    const ssoBack = applyMemberDraftEdit(edited, {
      kind: 'restore-saved',
      scope: { kind: 'docs-repo', path: 'sso' },
      saved
    })
    expect(ssoBack.repos.find((row) => row.path === 'sso')?.docs).toEqual(sso)

    const step = applyMemberDraftEdit(edited, {
      kind: 'restore-saved',
      scope: { kind: 'step', step: 'docs' },
      saved
    })
    expect(workspaceSettingsChanges(saved, step)).toEqual([
      { kind: 'agent' },
      { kind: 'repo', path: 'mobile' }
    ])
    expect(step.agent.agentId).toBe('codex')
    expect(step.repos.find((row) => row.path === 'mobile')?.roles).toEqual(['reference'])
  })

  it('puts a removed or unticked repository back with the docs the Docs step holds now', () => {
    const edited = edit(
      saved,
      { kind: 'repo', path: 'api', patch: { included: false } },
      { kind: 'repo', path: 'sso', patch: { included: false } },
      { kind: 'remove-repo', path: 'mobile' }
    )
    const step = applyMemberDraftEdit(edited, {
      kind: 'restore-saved',
      scope: { kind: 'step', step: 'repositories' },
      saved
    })
    expect(step.repos.map((row) => [row.path, row.included])).toEqual([
      ['api', true],
      ['sso', true],
      ['mobile', true]
    ])
    // Docs were not undone: sso's saved docs came back only because the row kept them while unticked.
    expect(step.repos.find((row) => row.path === 'mobile')?.docs).toBeUndefined()
  })

  it('lists only the Docs repositories still in the workspace as Docs changes', () => {
    const edited = edit(saved, { kind: 'repo', path: 'sso', patch: { included: false } })
    expect(settingsUndoChanges(saved, edited, { kind: 'step', step: 'docs' })).toEqual([])
    expect(settingsUndoChanges(saved, edited, { kind: 'step', step: 'repositories' })).toEqual([
      { kind: 'repo', path: 'sso' }
    ])
  })
})
