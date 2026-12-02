import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  symlinkSync,
  writeFileSync
} from 'node:fs'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { getDiskBaselineSignature } from '../../../shared/file-write/disk-baseline-signature'
import type { WorkspaceSetupDraft } from '../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupMemberEdit } from '../../../shared/workflow/workspace-setup-member-edits'
import { rulesDraftSchema } from '../../../shared/workflow/workspace-setup-rules-schema'
import type { WorkspaceFileEdit } from '../../../shared/workspace-kit/workspace-file-edit'
import { deleteManagedTextFile } from './workspace-setup-containment'
import { runWorkspaceSetupHostOp } from './workspace-setup-host-ops'
import {
  removeTestWorkspaces,
  trackTestWorkspace,
  writeWorkspace,
  seed,
  rowId,
  rerun,
  runRow,
  read,
  REMOVE,
  GIT,
  TESTING
} from './workspace-setup-saved-rules-fixture'

afterEach(removeTestWorkspaces)

describe('rerun against a real folder', () => {
  it('writes nothing when the pane is untouched, whatever the member added around the rules', async () => {
    const root = writeWorkspace(
      { 'git.md': GIT, 'testing.md': TESTING },
      [
        '- Answer in Vietnamese',
        '',
        '',
        'Member prose between the rules',
        '- Keep diffs small',
        '- Keep diffs small'
      ],
      (text) =>
        text
          .replace(
            '## Repositories',
            '## Notes\n\nMember heading and prose kept.\n\n## Repositories'
          )
          .replace('- Answer in Vietnamese\n', '- Answer in Vietnamese\r\n')
    )
    const before = read(root, '.workspace/instructions.md')
    const run = await rerun(root, () => [])
    expect(
      run.plan.tasks.filter((task) => task.changed && task.target.startsWith('.workspace/'))
    ).toEqual([])
    expect(read(root, '.workspace/instructions.md')).toBe(before)
    // Apply ends by checking the file holds the reviewed config, so the splice row must carry it.
    const instructions = run.plan.tasks.find((task) => task.id === 'instructions')
    expect(instructions?.op).toMatchObject({
      edit: { type: 'splice-file', intendedConfig: { kind: 'multi-repo' } }
    })
  })

  it('changes only the edited Every task line and keeps the member headings, prose, spacing and line endings', async () => {
    const root = writeWorkspace(
      { 'git.md': GIT },
      ['- Answer in Vietnamese', '', 'Member prose between the rules', '- Keep diffs small'],
      (text) =>
        text
          .replace(
            '## Repositories',
            '## Notes\n\nMember heading and prose kept.\n\n## Repositories'
          )
          .replace('- Answer in Vietnamese\n', '- Answer in Vietnamese\r\n')
    )
    const before = read(root, '.workspace/instructions.md')
    const run = await rerun(root, (draft) => [
      { kind: 'rule', id: rowId(draft, 'Keep diffs small'), patch: { title: 'Keep diffs tiny' } }
    ])
    expect(run.failure).toBeNull()
    expect(read(root, '.workspace/instructions.md')).toBe(
      before.replace('- Keep diffs small', '- Keep diffs tiny')
    )
  })

  it('keeps a rule file whose frontmatter carries a comment when its last line is removed', async () => {
    const commented = [
      '---',
      'when: When committing # the team agreed on this',
      '---',
      '',
      '- Only rule',
      ''
    ].join('\n')
    const root = writeWorkspace({ 'git.md': commented })
    const run = await rerun(root, (draft) => [
      { kind: 'rule', id: rowId(draft, 'Only rule'), patch: REMOVE }
    ])
    expect(run.failure).toBeNull()
    expect(read(root, '.workspace/rules/git.md')).toBe(
      ['---', 'when: When committing # the team agreed on this', '---', '', ''].join('\n')
    )
    expect(read(root, '.workspace/instructions.md')).toContain('(rules/git.md)')
  })

  it('does not remove a moved rule from its file while the new place is not written', async () => {
    const root = writeWorkspace({ 'git.md': GIT, 'testing.md': TESTING })
    const edits = (draft: WorkspaceSetupDraft): WorkspaceSetupMemberEdit[] => [
      {
        kind: 'rule',
        id: rowId(draft, 'Never push to main'),
        patch: { action: 'move-to-rules', ruleFile: 'testing.md' }
      }
    ]
    const gitBefore = read(root, '.workspace/rules/git.md')
    // An outside save lands in the destination between the plan and its row: the add conflicts and stops the run.
    const stopped = await rerun(root, edits, {
      before: {
        'rule:testing.md': () =>
          writeFileSync(join(root, '.workspace/rules/testing.md'), `${TESTING}- Added elsewhere\n`)
      }
    })
    expect(stopped.failure).toContain('rule:testing.md')
    expect(read(root, '.workspace/rules/git.md')).toBe(gitBefore)
    // Skipping the failed row leaves the removal skipped too: the line is never gone from both places.
    const root2 = writeWorkspace({ 'git.md': GIT, 'testing.md': TESTING })
    const skipped = await rerun(root2, edits, {
      skip: ['rule:testing.md'],
      before: {
        'rule:testing.md': () =>
          writeFileSync(join(root2, '.workspace/rules/testing.md'), `${TESTING}- Added elsewhere\n`)
      }
    })
    expect(skipped.status.get('rule-remove:git.md')).toBe('skipped')
    expect(read(root2, '.workspace/rules/git.md')).toBe(gitBefore)
    // Nothing in the way: the line moves.
    const root3 = writeWorkspace({ 'git.md': GIT, 'testing.md': TESTING })
    expect((await rerun(root3, edits)).failure).toBeNull()
    expect(read(root3, '.workspace/rules/git.md')).not.toContain('Never push to main')
    expect(read(root3, '.workspace/rules/testing.md')).toContain('- Never push to main')
  })

  it('moves the only rule of a file to Every task without losing it, then deletes the file and its link', async () => {
    const root = writeWorkspace({ 'git.md': GIT, 'testing.md': TESTING })
    const run = await rerun(root, (draft) => [
      {
        kind: 'rule',
        id: rowId(draft, 'Run the unit tests'),
        patch: { action: 'always', ruleFile: null }
      }
    ])
    expect(run.failure).toBeNull()
    expect(existsSync(join(root, '.workspace/rules/testing.md'))).toBe(false)
    const instructions = read(root, '.workspace/instructions.md')
    expect(instructions).toContain('- Run the unit tests')
    expect(instructions).not.toContain('testing.md')
    expect(run.plan.tasks.find((task) => task.id === 'rule-remove:testing.md')?.kind).toBe('delete')
  })

  it('leaves the link in place when the file it points at could not be deleted', async () => {
    const root = writeWorkspace({ 'git.md': GIT, 'testing.md': TESTING })
    const run = await rerun(
      root,
      (draft) => [{ kind: 'rule', id: rowId(draft, 'Run the unit tests'), patch: REMOVE }],
      {
        skip: ['rule-remove:testing.md'],
        before: {
          'rule-remove:testing.md': () =>
            writeFileSync(join(root, '.workspace/rules/testing.md'), `${TESTING}# member added\n`)
        }
      }
    )
    expect(run.status.get('rule-remove:testing.md')).toBe('skipped')
    expect(run.status.get('instructions-cleanup')).toBe('skipped')
    expect(read(root, '.workspace/instructions.md')).toContain('(rules/testing.md)')
  })

  it('treats a retry after the write landed as done, also with identical duplicate lines', async () => {
    const dup = [
      '---',
      'when: When testing',
      '---',
      '',
      '- Same line',
      '- Same line',
      '- Other',
      ''
    ].join('\n')
    const root = writeWorkspace({ 'testing.md': dup })
    const edits = (draft: WorkspaceSetupDraft): WorkspaceSetupMemberEdit[] => [
      { kind: 'rule', id: draft.rules.decisions[2].id, patch: REMOVE }
    ]
    const first = await rerun(root, edits)
    expect(first.failure).toBeNull()
    const landed = read(root, '.workspace/rules/testing.md')
    expect(landed).toBe(
      ['---', 'when: When testing', '---', '', '- Same line', '- Other', ''].join('\n')
    )
    for (const task of first.plan.tasks.filter(
      (row) => row.changed && row.target.startsWith('.workspace/rules/')
    )) {
      expect(await runRow(root, task, first.draft)).toBe('ok')
    }
    expect(read(root, '.workspace/rules/testing.md')).toBe(landed)
  })
})

describe('deleting a rule file', () => {
  const cutOnly = (text: string): WorkspaceFileEdit => ({
    type: 'splice-file',
    splices: [{ start: text.indexOf('- Only'), end: text.length, was: '- Only\n', text: '' }],
    deleteWhenOwnedEmpty: true
  })

  it('needs the state the edits started from, and refuses another', async () => {
    const text = ['---', 'when: When committing', '---', '', '- Only', ''].join('\n')
    const root = writeWorkspace({ 'git.md': text })
    const path = '.workspace/rules/git.md'
    const run = (expectation?: { kind: 'signature'; signature: string }) =>
      runWorkspaceSetupHostOp(root, root, {
        op: 'edit-file',
        path,
        edit: cutOnly(text),
        expect: expectation
      })
    await expect(run()).rejects.toThrow('known state')
    expect(existsSync(join(root, path))).toBe(true)
    await expect(run({ kind: 'signature', signature: 'not-the-file' })).resolves.toEqual({
      status: 'conflict',
      reason: 'baseline'
    })
    expect(existsSync(join(root, path))).toBe(true)
    await expect(
      run({ kind: 'signature', signature: getDiskBaselineSignature(read(root, path)) })
    ).resolves.toEqual({ status: 'written' })
    expect(existsSync(join(root, path))).toBe(false)
  })

  it('leaves a file that changed after it was read, and nothing beside it', async () => {
    const root = writeWorkspace({ 'git.md': GIT })
    const absolute = join(root, '.workspace/rules/git.md')
    const result = await deleteManagedTextFile(absolute, 'git.md', `${GIT}stale\n`)
    expect(result).toEqual({ status: 'conflict', reason: 'changed' })
    expect(readFileSync(absolute, 'utf8')).toBe(GIT)
    expect(readdirSync(join(root, '.workspace/rules'))).toEqual(['git.md'])
    await expect(deleteManagedTextFile(absolute, 'git.md', GIT)).resolves.toEqual({
      status: 'written'
    })
    expect(readdirSync(join(root, '.workspace/rules'))).toEqual([])
  })

  it('refuses a link instead of following it', async () => {
    const root = writeWorkspace({})
    const outside = realpathSync(mkdtempSync(join(tmpdir(), 'orca-outside-')))
    trackTestWorkspace(outside)
    writeFileSync(join(outside, 'secret.md'), 'x')
    const absolute = join(root, '.workspace/rules/link.md')
    try {
      symlinkSync(join(outside, 'secret.md'), absolute, 'file')
    } catch {
      return
    }
    await expect(deleteManagedTextFile(absolute, 'link.md', 'x')).rejects.toThrow(
      'not a regular file'
    )
    expect(readFileSync(join(outside, 'secret.md'), 'utf8')).toBe('x')
  })
})

const unsafe = (path: string): string =>
  `${path} has content Aurox can't edit safely - edit it by hand or undo the change`

describe('the saved-rules writer fails closed', () => {
  it('shows saved rules read-only, never cut, when there are more than the pane holds', async () => {
    // Review 2: 502 rendered lines and thousands of prose lines used to rewrite the file; 501 bullets lost the last one.
    const bullets = Array.from({ length: 501 }, (_, index) => `- Rule number ${index}`)
    const prose = Array.from({ length: 8100 }, (_, index) => `Member prose line ${index}`)
    const root = writeWorkspace({ 'git.md': GIT }, [...bullets, ...prose])
    const before = read(root, '.workspace/instructions.md')
    const { draft } = seed(root)
    expect(draft.rules.savedReadOnly).toBe(true)
    expect(draft.rules.decisions.filter((row) => row.saved?.place === 'always')).toEqual([])
    // The stored draft keeps the flag through the session schema, with no line cut.
    expect(rulesDraftSchema().parse(draft.rules).savedReadOnly).toBe(true)
    const run = await rerun(root, () => [])
    expect(run.plan.problems).toEqual([])
    expect(
      run.plan.tasks.filter((task) => task.changed && task.target.startsWith('.workspace/'))
    ).toEqual([])
    expect(read(root, '.workspace/instructions.md')).toBe(before)
    expect(before.split('\n').filter((line) => line.startsWith('- Rule number'))).toHaveLength(501)
    // Review 3: the notice lists what the files hold (from the read, not the draft), none of it a row.
    expect(draft.rules.savedReadOnlyRows).toHaveLength(500)
    expect(draft.rules.savedReadOnlyRows?.[0]).toEqual({
      place: 'always',
      text: 'Rule number 0',
      reason: 'over-limit'
    })
    expect(rulesDraftSchema().parse(draft.rules).savedReadOnlyRows).toHaveLength(500)
  })

  it('removes the real bullet, not the identical line in a code fence above it', async () => {
    const text = [
      '---',
      'when: When committing',
      '---',
      '',
      '```md',
      '- same',
      '```',
      '',
      '- same',
      '- other',
      ''
    ].join('\n')
    const root = writeWorkspace({ 'git.md': text })
    const run = await rerun(root, (draft) => [
      {
        kind: 'rule',
        id: draft.rules.decisions.find((row) => row.title === 'same')?.id ?? '',
        patch: REMOVE
      }
    ])
    expect(run.failure).toBeNull()
    expect(read(root, '.workspace/rules/git.md')).toBe(
      ['---', 'when: When committing', '---', '', '```md', '- same', '```', '', '- other', ''].join(
        '\n'
      )
    )
  })

  it('removes the real Every task bullet, not the identical line in a code fence or comment around it', async () => {
    const always = [
      '```md',
      '- same',
      '```',
      '<!--',
      '- same',
      '-->',
      '- same',
      '- Keep diffs small'
    ]
    const root = writeWorkspace({ 'git.md': GIT }, always)
    const before = read(root, '.workspace/instructions.md')
    const run = await rerun(root, (draft) => [
      {
        kind: 'rule',
        id: draft.rules.decisions.find((row) => row.title === 'same')?.id ?? '',
        patch: REMOVE
      }
    ])
    expect(run.failure).toBeNull()
    expect(read(root, '.workspace/instructions.md')).toBe(before.replace('-->\n- same\n', '-->\n'))
  })

  it('refuses an edit that leaves no text, writing nothing', async () => {
    const root = writeWorkspace({ 'git.md': GIT, 'testing.md': TESTING })
    const before = read(root, '.workspace/rules/git.md')
    const run = await rerun(root, (draft) => [
      { kind: 'rule', id: rowId(draft, 'Never push to main'), patch: { title: '   ' } }
    ])
    expect(run.plan.problems.length).toBeGreaterThan(0)
    expect(read(root, '.workspace/rules/git.md')).toBe(before)
  })

  it('shows a bullet with a nested note read-only and writes nothing for it', async () => {
    const nested = [
      '---',
      'when: When committing',
      '---',
      '',
      '- Parent',
      '  - Child note',
      '- Other',
      ''
    ].join('\n')
    const root = writeWorkspace({ 'git.md': nested })
    const { draft } = seed(root)
    expect(draft.rules.decisions.some((row) => row.title === 'Parent')).toBe(false)
    expect(draft.rules.savedReadOnlyRows).toContainEqual(
      expect.objectContaining({ text: 'Parent', reason: 'compound' })
    )
    const run = await rerun(root, (rows) => [
      { kind: 'rule', id: rowId(rows, 'Other'), patch: REMOVE }
    ])
    expect(run.failure).toBeNull()
    expect(read(root, '.workspace/rules/git.md')).toBe(nested.replace('- Other\n', ''))
  })

  it('refuses a file whose rows moved since they were read', async () => {
    const root2 = writeWorkspace({ 'git.md': GIT })
    const stale = await rerun(
      root2,
      (draft) => [{ kind: 'rule', id: rowId(draft, 'Never push to main'), patch: REMOVE }],
      {
        mutateBeforePlan: () =>
          writeFileSync(join(root2, '.workspace/rules/git.md'), `# New heading\n\n${GIT}`)
      }
    )
    expect(stale.plan.problems.map((problem) => problem.message)).toContain(
      unsafe('.workspace/rules/git.md')
    )
    expect(read(root2, '.workspace/rules/git.md')).toBe(`# New heading\n\n${GIT}`)
  })

  it('keeps a file and its link when what is left is not exactly what Aurox wrote', async () => {
    for (const [name, text] of [
      ['frontmatter key', '---\nwhen: When testing\nowner: me\n---\n\n- Only\n'],
      ['frontmatter comment', '---\n# mine\nwhen: When testing\n---\n\n- Only\n'],
      ['html comment', '---\nwhen: When testing\n---\n\n<!-- mine -->\n- Only\n'],
      ['prose', '---\nwhen: When testing\n---\n\nSome notes.\n- Only\n']
    ]) {
      const root = writeWorkspace({ 'testing.md': text })
      const run = await rerun(root, (draft) => [
        { kind: 'rule', id: rowId(draft, 'Only'), patch: REMOVE }
      ])
      expect(run.failure, name).toBeNull()
      expect(read(root, '.workspace/rules/testing.md'), name).toBe(text.replace('- Only\n', ''))
      expect(read(root, '.workspace/instructions.md'), name).toContain('(rules/testing.md)')
    }
  })

  it('adds a moved rule to a file that had the same text removed in the same Apply, and never duplicates a surviving one', async () => {
    const other = [
      '---',
      'when: When testing',
      '---',
      '',
      '- Never push to main',
      '- Run the unit tests',
      ''
    ].join('\n')
    const root = writeWorkspace({ 'git.md': GIT, 'testing.md': other })
    const run = await rerun(root, (draft) => [
      {
        kind: 'rule',
        id:
          draft.rules.decisions.find(
            (row) => row.ruleFile === 'git.md' && row.title === 'Never push to main'
          )?.id ?? '',
        patch: { action: 'move-to-rules', ruleFile: 'testing.md' }
      },
      {
        kind: 'rule',
        id:
          draft.rules.decisions.find(
            (row) => row.ruleFile === 'testing.md' && row.title === 'Never push to main'
          )?.id ?? '',
        patch: REMOVE
      }
    ])
    expect(run.failure).toBeNull()
    // The moved line replaces the removed one: it is in the destination once, and gone from the source.
    expect(read(root, '.workspace/rules/testing.md')).toBe(
      [
        '---',
        'when: When testing',
        '---',
        '',
        '- Run the unit tests',
        '- Never push to main',
        ''
      ].join('\n')
    )
    expect(read(root, '.workspace/rules/git.md')).not.toContain('Never push to main')
    // A surviving identical line in the destination is not repeated, and the source line still goes.
    const root2 = writeWorkspace({ 'git.md': GIT, 'testing.md': other })
    const kept = await rerun(root2, (draft) => [
      {
        kind: 'rule',
        id:
          draft.rules.decisions.find(
            (row) => row.ruleFile === 'git.md' && row.title === 'Never push to main'
          )?.id ?? '',
        patch: { action: 'move-to-rules', ruleFile: 'testing.md' }
      }
    ])
    expect(kept.failure).toBeNull()
    expect(read(root2, '.workspace/rules/testing.md')).toBe(other)
    expect(read(root2, '.workspace/rules/git.md')).not.toContain('Never push to main')
  })

  it('refuses to replace a generated section the member changed, and leaves an untouched one alone', async () => {
    const edited = (text: string) =>
      text.replace('— When committing', '— When committing (my note)')
    const root = writeWorkspace({ 'git.md': GIT }, ['- Answer in Vietnamese'], edited)
    const before = read(root, '.workspace/instructions.md')
    const untouched = await rerun(root, () => [])
    expect(untouched.plan.problems).toEqual([])
    expect(read(root, '.workspace/instructions.md')).toBe(before)
    // A move inside the existing files changes no link, so the member's note is not in the way.
    const inFile = await rerun(root, (draft) => [
      {
        kind: 'rule',
        id: rowId(draft, 'Answer in Vietnamese'),
        patch: { title: 'Answer in English' }
      }
    ])
    expect(inFile.failure).toBeNull()
    expect(read(root, '.workspace/instructions.md')).toBe(
      before.replace('Answer in Vietnamese', 'Answer in English')
    )
    // A new rule file needs a new link in that section, which no longer reads as Aurox wrote it.
    const root2 = writeWorkspace({ 'git.md': GIT }, ['- Answer in Vietnamese'], edited)
    const changed = await rerun(root2, (draft) => [
      {
        kind: 'rule',
        id: rowId(draft, 'Answer in Vietnamese'),
        patch: { action: 'move-to-rules', ruleFile: 'review.md', when: 'When reviewing' }
      }
    ])
    expect(changed.plan.problems.map((problem) => problem.message)).toEqual([
      unsafe('.workspace/instructions.md')
    ])
    expect(read(root2, '.workspace/instructions.md')).toBe(before)
    expect(existsSync(join(root2, '.workspace/rules/review.md'))).toBe(false)
  })
})
