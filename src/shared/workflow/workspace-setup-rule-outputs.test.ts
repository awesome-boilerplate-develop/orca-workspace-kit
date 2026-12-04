import { describe, expect, it } from 'vitest'
import type { RulePlan } from '../workspace-kit/rule-plan-schema'
import { parseSetupChatPlanFile } from '../workspace-kit/setup-chat-plan-file'
import { applyWorkspaceFileEdit } from '../workspace-kit/workspace-file-edit'
import { readWorkspaceInstructions } from '../workspace-kit/workspace-instructions'
import {
  mergeRulePlanIntoDraft,
  ownTurnEnded,
  ruleSuggestionsAsked
} from './workspace-setup-chat-rule-plan'
import {
  createEmptyWorkspaceSetupDraft,
  MAX_RULE_WHEN_CHARS,
  type WorkspaceSetupDraft
} from './workspace-setup-draft'
import { applyMemberDraftEdit } from './workspace-setup-member-edits'
import { createWorkspaceSetupSession } from './workspace-setup-session'
import { normalizeWorkspaceSetupSessions } from './workspace-setup-session-schema'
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
  files: Record<string, string | null>,
  host: { appendRuleLines?: boolean } = { appendRuleLines: true }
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
    claude: { files: [], version: null },
    ...host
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
  it('writes every rule of a reviewed single-repo plan: rule files, Every task and doc links, kept on re-save', () => {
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
      { acceptSuggestions: true }
    )
    // A suggestion nobody asked for is held, never written, also when the same plan merges again (a restart);
    // a member's × keeps a row out under a new id and wording.
    const nextPlan = rulePlan([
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
    const held = mergeRulePlanIntoDraft(mergeRulePlanIntoDraft(draft, nextPlan), nextPlan)
    expect(written(plan(held, {}), '.workspace/instructions.md')).not.toContain('Rule volunteer')
    const removed = applyMemberDraftEdit(held, {
      kind: 'rule',
      id: 'volunteer',
      patch: { removed: true, included: false }
    })
    const reworded = rulePlan([
      ...nextPlan.items.filter((entry) => entry.id !== 'volunteer'),
      { ...item('volunteer-2', 'suggested', 'always'), text: 'Rule volunteer again' }
    ])
    const withVolunteer = mergeRulePlanIntoDraft(removed, reworded, { acceptSuggestions: true })
    expect(
      withVolunteer.rules.decisions.filter((row) => !row.removed).map((row) => row.id)
    ).not.toContain('volunteer-2')
    const result = plan(withVolunteer, {
      '.workspace/rules/dev-workflow.md': null,
      '.workspace/rules/git.md': existingGit
    })
    expect(result.problems).toEqual([])

    expect(written(result, '.workspace/rules/dev-workflow.md')).toBe(
      '---\nwhen: Before running\n---\n\n- Rule bun\n'
    )
    // A rule file already there keeps its `when` and body; the table's lines are added once, through the host op
    // older hosts refuse (they would replace the whole file), and such a host is a problem before Apply.
    expect(result.tasks.find((task) => task.id === 'rule:git.md')?.op).toMatchObject({
      append: true
    })
    expect(
      plan(withVolunteer, { '.workspace/rules/git.md': existingGit }, {}).problems.map(
        (problem) => problem.field
      )
    ).toEqual(['host'])
    const git = written(result, '.workspace/rules/git.md')
    expect(git).toBe(`${existingGit}- Rule commits\n`)
    expect(
      applyWorkspaceFileEdit(git, {
        type: 'rule-file',
        rule: { when: 'x', content: '- Rule commits\n', addLines: true }
      })
    ).toMatchObject({ changed: false })

    const instructions = written(result, '.workspace/instructions.md')
    expect(instructions).toContain('## Every task\n\n- Rule no-secrets\n- Rule no-push-main\n')
    expect(instructions).toContain(
      '- [rules/dev-workflow.md](rules/dev-workflow.md) — Before running'
    )
    expect(instructions).toContain('## Docs — open when the situation matches\n\n- Rule readme\n')
    expect(instructions).not.toContain('Rule volunteer')
    expect(instructions).not.toContain('Rule volunteer')

    // A later save without the table (settings page) keeps the Every task section and doc links as written.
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
    expect(again).toContain('## Every task\n\n- Rule no-secrets\n- Rule no-push-main\n')
    expect(again).toContain('- Rule readme')

    // Skip step writes none of it.
    const skipped = plan({ ...withVolunteer, rules: { ...withVolunteer.rules, skipped: true } }, {})
    expect(skipped.tasks.some((task) => task.id.startsWith('rule:'))).toBe(false)
    expect(written(skipped, '.workspace/instructions.md')).not.toContain('## Every task')
  })

  it('adds lines after a closing fence at the end of the file, and keeps the when line the member set', () => {
    const eof = '---\nwhen: Before committing\n---'
    expect(
      applyWorkspaceFileEdit(eof, {
        type: 'rule-file',
        rule: { when: 'ignored', content: '- Rule a\n', addLines: true }
      })
    ).toMatchObject({ ok: true, text: '---\nwhen: Before committing\n---\n- Rule a\n' })

    const first = mergeRulePlanIntoDraft(
      createEmptyWorkspaceSetupDraft('single-repo'),
      rulePlan([item('a', 'chat', 'rule-file', { ruleFile: 'git.md', when: 'Agent when' })])
    )
    const edited = applyMemberDraftEdit(first, {
      kind: 'rule-file-group',
      file: 'GIT.md',
      patch: { when: 'Member when' }
    })
    // A later agent row for the same file, listed first and with its own `when`, never overrides the member's.
    const later = mergeRulePlanIntoDraft(
      edited,
      rulePlan([
        item('b', 'chat', 'rule-file', { ruleFile: 'git.md', when: 'Another agent when' }),
        item('a', 'chat', 'rule-file', { ruleFile: 'git.md', when: 'Another agent when' })
      ])
    )
    expect(later.rules.decisions.map((row) => row.when)).toEqual(['Member when', 'Member when'])
    const result = plan(later, { '.workspace/rules/git.md': eof })
    expect(written(result, '.workspace/rules/git.md')).toBe(`${eof}\n- Rule b\n- Rule a\n`)
    expect(written(result, '.workspace/instructions.md')).toContain(
      '- [rules/git.md](rules/git.md) — Member when'
    )

    // An oversized field from an older build is cut to its limit; the saved session is kept.
    const long = { ...later, rules: { ...later.rules, fileWhen: { 'git.md': 'x'.repeat(5000) } } }
    const saved = { acme: createWorkspaceSetupSession('/work/acme', long, 'guided', 1) }
    const restored = normalizeWorkspaceSetupSessions(JSON.parse(JSON.stringify(saved))).acme
    expect(restored?.draft.rules.fileWhen?.['git.md']).toHaveLength(MAX_RULE_WHEN_CHARS)
  })

  it('leaves a multi-repo rule already in AGENTS.md there and puts a new always-on rule in Every task', () => {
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
    expect(instructions).toContain('## Every task\n\n- Rule typed\n')
    expect(instructions).not.toContain('Rule core')
    expect(instructions).toContain('- [rules/code.md](rules/code.md) — When coding')
  })
})

describe('who started the turn decides whether its suggestions are written', () => {
  const suggestions = rulePlan([item('idea', 'suggested', 'always')])
  const merged = (chat: Parameters<typeof ruleSuggestionsAsked>[0]) =>
    mergeRulePlanIntoDraft(createEmptyWorkspaceSetupDraft('single-repo'), suggestions, {
      acceptSuggestions: ruleSuggestionsAsked(chat)
    }).rules.decisions.map((row) => row.included !== false)

  it("writes them for the member's turn and holds those of Aurox's own prompt", () => {
    expect(merged({})).toEqual([true])
    expect(merged({ ownTurn: null })).toEqual([true])
    expect(merged({ ownTurn: { after: 100 } })).toEqual([false])
  })

  it("treats the turn before Aurox's own prompt as still pending, and a launch's first turn as its end", () => {
    expect(ownTurnEnded({ after: 100 }, 100)).toBe(false)
    expect(ownTurnEnded({ after: 100 }, 200)).toBe(true)
    expect(ownTurnEnded({ after: null }, null)).toBe(false)
    expect(ownTurnEnded({ after: null }, 5)).toBe(true)
  })
})
