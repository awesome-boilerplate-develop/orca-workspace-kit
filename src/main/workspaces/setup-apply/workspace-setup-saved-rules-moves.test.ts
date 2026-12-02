import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { getDiskBaselineSignature } from '../../../shared/file-write/disk-baseline-signature'
import type { WorkspaceSetupDraft } from '../../../shared/workflow/workspace-setup-draft'
import { runWorkspaceSetupHostOp } from './workspace-setup-host-ops'
import {
  removeTestWorkspaces,
  writeWorkspace,
  seed,
  rowId,
  rerun,
  read,
  REMOVE,
  GIT
} from './workspace-setup-saved-rules-fixture'

afterEach(removeTestWorkspaces)

describe('review 3: moves, inline constructs and Markdown blocks', () => {
  const move = (draft: WorkspaceSetupDraft, text: string, ruleFile: string) => ({
    kind: 'rule' as const,
    id: rowId(draft, text),
    patch: { action: 'move-to-rules' as const, ruleFile }
  })
  const SAME = ['---', 'when: When testing', '---', '', '- Never push to main', ''].join('\n')

  it('keeps the source line when the destination stops holding the rule before the removal, also with no write planned', async () => {
    const root = writeWorkspace({ 'git.md': GIT, 'testing.md': SAME })
    const gitBefore = read(root, '.workspace/rules/git.md')
    const run = await rerun(root, (draft) => [move(draft, 'Never push to main', 'testing.md')], {
      before: {
        'rule-remove:git.md': () =>
          writeFileSync(join(root, '.workspace/rules/testing.md'), `${SAME.split('- ')[0]}`)
      }
    })
    // The identical destination line needed no write; its removal was still checked, and refused.
    expect(run.plan.tasks.find((task) => task.id === 'rule:testing.md')).toBeUndefined()
    expect(run.failure).toBe('rule-remove:git.md: conflict destination')
    expect(read(root, '.workspace/rules/git.md')).toBe(gitBefore)
  })

  it('checks a file against its signature even when the edit would change nothing', async () => {
    const root = writeWorkspace({ 'git.md': GIT })
    const result = await runWorkspaceSetupHostOp(root, root, {
      op: 'edit-file',
      path: '.workspace/rules/git.md',
      edit: { type: 'splice-file', splices: [] },
      expect: { kind: 'signature', signature: getDiskBaselineSignature('something else') }
    })
    expect(result).toEqual({ status: 'conflict', reason: 'baseline' })
  })

  it('refuses a removal whose destination holds the rule only inside a code fence, comment or HTML block', async () => {
    const root = writeWorkspace({ 'git.md': GIT, 'testing.md': SAME })
    const gitBefore = read(root, '.workspace/rules/git.md')
    for (const hidden of [
      '```\n- Never push to main\n```\n',
      '<!--\n- Never push to main\n-->\n',
      '<pre>\n- Never push to main\n</pre>\n'
    ]) {
      writeFileSync(
        join(root, '.workspace/rules/testing.md'),
        `---\nwhen: When testing\n---\n\n${hidden}`
      )
      const result = await runWorkspaceSetupHostOp(root, root, {
        op: 'edit-file',
        path: '.workspace/rules/git.md',
        edit: {
          type: 'splice-file',
          splices: [
            {
              start: GIT.indexOf('- Never'),
              end: GIT.length,
              was: '- Never push to main\n',
              text: ''
            }
          ],
          requires: [
            { path: '.workspace/rules/testing.md', place: 'rule', text: 'Never push to main' }
          ]
        }
      })
      expect(result).toEqual({ status: 'conflict', reason: 'destination' })
      expect(read(root, '.workspace/rules/git.md')).toBe(gitBefore)
    }
  })

  it('shows a bullet with an inline comment read-only, so its note is never cut', async () => {
    const note = [
      '---',
      'when: When committing',
      '---',
      '',
      '- Keep it <!-- member note -->',
      '- Other',
      ''
    ].join('\n')
    const root = writeWorkspace({ 'git.md': note })
    expect(seed(root).draft.rules.savedReadOnlyRows).toContainEqual(
      expect.objectContaining({ text: 'Keep it <!-- member note -->', reason: 'inline-html' })
    )
    const run = await rerun(root, (draft) => [
      { kind: 'rule', id: rowId(draft, 'Other'), patch: REMOVE }
    ])
    expect(run.failure).toBeNull()
    expect(read(root, '.workspace/rules/git.md')).toBe(note.replace('- Other\n', ''))
  })

  it('creates a rule file whose rules hold <placeholders>, then removes one of them on a rerun', async () => {
    const root = writeWorkspace({})
    const content = [
      '- Use bun for install and scripts (bun install, bun run <script>); never npm, yarn or pnpm.',
      '- Never push directly to main; create a feature/<short-name> branch and open a PR to main.',
      ''
    ].join('\n')
    const created = await runWorkspaceSetupHostOp(root, root, {
      op: 'edit-file',
      path: '.workspace/rules/dev-workflow.md',
      edit: { type: 'rule-file', rule: { when: 'When writing code', content } },
      expect: { kind: 'absent' }
    })
    expect(created).toMatchObject({ status: 'written' })
    const file = read(root, '.workspace/rules/dev-workflow.md')
    expect(file).toBe(`---\nwhen: When writing code\n---\n\n${content}`)
    const run = await rerun(root, (draft) => [
      {
        kind: 'rule',
        id: rowId(
          draft,
          'Never push directly to main; create a feature/<short-name> branch and open a PR to main.'
        ),
        patch: REMOVE
      }
    ])
    expect(run.failure).toBeNull()
    expect(read(root, '.workspace/rules/dev-workflow.md')).toBe(
      file.replace(`${content.split('\n')[1]}\n`, '')
    )
  })

  it('keeps the source when the destination still has the bullet but is no longer a valid rule file', async () => {
    const root = writeWorkspace({ 'git.md': GIT, 'testing.md': SAME })
    const gitBefore = read(root, '.workspace/rules/git.md')
    const run = await rerun(root, (draft) => [move(draft, 'Never push to main', 'testing.md')], {
      before: {
        'rule-remove:git.md': () =>
          writeFileSync(
            join(root, '.workspace/rules/testing.md'),
            '---\nowner: me\n---\n\n- Never push to main\n'
          )
      }
    })
    expect(run.failure).toBe('rule-remove:git.md: conflict destination')
    expect(read(root, '.workspace/rules/git.md')).toBe(gitBefore)
  })

  it('keeps the source when the instructions config became invalid before the removal', async () => {
    const root = writeWorkspace({ 'git.md': GIT })
    const gitBefore = read(root, '.workspace/rules/git.md')
    const instructions = read(root, '.workspace/instructions.md')
    const result = await runWorkspaceSetupHostOp(root, root, {
      op: 'edit-file',
      path: '.workspace/rules/git.md',
      edit: {
        type: 'splice-file',
        splices: [
          {
            start: GIT.indexOf('- Never'),
            end: GIT.length,
            was: '- Never push to main\n',
            text: ''
          }
        ],
        requires: [
          { path: '.workspace/instructions.md', place: 'always', text: 'Keep diffs small' }
        ]
      }
    })
    expect(instructions).toContain('- Keep diffs small')
    expect(result).toMatchObject({ status: 'written' })
    writeFileSync(join(root, '.workspace/rules/git.md'), gitBefore)
    writeFileSync(
      join(root, '.workspace/instructions.md'),
      instructions.replace('kind: multi-repo', 'kind: nonsense')
    )
    const refused = await runWorkspaceSetupHostOp(root, root, {
      op: 'edit-file',
      path: '.workspace/rules/git.md',
      edit: {
        type: 'splice-file',
        splices: [
          {
            start: GIT.indexOf('- Never'),
            end: GIT.length,
            was: '- Never push to main\n',
            text: ''
          }
        ],
        requires: [
          { path: '.workspace/instructions.md', place: 'always', text: 'Keep diffs small' }
        ]
      }
    })
    expect(refused).toEqual({ status: 'conflict', reason: 'destination' })
    expect(read(root, '.workspace/rules/git.md')).toBe(gitBefore)
  })

  it('moves a rule whose edited text opens a comment into a new file that reads it back', async () => {
    const root = writeWorkspace({ 'git.md': GIT })
    const run = await rerun(root, (draft) => [
      {
        kind: 'rule',
        id: rowId(draft, 'Never push to main'),
        patch: {
          title: 'Keep it <!--',
          action: 'move-to-rules',
          ruleFile: 'fresh.md',
          when: 'When fresh'
        }
      }
    ])
    expect(run.failure).toBeNull()
    expect(read(root, '.workspace/rules/fresh.md')).toContain('- Keep it <!--\n')
    expect(read(root, '.workspace/rules/git.md')).not.toContain('Never push to main')
  })

  it('adds a moved rule as a live line to a file whose only copy of the text sits in a closed code fence', async () => {
    const fenced = '---\nwhen: When testing\n---\n\n```\n- Never push to main\n```\n'
    const root = writeWorkspace({ 'git.md': GIT, 'testing.md': fenced })
    const run = await rerun(root, (draft) => [move(draft, 'Never push to main', 'testing.md')])
    expect(run.failure).toBeNull()
    expect(read(root, '.workspace/rules/testing.md')).toBe(`${fenced}- Never push to main\n`)
    expect(read(root, '.workspace/rules/git.md')).not.toContain('- Never push to main')
  })

  it('treats a bullet inside a raw HTML block as an example, not a rule, and never removes it', async () => {
    const html = [
      '---',
      'when: When committing',
      '---',
      '',
      '<pre>',
      '- Keep it',
      '</pre>',
      '- Real rule',
      ''
    ].join('\n')
    const root = writeWorkspace({ 'git.md': html })
    expect(seed(root).draft.rules.decisions.map((row) => row.title)).toEqual([
      'Answer in Vietnamese',
      'Keep diffs small',
      'Real rule'
    ])
    const run = await rerun(root, (draft) => [
      { kind: 'rule', id: rowId(draft, 'Real rule'), patch: REMOVE }
    ])
    expect(run.failure).toBeNull()
    expect(read(root, '.workspace/rules/git.md')).toContain('<pre>\n- Keep it\n</pre>')
  })

  it('shows a bullet with an indented paragraph after a blank line read-only', async () => {
    const wrapped = [
      '---',
      'when: When committing',
      '---',
      '',
      '- Keep it',
      '',
      '  Member note',
      '- Other',
      ''
    ].join('\n')
    const root = writeWorkspace({ 'git.md': wrapped })
    expect(seed(root).draft.rules.decisions.some((row) => row.title === 'Keep it')).toBe(false)
    const run = await rerun(root, (draft) => [
      { kind: 'rule', id: rowId(draft, 'Other'), patch: REMOVE }
    ])
    expect(run.failure).toBeNull()
    expect(read(root, '.workspace/rules/git.md')).toBe(wrapped.replace('- Other\n', ''))
  })
})
