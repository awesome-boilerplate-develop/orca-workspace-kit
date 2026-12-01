import { describe, expect, it } from 'vitest'
import type { RulePlan } from '../workspace-kit/rule-plan-schema'
import { parseSetupChatPlanFile } from '../workspace-kit/setup-chat-plan-file'
import { applyWorkspaceFileEdit } from '../workspace-kit/workspace-file-edit'
import { readWorkspaceInstructions } from '../workspace-kit/workspace-instructions'
import { mergeRulePlanIntoDraft } from './workspace-setup-chat-rule-plan'
import { createEmptyWorkspaceSetupDraft, type WorkspaceSetupDraft } from './workspace-setup-draft'
import type { WorkspaceSetupHostFacts } from './workspace-setup-host-ops'
import { buildWorkspaceSetupPlan, type WorkspaceSetupPlan } from './workspace-setup-plan'

function rulePlan(items: unknown[]): RulePlan {
  const parsed = parseSetupChatPlanFile(
    JSON.stringify({ schemaVersion: 1, kind: 'rule-plan', items })
  )
  if (!parsed.ok || parsed.value.kind !== 'rule-plan') {
    throw new Error('invalid rule plan')
  }
  return parsed.value
}

const item = (
  id: string,
  origin: string,
  decision: string,
  extra: Record<string, unknown> = {}
) => ({
  id,
  text: `Rule ${id}`,
  origin,
  decision,
  why: 'w',
  ...extra
})

function plan(
  draft: WorkspaceSetupDraft,
  files: Record<string, string | null>
): WorkspaceSetupPlan {
  const facts: WorkspaceSetupHostFacts = {
    rootPath: '/work/acme',
    git: { state: 'root', parentRoot: null, branch: 'main', remoteUrl: null, message: null },
    exclude: { state: 'own', path: '/work/acme/.git/info/exclude', text: null },
    files: Object.fromEntries(
      Object.entries({
        '.gitignore': null,
        '.workspace/instructions.md': null,
        'AGENTS.md': null,
        ...files
      }).map(([path, text]) => [path, { text, problem: null }])
    ),
    paths: { '.personal-docs': 'missing', '.workspace/setup': 'missing' },
    folders: { '.workspace/rules': 'missing', '.personal-docs/stories': 'missing' },
    clones: {},
    claude: { files: [], version: null }
  }
  return buildWorkspaceSetupPlan({
    draft,
    workspaceName: 'acme',
    host: { supported: true },
    facts,
    kindConfirmed: true,
    rootRegisteredAsGit: true,
    registeredRepoPaths: new Set(),
    existingRules: []
  })
}

/** The text Review shows for a file task: what Apply writes over the text the host read. */
function written(result: WorkspaceSetupPlan, path: string): string {
  const task = result.tasks.find((entry) => entry.target === path)
  if (!task?.preview) {
    throw new Error(task?.error ?? `no write for ${path}`)
  }
  return task.preview
}

describe('Rules table → what Apply writes', () => {
  it('writes every ticked rule of a reviewed single-repo plan: rule files, Always and doc links, kept on re-save', () => {
    const existingGit = '---\nwhen: Before committing\n---\n\nKeep commits small.\n'
    const draft = mergeRulePlanIntoDraft(
      createEmptyWorkspaceSetupDraft('single-repo'),
      rulePlan([
        item('no-secrets', 'suggested', 'always'),
        item('no-push-main', 'chat', 'always'),
        item('bun', 'suggested', 'rule-file', {
          ruleFile: 'dev-workflow.md',
          when: 'Before running'
        }),
        item('commits', 'chat', 'rule-file', { ruleFile: 'git.md', when: 'Before committing' }),
        item('readme', 'suggested', 'doc-link')
      ]),
      { includeSuggestions: true }
    )
    // An agent's own suggestion outside a Suggest rules request starts unticked and is never written.
    const withVolunteer = mergeRulePlanIntoDraft(
      draft,
      rulePlan([
        ...['no-secrets', 'no-push-main'].map((id) =>
          item(id, id === 'no-push-main' ? 'chat' : 'suggested', 'always')
        ),
        item('bun', 'suggested', 'rule-file', {
          ruleFile: 'dev-workflow.md',
          when: 'Before running'
        }),
        item('commits', 'chat', 'rule-file', { ruleFile: 'git.md', when: 'Before committing' }),
        item('readme', 'suggested', 'doc-link'),
        item('volunteer', 'suggested', 'always')
      ])
    )
    const result = plan(withVolunteer, {
      '.workspace/rules/dev-workflow.md': null,
      '.workspace/rules/git.md': existingGit
    })
    expect(result.problems).toEqual([])

    expect(written(result, '.workspace/rules/dev-workflow.md')).toBe(
      '---\nwhen: Before running\n---\n\n- Rule bun\n'
    )
    // A rule file already there keeps its `when` and body; the table's lines are added once.
    const git = written(result, '.workspace/rules/git.md')
    expect(git).toBe(`${existingGit}- Rule commits\n`)
    expect(
      applyWorkspaceFileEdit(git, {
        type: 'rule-file',
        rule: { when: 'x', content: '- Rule commits\n', addLines: true }
      })
    ).toMatchObject({ changed: false })

    const instructions = written(result, '.workspace/instructions.md')
    expect(instructions).toContain('## Always\n\n- Rule no-secrets\n- Rule no-push-main\n')
    expect(instructions).toContain(
      '- [rules/dev-workflow.md](rules/dev-workflow.md) — Before running'
    )
    expect(instructions).toContain('## Docs — open when the situation matches\n\n- Rule readme\n')
    expect(instructions).not.toContain('Rule volunteer')

    // A later save without the table (settings page) keeps the Always section and doc links as written.
    const read = readWorkspaceInstructions(instructions)
    if (!read.ok) {
      throw new Error(read.error)
    }
    const resaved = createEmptyWorkspaceSetupDraft('single-repo')
    resaved.rules.alwaysLines = read.alwaysLines
    resaved.docs.links = read.docLinks
    const again = written(
      plan(resaved, { '.workspace/instructions.md': instructions }),
      '.workspace/instructions.md'
    )
    expect(again).toContain('## Always\n\n- Rule no-secrets\n- Rule no-push-main\n')
    expect(again).toContain('- Rule readme')

    // Skip step writes none of it.
    const skipped = plan({ ...withVolunteer, rules: { ...withVolunteer.rules, skipped: true } }, {})
    expect(skipped.tasks.some((task) => task.id.startsWith('rule:'))).toBe(false)
    expect(written(skipped, '.workspace/instructions.md')).not.toContain('## Always')
  })

  it('leaves a multi-repo rule already in AGENTS.md there and puts a new always-on rule in Always', () => {
    const draft = mergeRulePlanIntoDraft(
      createEmptyWorkspaceSetupDraft('multi-repo'),
      rulePlan([
        item('core', 'agents-md', 'keep-in-agents-md', { sourceLine: 3 }),
        item('typed', 'chat', 'keep-in-agents-md'),
        item('style', 'agents-md', 'rule-file', { ruleFile: 'code.md', when: 'When coding' })
      ])
    )
    const instructions = written(
      plan(draft, { '.workspace/rules/code.md': null }),
      '.workspace/instructions.md'
    )
    expect(instructions).toContain('## Always\n\n- Rule typed\n')
    expect(instructions).not.toContain('Rule core')
    expect(instructions).toContain('- [rules/code.md](rules/code.md) — When coding')
  })
})
