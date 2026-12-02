import { describe, expect, it } from 'vitest'
import { applyMemberDraftEdit } from './workspace-setup-member-edits'
import {
  createEmptyWorkspaceSetupDraft,
  draftFromWorkspaceConfig,
  scannedWorkspaceRepo,
  workspaceConfigFromDraft
} from './workspace-setup-draft'
import type { WorkspaceSetupDraft } from './workspace-setup-draft'
import type { WorkspaceInstructionsConfig } from '../workspace-kit/workspace-instructions-config'
import {
  rebaseWorkspaceSettingsDraft,
  scopeToSettingsChanges,
  workspaceSettingsChanges
} from './workspace-settings-changes'

function saved(roles: Record<string, string[]>, agentId: string): WorkspaceSetupDraft {
  return {
    ...createEmptyWorkspaceSetupDraft('multi-repo', { rootHasGit: true }),
    agent: { agentId, useAsWorkspaceDefault: false },
    repos: Object.entries(roles).map(([path, repoRoles]) => ({
      ...scannedWorkspaceRepo(path),
      roles: repoRoles,
      fromConfig: true
    }))
  }
}

describe('rebaseWorkspaceSettingsDraft', () => {
  it('keeps the member’s changes on a file edited elsewhere and reports settings both changed', () => {
    const oldBase = saved({ api: ['implementation'], web: ['implementation'] }, 'claude')
    const mine = applyMemberDraftEdit(
      applyMemberDraftEdit(oldBase, { kind: 'repo', path: 'api', patch: { roles: ['reference'] } }),
      { kind: 'repo', path: 'web', patch: { roles: ['automation'] } }
    )
    // Elsewhere: web got other roles (overlap), api was left alone, the setup AI changed.
    const theirs = saved({ api: ['implementation'], web: ['runtime-verification'] }, 'codex')

    const kept = rebaseWorkspaceSettingsDraft(oldBase, mine, theirs, 'mine')
    const taken = rebaseWorkspaceSettingsDraft(oldBase, mine, theirs, 'theirs')

    expect(kept).toMatchObject({ kind: 'merged', conflicts: [{ kind: 'repo', path: 'web' }] })
    if (kept.kind !== 'merged' || taken.kind !== 'merged') {
      throw new Error('expected a merge')
    }
    expect(kept.draft.repos.map((repo) => [repo.path, repo.roles])).toEqual([
      ['api', ['reference']],
      ['web', ['automation']]
    ])
    expect(taken.draft.repos.map((repo) => [repo.path, repo.roles])).toEqual([
      ['api', ['reference']],
      ['web', ['runtime-verification']]
    ])
    expect(kept.draft.agent.agentId).toBe('codex')
    expect(workspaceSettingsChanges(theirs, taken.draft)).toEqual([{ kind: 'repo', path: 'api' }])
  })
})

describe('rebaseWorkspaceSettingsDraft: agent', () => {
  it('keeps a Setup AI picked on a file without setupAgent through an unrelated outside edit', () => {
    const file = (webRoles: string[]): WorkspaceInstructionsConfig => ({
      schemaVersion: 1,
      kind: 'multi-repo',
      docs: { team: null },
      workSource: null,
      defaultAgent: 'inherit',
      roles: [],
      repos: [
        { path: 'api', roles: ['implementation'] },
        { path: 'web', roles: webRoles }
      ]
    })
    const oldBase = draftFromWorkspaceConfig(file(['implementation']), { docLinks: [], rules: [] })
    const mine = applyMemberDraftEdit(oldBase, {
      kind: 'agent',
      agent: { ...oldBase.agent, agentId: 'claude' }
    })
    const theirs = draftFromWorkspaceConfig(file(['reference']), { docLinks: [], rules: [] })

    const rebased = rebaseWorkspaceSettingsDraft(oldBase, mine, theirs, 'mine')

    expect(rebased).toMatchObject({ kind: 'merged', conflicts: [] })
    if (rebased.kind !== 'merged') {
      throw new Error('expected a merge')
    }
    expect(workspaceConfigFromDraft(rebased.draft)).toMatchObject({
      setupAgent: 'claude',
      defaultAgent: 'inherit',
      repos: [
        { path: 'api', roles: ['implementation'] },
        { path: 'web', roles: ['reference'] }
      ]
    })
  })
})

describe('settings round trip', () => {
  it('writes back exactly the saved config when nothing was changed', () => {
    const configs: WorkspaceInstructionsConfig[] = [
      {
        schemaVersion: 1,
        kind: 'multi-repo',
        docs: { team: { repo: 'docs', branch: 'main', path: 'team' } },
        workSource: null,
        defaultAgent: 'codex',
        setupAgent: 'claude',
        roles: [],
        repos: [{ path: 'api', roles: [] }]
      },
      {
        schemaVersion: 1,
        kind: 'single-repo',
        docs: { team: null },
        workSource: null,
        defaultAgent: 'codex',
        roles: ['implementation'],
        repos: [{ path: '.', roles: ['implementation'] }]
      }
    ]
    for (const config of configs) {
      const draft = draftFromWorkspaceConfig(config, { docLinks: [], rules: [] })
      expect(workspaceConfigFromDraft(draft)).toEqual(config)
    }
  })
})

describe('settings language', () => {
  it('counts a language-only edit as a change that Apply writes to the instructions', () => {
    const base = {
      ...saved({ api: ['implementation'] }, 'codex'),
      language: { prompt: 'en', files: 'en' }
    }
    const edited = applyMemberDraftEdit(base, {
      kind: 'language',
      language: { prompt: 'vi', files: 'en' }
    })

    expect(workspaceSettingsChanges(base, base)).toEqual([])
    expect(workspaceSettingsChanges(base, edited)).toEqual([{ kind: 'language' }])
    expect(workspaceConfigFromDraft(edited).language).toEqual({ prompt: 'vi', files: 'en' })

    const task = { id: 'instructions', changed: true }
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: only `id` and `changed` are read.
    const scoped = scopeToSettingsChanges([task as never], base, edited)
    expect(scoped[0]?.changed).toBe(true)
  })
})
