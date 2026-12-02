import { describe, expect, it } from 'vitest'
import { writeWorkspaceInstructions } from '../workspace-kit/workspace-instructions'
import { renderWorkspaceInstructionsBody } from '../workspace-kit/workspace-instructions-body'
import { applyMemberDraftEdit } from './workspace-setup-member-edits'
import { savedWorkspaceDraft } from './workspace-setup-saved-rules'
import { rebaseWorkspaceSettingsDraft } from './workspace-settings-changes'

const CONFIG = {
  schemaVersion: 1 as const,
  kind: 'multi-repo' as const,
  docs: { team: null },
  workSource: null,
  defaultAgent: 'inherit',
  roles: ['implementation'],
  repos: [{ path: 'api', roles: ['implementation'] }]
}

const rule = (when: string, lines: string[]): string =>
  `---\nwhen: ${when}\n---\n\n${lines.map((line) => `${line}\n`).join('')}`

function saved(rules: Record<string, string>) {
  const written = writeWorkspaceInstructions(null, {
    config: CONFIG,
    generatedLines: renderWorkspaceInstructionsBody({
      workspaceName: 'acme',
      config: CONFIG,
      rules: Object.keys(rules).map((file) => ({ file, when: `When ${file}` })),
      docLinks: [],
      alwaysLines: []
    })
  })
  if (!written.ok) {
    throw new Error(written.error)
  }
  const result = savedWorkspaceDraft(
    written.text,
    Object.entries(rules).map(([file, text]) => ({ file, text }))
  )
  if (!result) {
    throw new Error('seed did not read')
  }
  return result.draft
}

describe('rule edits carried over a file that changed on disk', () => {
  // Move a.md's only bullet to b.md and remove b.md's identical original; both landed, a later row failed.
  const base = saved({ 'a.md': rule('A', ['- Keep it']), 'b.md': rule('B', ['- Keep it']) })
  const rowIn = (draft: typeof base, file: string) =>
    draft.rules.decisions.find((row) => row.saved?.file === file)
  const mine = [
    { kind: 'rule' as const, id: rowIn(base, 'a.md')?.id ?? '', patch: { ruleFile: 'b.md' } },
    {
      kind: 'rule' as const,
      id: rowIn(base, 'b.md')?.id ?? '',
      patch: { removed: true, included: false }
    }
  ].reduce(applyMemberDraftEdit, base)
  const afterRun = saved({ 'b.md': rule('B', ['- Keep it']) })
  const changed = new Set(['a.md', 'b.md'])

  it('does not replay the removal against the copy the run moved in', () => {
    const rebased = rebaseWorkspaceSettingsDraft(base, mine, afterRun, 'mine', changed)
    expect(rebased).toMatchObject({ kind: 'merged' })
    const decisions = rebased.kind === 'merged' ? rebased.draft.rules.decisions : []
    expect(decisions.filter((row) => row.removed)).toEqual([])
    expect(rebased.kind === 'merged' ? rebased.droppedRuleEdits : 0).toBeGreaterThan(0)
  })

  it('keeps a text edit of a rule the file still holds once, and drops one of a repeated line', () => {
    const edited = applyMemberDraftEdit(base, {
      kind: 'rule',
      id: rowIn(base, 'b.md')?.id ?? '',
      patch: { title: 'Keep it short' }
    })
    const unique = rebaseWorkspaceSettingsDraft(base, edited, base, 'mine', new Set(['b.md']))
    expect(
      unique.kind === 'merged' && unique.draft.rules.decisions.map((row) => row.title)
    ).toContain('Keep it short')
    const twice = saved({ 'b.md': rule('B', ['- Keep it', '- Keep it']) })
    const repeated = rebaseWorkspaceSettingsDraft(base, edited, twice, 'mine', new Set(['b.md']))
    expect(
      repeated.kind === 'merged' && repeated.draft.rules.decisions.map((row) => row.title)
    ).not.toContain('Keep it short')
  })
})
