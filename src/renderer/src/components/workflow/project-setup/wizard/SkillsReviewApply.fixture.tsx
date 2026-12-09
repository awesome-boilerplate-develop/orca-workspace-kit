// The Skills & subagents row in Review, and the Apply rows with a skipped item.
import React from 'react'
import { defineFixture } from '../../../../component-fixtures/component-fixture'
import {
  createEmptyWorkspaceSetupDraft,
  scannedWorkspaceRepo
} from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupApplyRun } from '../../../../../../shared/workflow/workspace-setup-session'
import { ApplyRunView } from './ApplyRunView'
import { ReviewSummary } from './ReviewSummary'

const draft = {
  ...createEmptyWorkspaceSetupDraft('multi-repo'),
  repos: [scannedWorkspaceRepo('api'), scannedWorkspaceRepo('web')],
  skills: {
    skipped: false,
    prefixes: { api: 'api', web: 'web' },
    decisions: [
      { kind: 'skill' as const, name: 'review-pr', type: 'shared' as const, repos: ['api', 'web'] },
      {
        kind: 'skill' as const,
        name: 'db-migrate',
        type: 'repo-specific' as const,
        repos: ['api']
      },
      { kind: 'agent' as const, name: 'reviewer', type: 'repo-specific' as const, repos: ['web'] },
      { kind: 'skill' as const, name: 'lint-fix', type: 'installed' as const, repos: ['web'] }
    ]
  }
}

const run: WorkspaceSetupApplyRun = {
  runId: 'fixture',
  startedAt: 1,
  root: { repoId: 'r', executionHostId: 'local', rootPath: '/work/multi' },
  attention: { taskId: 'skills', message: 'Skipped: Skills & subagents' },
  background: false,
  state: 'needs-attention',
  tasks: [
    {
      id: 'edit-instructions',
      kind: 'file',
      label: '.workspace/instructions.md',
      target: '.workspace/instructions.md',
      op: { type: 'create-dir', path: '.workspace' },
      skippable: false,
      status: 'done',
      error: null
    },
    {
      id: 'skills',
      kind: 'skills',
      label: 'Skills & subagents in .claude/',
      target: '.claude',
      op: { type: 'skills', repos: ['api', 'web'], items: [] },
      skippable: true,
      status: 'done',
      error: null,
      itemResults: [
        { key: 'link:skill:api:db-migrate', status: 'written' },
        {
          key: 'link:agent:web:reviewer',
          status: 'skipped',
          reason: 'Another file with this name is already in .claude/agents.'
        },
        { key: 'copy:skill:review-pr', status: 'unchanged' }
      ]
    }
  ]
} as unknown as WorkspaceSetupApplyRun

export const reviewRow = defineFixture({
  width: 720,
  render: () => (
    <ReviewSummary
      draft={draft}
      skippedStepIds={[]}
      plan={null}
      pending={false}
      onChange={() => undefined}
    />
  )
})

export const applyRowsWithSkippedItem = defineFixture({
  width: 720,
  render: () => (
    <ApplyRunView
      workspaceKey="fixture"
      run={run}
      onScreen={false}
      owner="fixture"
      onRetry={() => undefined}
      onSkip={() => undefined}
      onOpenTerminal={() => undefined}
    />
  )
})
