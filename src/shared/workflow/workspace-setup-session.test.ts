import { describe, expect, it } from 'vitest'
import { createEmptyWorkspaceSetupDraft, scannedWorkspaceRepo } from './workspace-setup-draft'
import type { WorkspaceSetupSession } from './workspace-setup-session'
import { normalizeWorkspaceSetupSessions } from './workspace-setup-session-schema'
import { createSetupPlanSchema } from '../workspace-kit/setup-plan-schema'
import { mergeSetupPlanIntoDraft } from './workspace-setup-chat-plan'
import { applyMemberDraftEdit } from './workspace-setup-member-edits'
import {
  createWorkspaceSetupSession,
  interruptWorkspaceSetupRun,
  workspaceSetupProgressForSession
} from './workspace-setup-session'

function session(): WorkspaceSetupSession {
  const draft = createEmptyWorkspaceSetupDraft('multi-repo', { rootHasGit: false })
  return {
    ...createWorkspaceSetupSession('/work/acme', draft, 'guided', 1_700_000_000_000),
    setupId: 'setup-1',
    draft: {
      ...draft,
      agent: { agentId: 'codex', useAsWorkspaceDefault: false },
      repos: [
        {
          ...scannedWorkspaceRepo('api'),
          clone: { url: 'https://org:hunter2@dev.azure.com/org/p/_git/api', branch: 'dev' }
        }
      ],
      docs: {
        team: { externalFolder: '/srv/team-docs' },
        teamSource: 'local-folder',
        teamChosenByMember: true,
        teamFromConfig: false,
        links: [
          {
            line: '- [wiki](https://wiki.example.com) — Wiki',
            target: { url: 'https://wiki.example.com' }
          },
          { target: { path: 'docs/a.md' }, description: 'Specs' }
        ]
      },
      agentInstructions: {
        claudeCheck: { status: 'needs-import', target: 'CLAUDE.local.md' },
        addAgentsImport: true,
        claudeVersion: '2.1.300'
      }
    },
    wizard: {
      stepId: 'docs',
      reachedStepIds: ['choose-ai', 'start', 'docs'],
      skippedStepIds: ['rules']
    },
    apply: {
      runId: 'run-1',
      startedAt: 1_700_000_000_500,
      root: { repoId: 'repo-1', executionHostId: 'local', rootPath: '/work/acme' },
      attention: null,
      background: false,
      state: 'running',
      tasks: [
        {
          id: 'clone:api',
          kind: 'clone',
          op: {
            type: 'clone',
            path: 'api',
            url: 'https://org@dev.azure.com/org/p/_git/api',
            branch: 'dev'
          },
          skippable: true,
          label: 'Clone api',
          target: 'api',
          status: 'done',
          error: null
        },
        {
          id: 'git-init',
          kind: 'run',
          op: { type: 'git-init' },
          skippable: false,
          label: 'git init',
          target: '.',
          status: 'running',
          error: null
        },
        {
          id: 'agents-md',
          kind: 'create',
          op: {
            type: 'edit-file',
            path: 'AGENTS.md',
            edit: {
              type: 'marked-block',
              block: {
                syntax: 'html-comment',
                label: 'managed by Aurox; edits inside are overwritten',
                legacyLabel: 'managed by Orca',
                lines: ['x'],
                placement: 'top'
              }
            }
          },
          skippable: false,
          label: 'AGENTS.md',
          target: 'AGENTS.md',
          status: 'pending',
          error: null
        }
      ]
    }
  }
}

describe('workspace setup sessions', () => {
  it('round-trips through the persisted UI state and drops malformed entries', () => {
    const saved = {
      acme: session(),
      broken: { ...session(), draft: { kind: 'nope' } },
      '': session()
    }
    const restored = normalizeWorkspaceSetupSessions(JSON.parse(JSON.stringify(saved)))
    // Everything survives except the pasted password, which never comes back from the profile.
    const expected = session()
    expected.draft.repos[0].clone = {
      url: 'https://org@dev.azure.com/org/p/_git/api',
      branch: 'dev'
    }
    expect(restored).toEqual({ acme: expected })
  })

  it('saves any plan the 6A merge accepts with its notes and chat as one session, never dropping it', () => {
    // A custom catalog the 6A plan schema accepts: more roles than any fixed cap, each one long.
    const roles = Array.from({ length: 24 }, (_, index) => `role-${index}-${'x'.repeat(70)}`)
    let draft = { ...createEmptyWorkspaceSetupDraft('multi-repo'), roles }
    draft = { ...draft, repos: [{ ...scannedWorkspaceRepo('api'), onDisk: true }] }
    draft = applyMemberDraftEdit(draft, { kind: 'repo', path: 'api', patch: { roles: [roles[0]] } })
    const plan = createSetupPlanSchema(roles).parse({
      schemaVersion: 1,
      kind: 'setup-plan',
      repos: [{ path: 'api', source: 'existing', roles, why: 'all of them' }]
    })
    const merged = mergeSetupPlanIntoDraft(draft, plan)
    expect(merged.notes).toEqual([
      { reason: 'kept-setting', from: 'member', path: 'api', patch: { roles } }
    ])
    const saved: WorkspaceSetupSession = {
      ...createWorkspaceSetupSession('/work/acme', merged.draft, 'guided', 1),
      setupId: 'setup-2',
      draftFiles: [{ name: 'setup-plan.json', signature: 'sig' }],
      chat: {
        agent: 'claude',
        surface: 'chat',
        tabId: 'tab-1',
        launchId: 'launch-1',
        launchedAt: 1,
        rulesStarted: true,
        baseline: {
          'setup-plan.json': { status: 'missing' },
          'rule-plan.json': { status: 'unknown' }
        },
        setupPlanNotes: merged.notes,
        reviewed: { setupPlan: 'sig', rulePlan: null }
      }
    }
    const restored = normalizeWorkspaceSetupSessions(JSON.parse(JSON.stringify({ acme: saved })))
    expect(restored).toEqual({ acme: saved })
  })

  it('turns a run Orca quit during into Needs attention on the interrupted task', () => {
    const run = interruptWorkspaceSetupRun(session().apply!)
    expect(run.state).toBe('needs-attention')
    expect(run.tasks.map((task) => [task.id, task.status, task.error])).toEqual([
      ['clone:api', 'done', null],
      ['git-init', 'failed', 'interrupted'],
      ['agents-md', 'pending', null]
    ])
    expect(workspaceSetupProgressForSession({ ...session(), apply: run })).toEqual({
      phase: 'needs-attention',
      failedTaskId: 'git-init',
      failedTaskLabel: 'git init'
    })
    // Quit after the last row but before the readiness check: still not a success.
    const finished = session().apply!
    finished.tasks = finished.tasks.map((task) => ({ ...task, status: 'done' }))
    expect(interruptWorkspaceSetupRun(finished)).toMatchObject({
      state: 'needs-attention',
      attention: { taskId: null }
    })
    expect(workspaceSetupProgressForSession({ ...session(), apply: null })).toEqual({
      phase: 'paused',
      stepId: 'docs',
      stepLabel: 'Knowledge',
      stepsLeft: 6
    })
  })

  it('keeps a session saved before run rows carried their ops, without guessing what they did', () => {
    const legacy = JSON.parse(JSON.stringify(session()))
    delete legacy.detection
    delete legacy.draftFiles
    legacy.apply = {
      runId: 'old',
      startedAt: 5,
      background: false,
      state: 'running',
      tasks: [
        {
          id: 'git-init',
          kind: 'run',
          label: 'git init',
          target: '.',
          status: 'running',
          error: null
        }
      ]
    }
    const restored = normalizeWorkspaceSetupSessions({ acme: legacy }).acme
    expect(restored.draft.agent).toEqual({ agentId: 'codex', useAsWorkspaceDefault: false })
    expect(restored.detection).toEqual({ status: 'conclusive', message: null })
    expect(restored.draftFiles).toEqual([])
    expect(restored.apply).toMatchObject({ runId: 'old', state: 'needs-attention', tasks: [] })
    // A row whose op is not one Orca writes drops the session rather than running it.
    const forged = JSON.parse(JSON.stringify(session()))
    forged.apply.tasks[0].op = {
      type: 'edit-file',
      path: 'x',
      edit: { type: 'shell', command: 'rm' }
    }
    expect(normalizeWorkspaceSetupSessions({ acme: forged })).toEqual({})
  })
})
