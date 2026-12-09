// The Skills & subagents row in Review, and the Apply rows with a skipped item.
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
      kind: 'create',
      label: '.workspace/instructions.md',
      target: '.workspace/instructions.md',
      op: { type: 'create-dir', path: '.workspace' },
      skippable: false,
      status: 'done',
      error: null
    },
    {
      id: 'skills',
      kind: 'create',
      label: 'Skills & subagents in .claude/',
      target: '.claude',
      op: {
        type: 'skills',
        repos: ['api', 'web'],
        items: [
          { action: 'link', kind: 'skill', name: 'db-migrate', repo: 'api', prefix: 'api' },
          { action: 'link', kind: 'agent', name: 'reviewer', repo: 'web', prefix: 'web' },
          { action: 'copy', kind: 'skill', name: 'review-pr', from: 'api' }
        ]
      },
      skippable: true,
      status: 'done',
      error: null,
      itemResults: [
        { key: 'link:skill:api:db-migrate', status: 'written' },
        {
          key: 'link:agent:web:reviewer',
          status: 'skipped',
          reason: 'web-reviewer.md: a file with this name already exists in the root'
        },
        { key: 'copy:skill:review-pr', status: 'unchanged' }
      ]
    },
    {
      id: 'skills-web',
      kind: 'create',
      label: 'Link 2 skills from docs',
      target: '.claude',
      op: {
        type: 'skills',
        repos: ['docs'],
        items: [
          { action: 'link', kind: 'skill', name: 'write-doc', repo: 'docs', prefix: 'docs' },
          { action: 'link', kind: 'skill', name: 'style', repo: 'docs', prefix: 'docs' }
        ]
      },
      skippable: true,
      status: 'done',
      error: null,
      itemResults: [
        { key: 'link:skill:docs:write-doc', status: 'written' },
        { key: 'link:skill:docs:style', status: 'written' }
      ]
    }
  ]
}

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
