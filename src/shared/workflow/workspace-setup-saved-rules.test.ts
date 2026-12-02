import { describe, expect, it } from 'vitest'
import { getDiskBaselineSignature } from '../file-write/disk-baseline-signature'
import { applyWorkspaceFileEdit } from '../workspace-kit/workspace-file-edit'
import { renderWorkspaceInstructionsBody } from '../workspace-kit/workspace-instructions-body'
import { writeWorkspaceInstructions } from '../workspace-kit/workspace-instructions'
import { foldWorkspacePath } from '../workspace-kit/workspace-repo-folder'
import { readWorkspaceRuleFile } from '../workspace-kit/workspace-rule-file'
import { activeRuleFiles } from './workspace-setup-draft-checks'
import type { WorkspaceSetupDraft } from './workspace-setup-draft'
import type { WorkspaceSetupHostFacts } from './workspace-setup-host-ops'
import { applyMemberDraftEdit, type WorkspaceSetupMemberEdit } from './workspace-setup-member-edits'
import { buildWorkspaceSetupPlan, type WorkspaceSetupPlan } from './workspace-setup-plan'
import { savedWorkspaceDraft } from './workspace-setup-saved-rules'

const CONFIG = {
  schemaVersion: 1 as const,
  kind: 'multi-repo' as const,
  docs: { team: null },
  workSource: null,
  defaultAgent: 'inherit',
  roles: ['implementation'],
  repos: [{ path: 'api', roles: ['implementation'] }]
}

const GIT_RULE = [
  '---',
  'when: When committing, branching or opening a PR',
  'owner: platform-team',
  '---',
  '',
  '# Git rules',
  '',
  'Read this before every commit.',
  '',
  '- Commit as author luanlt15',
  '* Never push to main',
  '- Write commit messages in English',
  '  - sub-note under the English rule',
  '',
  '```md',
  '- not a rule, inside a code fence',
  '```',
  '',
  '1. A numbered step the member wrote',
  ''
].join('\n')

const TEST_RULE = [
  '---',
  'when: When writing or running tests',
  '---',
  '',
  '- Run the unit tests before pushing',
  '- Run the unit tests before pushing',
  ''
].join('\r\n')

const LAST_RULE = ['---', 'when: When deploying', '---', '', '- Deploy from main only', ''].join(
  '\n'
)

const FILES_ON_DISK: Record<string, string> = {
  'git.md': GIT_RULE,
  'testing.md': TEST_RULE,
  'deploy.md': LAST_RULE
}

const ALWAYS = [
  'A prose line the member wrote here',
  '- Answer in Vietnamese',
  '- Keep diffs small'
]
const DOCS = [
  '- [README](../README.md) — start here',
  '- [wiki](https://wiki.example.com/a) — Team wiki'
]

function instructionsText(
  files: Record<string, string>,
  always = ALWAYS,
  config: typeof CONFIG = CONFIG
): string {
  const rules = Object.entries(files)
    .flatMap(([file, text]) => {
      const rule = readWorkspaceRuleFile(text)
      return rule.ok ? [{ file, when: rule.when }] : []
    })
    .sort((a, b) => a.file.localeCompare(b.file))
  const written = writeWorkspaceInstructions(null, {
    config,
    generatedLines: renderWorkspaceInstructionsBody({
      workspaceName: 'acme',
      config,
      rules,
      docLinks: DOCS.map((line) => ({ line, target: null })),
      alwaysLines: always
    })
  })
  if (!written.ok) {
    throw new Error(written.error)
  }
  return written.text
}

type Disk = Map<string, string>

function diskOf(
  files: Record<string, string>,
  always = ALWAYS,
  config: typeof CONFIG = CONFIG
): Disk {
  return new Map([
    ['.workspace/instructions.md', instructionsText(files, always, config)],
    ...Object.entries(files).map(([file, text]) => [`.workspace/rules/${file}`, text] as const)
  ])
}

function seed(disk: Disk) {
  const ruleFiles = [...disk]
    .filter(([path]) => path.startsWith('.workspace/rules/'))
    .map(([path, text]) => ({ file: path.slice('.workspace/rules/'.length), text }))
  const saved = savedWorkspaceDraft(disk.get('.workspace/instructions.md') ?? '', ruleFiles)
  if (!saved) {
    throw new Error('seed did not read')
  }
  return saved
}

function planFor(
  disk: Disk,
  draft: WorkspaceSetupDraft,
  ruleSignatures: Record<string, string>,
  saved: { draft: WorkspaceSetupDraft; registered: string[] } | null = null
) {
  const facts: WorkspaceSetupHostFacts = {
    rootPath: '/work/acme',
    git: { state: 'root', parentRoot: null, branch: 'main', remoteUrl: null, message: null },
    exclude: { state: 'own', path: '/work/acme/.git/info/exclude', text: null },
    files: Object.fromEntries(
      [...new Set(['.gitignore', 'AGENTS.md', ...disk.keys()])].map((path) => [
        path,
        { text: disk.get(path) ?? null, problem: null }
      ])
    ),
    paths: { '.personal-docs': 'directory', '.workspace/setup': 'missing' },
    folders: { '.workspace/rules': 'directory', '.personal-docs/stories': 'directory' },
    clones: {},
    claude: { files: [], version: null },
    appendRuleLines: true,
    ruleLineEdits: true
  }
  const rules = [...disk]
    .filter(([path]) => path.startsWith('.workspace/rules/'))
    .flatMap(([path, text]) => {
      const rule = readWorkspaceRuleFile(text)
      return rule.ok ? [{ file: path.slice('.workspace/rules/'.length), when: rule.when }] : []
    })
  return buildWorkspaceSetupPlan({
    draft,
    workspaceName: 'acme',
    host: { supported: true },
    facts,
    kindConfirmed: true,
    rootRegisteredAsGit: true,
    registeredRepoPaths: new Set(saved?.registered ?? ['api']),
    savedDraft: saved?.draft ?? null,
    existingRules: rules,
    instructionsBaseline: getDiskBaselineSignature(disk.get('.workspace/instructions.md') ?? ''),
    ruleFileBaselines: ruleSignatures
  })
}

/** Runs the plan's file rows the way the host does (same pure edits, same signature fence) and returns the disk. */
function applyPlan(plan: WorkspaceSetupPlan, before: Disk, draft: WorkspaceSetupDraft): Disk {
  const disk = new Map(before)
  for (const task of plan.tasks) {
    if (!task.changed) {
      continue
    }
    const op = task.op
    if (op.type === 'edit-file' && task.target.startsWith('.workspace/')) {
      const text = disk.get(op.path) ?? null
      if (op.expect?.kind === 'signature') {
        if (text === null || getDiskBaselineSignature(text) !== op.expect.signature) {
          throw new Error(`conflict on ${op.path}`)
        }
      }
      const result = applyWorkspaceFileEdit(text, op.edit)
      if (!result.ok) {
        throw new Error(result.error)
      }
      if (result.deleted) {
        disk.delete(op.path)
      } else {
        disk.set(op.path, result.text)
      }
    } else if (op.type === 'rule-file') {
      const rule = activeRuleFiles(draft).find((candidate) => candidate.file === op.file)
      const path = `.workspace/rules/${op.file}`
      const result = applyWorkspaceFileEdit(disk.get(path) ?? null, {
        type: 'rule-file',
        rule: { when: rule?.when ?? '', content: rule?.content ?? '', addLines: op.append }
      })
      if (result.ok) {
        disk.set(path, result.text)
      }
    }
  }
  return disk
}

function edited(draft: WorkspaceSetupDraft, ...edits: WorkspaceSetupMemberEdit[]) {
  return edits.reduce(applyMemberDraftEdit, draft)
}

const rowId = (draft: WorkspaceSetupDraft, text: string): string => {
  const row = draft.rules.decisions.find((candidate) => candidate.title === text)
  if (!row) {
    throw new Error(`no row ${text}`)
  }
  return row.id
}

function round(edits: (draft: WorkspaceSetupDraft) => WorkspaceSetupMemberEdit[]) {
  const before = diskOf(FILES_ON_DISK)
  const { draft, ruleSignatures } = seed(before)
  const after = edited(draft, ...edits(draft))
  const plan = planFor(before, after, ruleSignatures)
  return { before, plan, after: applyPlan(plan, before, after), draft: after }
}

const REMOVE = { removed: true, included: false }

describe('saved rules on a rerun', () => {
  it('shows every saved bullet as a row and leaves everything else out', () => {
    const { draft } = seed(diskOf(FILES_ON_DISK))
    expect(draft.rules.decisions.map((row) => [row.action, row.ruleFile, row.title])).toEqual([
      ['always', null, 'Answer in Vietnamese'],
      ['always', null, 'Keep diffs small'],
      ['move-to-rules', 'deploy.md', 'Deploy from main only'],
      ['move-to-rules', 'git.md', 'Commit as author luanlt15'],
      ['move-to-rules', 'git.md', 'Never push to main'],
      ['move-to-rules', 'testing.md', 'Run the unit tests before pushing'],
      ['move-to-rules', 'testing.md', 'Run the unit tests before pushing'],
      ['doc-link', null, '[README](../README.md) — start here'],
      ['doc-link', null, '[wiki](https://wiki.example.com/a) — Team wiki']
    ])
  })

  it('shows a bullet with a nested note read-only with its reason, never as an editable row', () => {
    const { draft } = seed(diskOf(FILES_ON_DISK))
    expect(draft.rules.savedReadOnlyRows).toContainEqual(
      expect.objectContaining({ text: 'Write commit messages in English', reason: 'compound' })
    )
  })

  it('writes nothing when the pane is untouched', () => {
    const { before, plan, after } = round(() => [])
    expect(plan.problems).toEqual([])
    expect(
      plan.tasks.filter((task) => task.changed && task.target.startsWith('.workspace/'))
    ).toEqual([])
    expect(after).toEqual(before)
  })

  it('plans no write for an untouched rerun whose frontmatter holds member keys under owned keys', () => {
    const before = diskOf(FILES_ON_DISK)
    const text = before.get('.workspace/instructions.md') ?? ''
    before.set(
      '.workspace/instructions.md',
      text
        .replace('docs:\n  team: null', 'docs:\n  team: null\n  memberOnly: keep')
        .replace('workSource: null', 'language:\n  memberOnly: keep\nworkSource: null')
    )
    expect(before.get('.workspace/instructions.md')).toContain('language:\n  memberOnly: keep')
    const { draft, ruleSignatures } = seed(before)
    const plan = planFor(before, draft, ruleSignatures)
    expect(plan.problems).toEqual([])
    expect(
      plan.tasks.filter((task) => task.changed && task.target.startsWith('.workspace/'))
    ).toEqual([])
    expect(applyPlan(plan, before, draft)).toEqual(before)
  })

  it('plans no write and no problem for an untouched rerun of files that start with a BOM', () => {
    const before = diskOf(FILES_ON_DISK)
    for (const path of ['.workspace/instructions.md', '.workspace/rules/git.md']) {
      before.set(path, `\uFEFF${before.get(path) ?? ''}`)
    }
    const { draft, ruleSignatures } = seed(before)
    const plan = planFor(before, draft, ruleSignatures)
    expect(plan.problems).toEqual([])
    expect(applyPlan(plan, before, draft)).toEqual(before)
  })

  it('cuts exactly the planned lines of files that start with a BOM', () => {
    const before = diskOf(FILES_ON_DISK)
    for (const path of ['.workspace/instructions.md', '.workspace/rules/git.md']) {
      before.set(path, `\uFEFF${before.get(path) ?? ''}`)
    }
    const { draft, ruleSignatures } = seed(before)
    const next = edited(
      draft,
      { kind: 'rule', id: rowId(draft, 'Never push to main'), patch: REMOVE },
      { kind: 'rule', id: rowId(draft, 'Keep diffs small'), patch: REMOVE }
    )
    const plan = planFor(before, next, ruleSignatures)
    expect(plan.problems).toEqual([])
    const after = applyPlan(plan, before, next)
    expect(after.get('.workspace/rules/git.md')).toBe(
      `\uFEFF${GIT_RULE.replace('* Never push to main\n', '')}`
    )
    expect(after.get('.workspace/instructions.md')).toBe(
      (before.get('.workspace/instructions.md') ?? '').replace('- Keep diffs small\n', '')
    )
  })

  it('plans an unchanged instructions task when the generated block is read-only and nothing changes', () => {
    const before = diskOf(FILES_ON_DISK)
    const text = before.get('.workspace/instructions.md') ?? ''
    const begin = /^<!-- aurox:begin.*-->$/m.exec(text)?.[0] ?? ''
    const wrapped = text
      .replace(begin, `<pre>\n${begin}`)
      .replace(
        '<!-- aurox:end — your own notes go below this line -->',
        '<!-- aurox:end — your own notes go below this line -->\n</pre>'
      )
    before.set('.workspace/instructions.md', wrapped)
    const { draft, ruleSignatures } = seed(before)
    const plan = planFor(before, draft, ruleSignatures)
    expect(plan.problems).toEqual([])
    expect(applyPlan(plan, before, draft)).toEqual(before)
    // A change that would write the unreadable file is still refused.
    const rule = draft.rules.decisions.find((row) => row.saved?.place === 'always')
    const refused = planFor(
      before,
      rule ? edited(draft, { kind: 'rule', id: rule.id, patch: REMOVE }) : draft,
      ruleSignatures
    )
    expect(rule === undefined || refused.problems.length > 0).toBe(true)
  })

  it('plans an untouched rerun of a workspace with nested repositories, and still checks new rows', () => {
    const nested = {
      ...CONFIG,
      repos: [
        { path: 'api/tools', roles: ['implementation'] },
        { path: 'api', roles: ['implementation'] }
      ]
    }
    const before = diskOf(FILES_ON_DISK, ALWAYS, nested)
    const { draft, ruleSignatures } = seed(before)
    const saved = { draft, registered: ['api', 'api/tools'] }
    const plan = planFor(before, draft, ruleSignatures, saved)
    expect(plan.problems).toEqual([])
    expect(
      plan.tasks.some((task) => task.kind === 'clone' || (task.kind === 'register' && task.changed))
    ).toBe(false)
    // Without the saved baseline the overlap is reported, as for a new row.
    expect(
      planFor(before, draft, ruleSignatures).problems.map((problem) => problem.field)
    ).toContain('repos.api')
    // A row added under a saved repo is new: it is checked.
    const { source: _source, memberEdits: _edits, ...base } = draft.repos[0]
    const added = edited(draft, {
      kind: 'add-repo',
      row: { ...base, path: 'api/other', included: true, fromConfig: false }
    })
    expect(
      planFor(before, added, ruleSignatures, saved).problems.map((problem) => problem.field)
    ).toContain('repos.api/other')
  })

  it('keeps the exact agent values of the saved file for an untouched rerun', () => {
    for (const agents of [
      'defaultAgent: ""\nsetupAgent: ""',
      'defaultAgent: ""',
      'defaultAgent: x\nsetupAgent: ""'
    ]) {
      const before = diskOf(FILES_ON_DISK)
      const text = before.get('.workspace/instructions.md') ?? ''
      before.set('.workspace/instructions.md', text.replace('defaultAgent: inherit', agents))
      expect(before.get('.workspace/instructions.md')).toContain(agents)
      const { draft, ruleSignatures } = seed(before)
      const plan = planFor(before, draft, ruleSignatures)
      expect(plan.problems).toEqual([])
      expect(applyPlan(plan, before, draft)).toEqual(before)
    }
  })

  it('removes one saved rule line and nothing else', () => {
    const { before, plan, after } = round((draft) => [
      { kind: 'rule', id: rowId(draft, 'Never push to main'), patch: REMOVE }
    ])
    expect(plan.problems).toEqual([])
    expect(after.get('.workspace/rules/git.md')).toBe(
      GIT_RULE.replace('* Never push to main\n', '')
    )
    expect(after.get('.workspace/rules/testing.md')).toBe(before.get('.workspace/rules/testing.md'))
    expect(after.get('.workspace/instructions.md')).toBe(before.get('.workspace/instructions.md'))
  })

  it('edits one saved rule line in place, keeping its marker and the file around it', () => {
    const { after } = round((draft) => [
      {
        kind: 'rule',
        id: rowId(draft, 'Never push to main'),
        patch: { title: 'Never force-push to main' }
      }
    ])
    expect(after.get('.workspace/rules/git.md')).toBe(
      GIT_RULE.replace('* Never push to main', '* Never force-push to main')
    )
  })

  it('edits the right one of two identical lines, in a CRLF file', () => {
    const { before, draft } = round(() => [])
    const second = draft.rules.decisions.filter((row) => row.ruleFile === 'testing.md')[1]
    const next = edited(draft, {
      kind: 'rule',
      id: second.id,
      patch: { title: 'Run the integration tests too' }
    })
    const plan = planFor(before, next, seed(before).ruleSignatures)
    expect(applyPlan(plan, before, next).get('.workspace/rules/testing.md')).toBe(
      [
        '---',
        'when: When writing or running tests',
        '---',
        '',
        '- Run the unit tests before pushing',
        '- Run the integration tests too',
        ''
      ].join('\r\n')
    )
  })

  it('moves a saved rule between rule files', () => {
    const { before, after } = round((draft) => [
      {
        kind: 'rule',
        id: rowId(draft, 'Run the unit tests before pushing'),
        patch: { action: 'move-to-rules', ruleFile: 'git.md', when: 'When committing' }
      }
    ])
    // The edit moves the first of the two identical lines; the other stays in testing.md.
    expect(after.get('.workspace/rules/git.md')).toBe(
      `${GIT_RULE}- Run the unit tests before pushing\n`
    )
    expect(after.get('.workspace/rules/testing.md')).toBe(
      [
        '---',
        'when: When writing or running tests',
        '---',
        '',
        '- Run the unit tests before pushing',
        ''
      ].join('\r\n')
    )
    expect(after.get('.workspace/instructions.md')).toBe(before.get('.workspace/instructions.md'))
  })

  it('moves a saved rule to Every task and a new rule file', () => {
    const { after } = round((draft) => [
      {
        kind: 'rule',
        id: rowId(draft, 'Never push to main'),
        patch: { action: 'always', ruleFile: null }
      },
      {
        kind: 'rule',
        id: rowId(draft, 'Keep diffs small'),
        patch: { action: 'move-to-rules', ruleFile: 'review.md', when: 'When reviewing' }
      }
    ])
    expect(after.get('.workspace/rules/git.md')).not.toContain('Never push to main')
    expect(after.get('.workspace/rules/review.md')).toBe(
      '---\nwhen: When reviewing\n---\n\n- Keep diffs small\n'
    )
    const instructions = after.get('.workspace/instructions.md') ?? ''
    expect(instructions).toContain('A prose line the member wrote here\n- Answer in Vietnamese\n')
    expect(instructions).toContain('- Never push to main')
    expect(instructions).not.toContain('- Keep diffs small')
    expect(instructions).toContain('(rules/review.md)')
  })

  it('refuses to move a rule whose text names a place relative to its file, and moves absolute URLs', () => {
    const always = [
      '- Read [Guide](../GUIDE.md)',
      '- Jump to [top](#top)',
      '- See [wiki](https://wiki.example.com/a)'
    ]
    const before = diskOf(FILES_ON_DISK, always)
    const { draft, ruleSignatures } = seed(before)
    const toRules = (title: string) =>
      ({
        kind: 'rule',
        id: rowId(draft, title),
        patch: { action: 'move-to-rules', ruleFile: 'guide.md', when: 'When reading' }
      }) as const
    for (const title of ['Read [Guide](../GUIDE.md)', 'Jump to [top](#top)']) {
      const plan = planFor(before, edited(draft, toRules(title)), ruleSignatures)
      expect(plan.problems.map((problem) => problem.message)).toEqual([
        `“${title}” has a relative link; edit it by hand or keep it in instructions.md.`
      ])
    }
    // An absolute link around a relative image still depends on its file.
    const wrapped = diskOf(FILES_ON_DISK, [
      '- [![Flow](../assets/flow.png)](https://example.com/guide)'
    ])
    const wrappedSeed = seed(wrapped)
    const wrappedPlan = planFor(
      wrapped,
      edited(wrappedSeed.draft, {
        kind: 'rule',
        id: rowId(wrappedSeed.draft, '[![Flow](../assets/flow.png)](https://example.com/guide)'),
        patch: { action: 'move-to-rules', ruleFile: 'guide.md', when: 'When reading' }
      }),
      wrappedSeed.ruleSignatures
    )
    expect(wrappedPlan.problems).toHaveLength(1)
    const absolute = planFor(
      before,
      edited(draft, toRules('See [wiki](https://wiki.example.com/a)')),
      ruleSignatures
    )
    expect(absolute.problems).toEqual([])
    // Staying where it is (an in-place edit) and moving within the instructions are fine.
    const stays = edited(draft, {
      kind: 'rule',
      id: rowId(draft, 'Read [Guide](../GUIDE.md)'),
      patch: { title: 'Read [Guide](../GUIDE.md) first' }
    })
    expect(planFor(before, stays, ruleSignatures).problems).toEqual([])
    const docs = edited(draft, {
      kind: 'rule',
      id: rowId(draft, 'Read [Guide](../GUIDE.md)'),
      patch: { action: 'doc-link', ruleFile: null }
    })
    expect(planFor(before, docs, ruleSignatures).problems).toEqual([])
  })

  it('adds a new rule to a saved file and to Every task', () => {
    const { after } = round(() => [
      { kind: 'add-rule', id: 'member-1', title: 'Ask before deleting data' },
      { kind: 'rule', id: 'member-1', patch: { action: 'move-to-rules', ruleFile: 'git.md' } }
    ])
    expect(after.get('.workspace/rules/git.md')).toBe(`${GIT_RULE}- Ask before deleting data\n`)
  })

  it('deletes a rule file left without rule lines and drops its link', () => {
    const { before, plan, after } = round((draft) => [
      { kind: 'rule', id: rowId(draft, 'Deploy from main only'), patch: REMOVE }
    ])
    expect(plan.tasks.find((task) => task.target === '.workspace/rules/deploy.md')?.kind).toBe(
      'delete'
    )
    expect(after.has('.workspace/rules/deploy.md')).toBe(false)
    const instructions = after.get('.workspace/instructions.md') ?? ''
    expect(instructions).not.toContain('deploy.md')
    expect(instructions).toContain('(rules/git.md)')
    expect(instructions).toContain('(rules/testing.md)')
    expect(after.get('.workspace/rules/git.md')).toBe(before.get('.workspace/rules/git.md'))
  })

  it('keeps a file with the member own text and frontmatter keys when its rule lines go', () => {
    const before = diskOf(FILES_ON_DISK)
    const { draft, ruleSignatures } = seed(before)
    const next = edited(
      draft,
      ...['Commit as author luanlt15', 'Never push to main'].map(
        (title): WorkspaceSetupMemberEdit => ({
          kind: 'rule',
          id: rowId(draft, title),
          patch: REMOVE
        })
      )
    )
    const after = applyPlan(planFor(before, next, ruleSignatures), before, next)
    expect(after.get('.workspace/rules/git.md')).toBe(
      GIT_RULE.replace('- Commit as author luanlt15\n', '').replace('* Never push to main\n', '')
    )
  })

  it('removes and edits saved Every task and doc link lines without touching other lines', () => {
    const { after } = round((draft) => [
      { kind: 'rule', id: rowId(draft, 'Answer in Vietnamese'), patch: REMOVE },
      {
        kind: 'rule',
        id: rowId(draft, 'Keep diffs small'),
        patch: { title: 'Keep diffs under 200 lines' }
      },
      {
        kind: 'rule',
        id: rowId(draft, '[wiki](https://wiki.example.com/a) — Team wiki'),
        patch: REMOVE
      }
    ])
    const instructions = after.get('.workspace/instructions.md') ?? ''
    expect(instructions).toContain(
      '## Every task\n\nA prose line the member wrote here\n- Keep diffs under 200 lines\n'
    )
    expect(instructions).toContain('- [README](../README.md) — start here')
    expect(instructions).not.toContain('wiki.example.com')
  })

  it('fences every saved rule file to the text the rerun read', () => {
    const { plan, before } = round((draft) => [
      { kind: 'rule', id: rowId(draft, 'Never push to main'), patch: REMOVE }
    ])
    const task = plan.tasks.find((entry) => entry.target === '.workspace/rules/git.md')
    expect(task?.op).toMatchObject({
      type: 'edit-file',
      expect: {
        kind: 'signature',
        signature: getDiskBaselineSignature(before.get('.workspace/rules/git.md') ?? '')
      }
    })
    const disk = new Map(before)
    disk.set('.workspace/rules/git.md', `${GIT_RULE}- Added by a teammate meanwhile\n`)
    const { draft, ruleSignatures } = seed(before)
    const next = edited(draft, {
      kind: 'rule',
      id: rowId(draft, 'Never push to main'),
      patch: REMOVE
    })
    expect(() => applyPlan(planFor(disk, next, ruleSignatures), disk, next)).toThrow(/conflict/)
    expect(disk.get('.workspace/rules/git.md')).toContain('Added by a teammate meanwhile')
  })

  it('does not touch saved files while the Rules step is skipped', () => {
    const before = diskOf(FILES_ON_DISK)
    const { draft, ruleSignatures } = seed(before)
    const next = edited(
      draft,
      { kind: 'rule', id: rowId(draft, 'Never push to main'), patch: REMOVE },
      { kind: 'rules-skipped', skipped: true }
    )
    expect(applyPlan(planFor(before, next, ruleSignatures), before, next)).toEqual(before)
  })

  it('leaves a saved rule bound for a skill where it is', () => {
    const before = diskOf(FILES_ON_DISK)
    const { draft, ruleSignatures } = seed(before)
    const next = edited(draft, {
      kind: 'rule',
      id: rowId(draft, 'Never push to main'),
      patch: { action: 'merge-skill', ruleFile: null }
    })
    expect(applyPlan(planFor(before, next, ruleSignatures), before, next)).toEqual(before)
  })

  it('keys its fence by folded file name', () => {
    expect(Object.keys(seed(diskOf(FILES_ON_DISK)).ruleSignatures).sort()).toEqual(
      ['deploy.md', 'git.md', 'testing.md'].map(foldWorkspacePath)
    )
  })

  it('keeps a hand-named rule file the links cannot name out of an untouched rerun', () => {
    const before = diskOf(FILES_ON_DISK)
    before.set('.workspace/rules/local:notes.md', '---\nwhen: Notes\n---\n\n- A note\n')
    const { draft, ruleSignatures } = seed(before)
    const plan = planFor(before, draft, ruleSignatures)
    expect(plan.problems).toEqual([])
    expect(applyPlan(plan, before, draft)).toEqual(before)
  })

  it('shows rule files whose names differ only by case read-only, and an untouched rerun keeps both and their links', () => {
    const files = { ...FILES_ON_DISK, 'Git.md': GIT_RULE.replace('luanlt15', 'someone else') }
    const before = diskOf(files)
    const { draft, ruleSignatures } = seed(before)
    expect(draft.rules.decisions.some((row) => row.saved?.file?.toLowerCase() === 'git.md')).toBe(
      false
    )
    expect(Object.keys(ruleSignatures)).not.toContain('git.md')
    expect(draft.rules.decisions.some((row) => row.saved?.file === 'testing.md')).toBe(true)
    expect(draft.rules.savedReadOnlyRows).toContainEqual(
      expect.objectContaining({ text: 'Never push to main', reason: 'case-collision' })
    )
    const plan = planFor(before, draft, ruleSignatures)
    expect(plan.problems).toEqual([])
    expect(applyPlan(plan, before, draft)).toEqual(before)
  })
})
