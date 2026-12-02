import { describe, expect, it } from 'vitest'
import type { RulePlan } from '../workspace-kit/rule-plan-schema'
import { parseSetupChatPlanFile } from '../workspace-kit/setup-chat-plan-file'
import type { SetupPlan } from '../workspace-kit/setup-plan-schema'
import { acceptSetupPlanNote, mergeSetupPlanIntoDraft } from './workspace-setup-chat-plan'
import { mergeRulePlanIntoDraft } from './workspace-setup-chat-rule-plan'
import type { WorkspaceSetupDraft } from './workspace-setup-draft'
import {
  createEmptyWorkspaceSetupDraft,
  draftFromWorkspaceConfig,
  scannedWorkspaceRepo
} from './workspace-setup-draft'
import { checkDraft } from './workspace-setup-draft-checks'
import {
  applyMemberDraftEdit,
  chooseTeamDocs,
  editDraftRepo,
  editRuleDecision
} from './workspace-setup-member-edits'
import { createWorkspaceSetupSession } from './workspace-setup-session'
import { normalizeWorkspaceSetupSessions } from './workspace-setup-session-schema'

function setupPlan(fields: Record<string, unknown>): Record<string, unknown> {
  return { schemaVersion: 1, kind: 'setup-plan', repos: [], ...fields }
}

function repo(path: string, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return { path, source: 'existing', roles: ['implementation'], why: 'w', ...extra }
}

function failedFields(value: unknown): string[] {
  const parsed = parseSetupChatPlanFile(JSON.stringify(value))
  return parsed.ok ? [] : parsed.issues.map((issue) => issue.field)
}

/** A row's place in the table, without the plan's origin and tick (checked on their own). */
function placed(rows: readonly WorkspaceSetupDraft['rules']['decisions'][number][]): unknown[] {
  return rows.map(({ origin: _origin, included: _included, ...row }) => row)
}

function parsedPlan<T>(value: unknown): T {
  const parsed = parseSetupChatPlanFile(JSON.stringify(value))
  if (!parsed.ok) {
    throw new Error(JSON.stringify(parsed.issues))
  }
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: callers pass a plan of kind T.
  return parsed.value as T
}

/** Saved to the profile and read back, as a restart or Finish later does. */
function restarted(draft: WorkspaceSetupDraft): WorkspaceSetupDraft {
  const saved = { acme: createWorkspaceSetupSession('/work/acme', draft, 'guided', 1) }
  return normalizeWorkspaceSetupSessions(JSON.parse(JSON.stringify(saved))).acme.draft
}

describe('setup chat plans: paths stay inside the workspace root', () => {
  it.each([
    '../outside',
    'a/../../b',
    '/etc/repo',
    'C:/repo',
    'C:\\repo',
    '\\\\server\\share',
    '//server/share',
    'repo/',
    '.',
    'dir./repo',
    '.git',
    'vendor/.GIT/hooks',
    'GIT~1/hooks',
    'WORKSP~1',
    '.g\u200Cit/hooks',
    'line\u2028break',
    '.workspace',
    '.Workspace/rules',
    '.personal-docs/clone',
    'AGENTS.md'
  ])('refuses repo or clone folder %j, once', (path) => {
    expect(failedFields(setupPlan({ repos: [repo(path)] }))).toEqual(['repos.0.path'])
    expect(
      failedFields(
        setupPlan({
          teamDocs: { source: 'clone-url', repo: path, url: 'https://x.test/d.git', why: 'w' }
        })
      )
    ).toEqual(['teamDocs.repo'])
  })

  it('refuses unsafe team docs folders, relative externals and rule files outside rules/', () => {
    for (const path of ['../docs', '/abs/docs', 'C:/docs', 'docs/.git', '//server/docs']) {
      expect(
        failedFields(setupPlan({ teamDocs: { source: 'local-folder', folder: path, why: 'w' } }))
      ).toEqual(['teamDocs.folder'])
      expect(
        failedFields(
          setupPlan({ teamDocs: { source: 'workspace-repo', repo: 'docs', path, why: 'w' } })
        )
      ).toEqual(['teamDocs.path'])
    }
    const external = (externalFolder: string) =>
      failedFields(setupPlan({ teamDocs: { source: 'local-folder', externalFolder, why: 'w' } }))
    expect(external('notes')).toEqual(['teamDocs.externalFolder'])
    expect(external('//alice@server/share')).toEqual(['teamDocs.externalFolder'])
    expect(external('/Users/shared/team-docs')).toEqual([])
    for (const ruleFile of ['../escape.md', 'sub/rule.md', 'C:rule.md']) {
      const item = {
        id: 'r1',
        text: 't',
        origin: 'chat',
        decision: 'rule-file',
        ruleFile,
        when: 'When coding',
        why: 'w'
      }
      expect(failedFields({ schemaVersion: 1, kind: 'rule-plan', items: [item] })).toEqual([
        'items.0.ruleFile'
      ])
    }
  })

  it('refuses nested, repeated (case or Unicode form) folders and clone URLs with a password', () => {
    expect(
      failedFields(
        setupPlan({
          repos: [repo('web'), repo('web/sub'), repo('WEB'), repo('caf\u00e9'), repo('cafe\u0301')]
        })
      )
    ).toEqual(['repos.1.path', 'repos.2.path', 'repos.4.path'])
    expect(
      failedFields(
        setupPlan({
          repos: [repo('lib', { source: 'clone', url: 'https://u:secret@github.com/a/b.git' })]
        })
      )
    ).toEqual(['repos.0.url'])
  })

  it('takes team docs in a listed repo only from that same clone', () => {
    const docsIn = (entry: Record<string, unknown>) =>
      failedFields(
        setupPlan({
          repos: [entry],
          teamDocs: { source: 'clone-url', repo: 'docs', url: 'https://x.test/d.git', why: 'w' }
        })
      )
    expect(docsIn(repo('docs'))).toEqual(['teamDocs.repo'])
    expect(docsIn(repo('docs', { source: 'clone', url: 'https://x.test/other.git' }))).toEqual([
      'teamDocs.repo'
    ])
    expect(docsIn(repo('docs', { source: 'clone', url: 'https://x.test/d' }))).toEqual([])
    expect(failedFields(setupPlan({ teamDocs: null }))).toEqual([])
    expect(
      failedFields(
        setupPlan({
          repos: [repo('docs', { source: 'clone', url: 'https://x.test/d.git', branch: 'main' })],
          teamDocs: {
            source: 'clone-url',
            repo: 'docs',
            url: 'https://x.test/d.git',
            branch: 'release',
            why: 'w'
          }
        })
      )
    ).toEqual(['teamDocs.repo'])
  })

  it('refuses one repository cloned twice, and short names only where they alias a reserved name', () => {
    const url = 'https://github.com/acme/shared.git'
    expect(
      failedFields(
        setupPlan({
          repos: [
            repo('a', { source: 'clone', url }),
            repo('b', { source: 'clone', url: 'git@github.com:acme/shared' })
          ]
        })
      )
    ).toEqual(['repos.1.url'])
    expect(failedFields(setupPlan({ repos: [repo('backup~1'), repo('src/notes~2')] }))).toEqual([])
  })

  it('takes real words and emoji in free text but no line breaks or bidi controls', () => {
    const textOf = (text: string) =>
      failedFields({
        schemaVersion: 1,
        kind: 'rule-plan',
        items: [{ id: 'r', text, origin: 'chat', decision: 'doc-link', why: 'w' }]
      })
    expect(textOf('\u0645\u06CC\u200C\u062E\u0648\u0627\u0647\u0645')).toEqual([])
    expect(textOf('No \u{1F468}\u200D\u{1F4BB} shortcuts, re\u00ADview first')).toEqual([])
    expect(textOf('one\u2028two')).toEqual(['items.0.text'])
    expect(textOf('admin \u202Eresu')).toEqual(['items.0.text'])
  })
})

describe('setup chat plans → Project Setup draft: member edits always win', () => {
  it('merges plan repos as From chat rows, keeping member settings and suggesting instead', () => {
    const draft = createEmptyWorkspaceSetupDraft('multi-repo', { rootHasGit: true })
    const web = { ...scannedWorkspaceRepo('web-app'), remoteUrl: 'git@github.com:acme/web.git' }
    const legacy = editDraftRepo(scannedWorkspaceRepo('legacy'), {
      included: false,
      roles: ['automation']
    })
    const tools = {
      ...scannedWorkspaceRepo('tools'),
      source: 'manual' as const,
      onDisk: false,
      roles: ['automation'],
      clone: { url: 'https://github.com/acme/tools.git', branch: null }
    }
    const site = { ...scannedWorkspaceRepo('site'), remoteUrl: 'https://github.com/acme/site.git' }
    draft.repos = [web, legacy, tools, site]
    draft.docs = chooseTeamDocs(draft.docs, null, null)
    const shared = 'https://github.com/acme/shared.git'
    const plan = parsedPlan<SetupPlan>(
      setupPlan({
        repos: [
          repo('Web-App', { roles: ['implementation', 'runtime-verification'] }),
          repo('legacy', { roles: ['reference'] }),
          repo('tools', { source: 'clone', url: 'https://github.com/acme/tools.git' }),
          repo('site', { source: 'clone', url: 'https://github.com/other/site.git' }),
          repo('ghost'),
          repo('libs/shared', {
            source: 'clone',
            url: shared,
            branch: 'main',
            roles: ['reference']
          })
        ],
        teamDocs: { source: 'local-folder', folder: 'notes', why: 'w' }
      })
    )
    const chatRow = (path: string, extra: Record<string, unknown>) => ({
      ...scannedWorkspaceRepo(path),
      source: 'chat',
      onDisk: false,
      ...extra
    })
    const expected = [
      { ...web, source: 'chat', roles: ['implementation', 'runtime-verification'] },
      legacy,
      tools,
      site,
      chatRow('ghost', { included: false }),
      chatRow('libs/shared', { roles: ['reference'], clone: { url: shared, branch: 'main' } })
    ]
    const expectedNotes = [
      {
        reason: 'kept-setting',
        from: 'member',
        path: 'legacy',
        patch: { roles: ['reference'], included: true }
      },
      {
        reason: 'kept-setting',
        from: 'member',
        path: 'tools',
        patch: { roles: ['implementation'] }
      },
      { path: 'site', reason: 'remote-differs' },
      { path: 'ghost', reason: 'not-on-disk' },
      {
        reason: 'kept-team-docs',
        from: 'member',
        team: { folder: 'notes' },
        teamSource: 'local-folder'
      }
    ]

    const merged = mergeSetupPlanIntoDraft(draft, plan)
    expect(merged.draft.repos).toEqual(expected)
    expect(merged.draft.docs).toEqual(draft.docs)
    expect(merged.notes).toEqual(expectedNotes)
    expect(checkDraft(merged.draft).problems).toEqual([])
    // After a restart the same plan changes nothing and suggests the same.
    const again = mergeSetupPlanIntoDraft(restarted(merged.draft), plan)
    expect(again.draft.repos).toEqual(expected)
    expect(again.notes).toEqual(expectedNotes)
    // Accepting a suggestion makes it the member's own setting.
    const accepted = acceptSetupPlanNote(merged.draft, merged.notes[0])
    expect(accepted.repos[1]).toEqual({ ...legacy, roles: ['reference'], included: true })

    // The member moves the planned clone; the same plan never brings the old folder back.
    const moved = applyMemberDraftEdit(merged.draft, {
      kind: 'repo',
      path: 'libs/shared',
      patch: { path: 'shared' }
    })
    const replayed = mergeSetupPlanIntoDraft(restarted(moved), plan).draft
    expect(replayed.repos.map((row) => row.path)).toEqual([
      'web-app',
      'legacy',
      'tools',
      'site',
      'ghost',
      'shared'
    ])
    expect(checkDraft(replayed).problems).toEqual([])
    // Even a hand-built twin is caught before Apply.
    const twin = {
      ...replayed,
      repos: [...replayed.repos, { ...replayed.repos[5], path: 'shared-2' }]
    }
    expect(checkDraft(twin).problems).toEqual([
      { field: 'repos.shared-2', message: 'shared-2: shared already clones this repository' }
    ])
  })

  it('treats a saved config as settings to suggest against, not to overwrite', () => {
    const draft = draftFromWorkspaceConfig(
      {
        schemaVersion: 1,
        kind: 'multi-repo',
        docs: { team: { folder: 'team' } },
        workSource: null,
        defaultAgent: 'inherit',
        roles: ['implementation', 'reference'],
        repos: [{ path: 'web', roles: ['implementation'] }]
      },
      { docLinks: [], rules: [] }
    )
    const merged = mergeSetupPlanIntoDraft(
      draft,
      parsedPlan<SetupPlan>(
        setupPlan({
          repos: [repo('web', { roles: ['reference'] })],
          teamDocs: { source: 'local-folder', folder: 'notes', why: 'w' }
        })
      )
    )
    expect(merged.draft.repos).toEqual(draft.repos)
    expect(merged.draft.docs).toEqual(draft.docs)
    expect(merged.notes).toEqual([
      { reason: 'kept-setting', from: 'config', path: 'web', patch: { roles: ['reference'] } },
      {
        reason: 'kept-team-docs',
        from: 'config',
        team: { folder: 'notes' },
        teamSource: 'local-folder'
      }
    ])
  })

  it('checks a team docs clone like a repo clone: no left-out folder, one branch per shared clone', () => {
    const draft = createEmptyWorkspaceSetupDraft('multi-repo')
    draft.repos = [
      editDraftRepo(scannedWorkspaceRepo('docs'), { included: false }),
      {
        ...scannedWorkspaceRepo('wiki'),
        onDisk: false,
        clone: { url: 'https://x.test/w.git', branch: 'main' }
      }
    ]
    const intoDocs = mergeSetupPlanIntoDraft(
      draft,
      parsedPlan<SetupPlan>(
        setupPlan({
          teamDocs: { source: 'clone-url', repo: 'docs', url: 'https://x.test/d.git', why: 'w' }
        })
      )
    )
    expect(intoDocs.notes).toEqual([{ path: 'docs', reason: 'team-repo-left-out' }])
    expect(intoDocs.draft.docs).toEqual(draft.docs)
    const withDocs = (team: Record<string, string>) =>
      checkDraft({
        ...draft,
        docs: chooseTeamDocs(draft.docs, { repo: team.repo, ...team }, 'clone-url')
      }).problems
    expect(withDocs({ repo: 'docs', url: 'https://x.test/d.git' })).toEqual([
      { field: 'docs.team.repo', message: 'docs: overlaps docs' }
    ])
    expect(withDocs({ repo: 'wiki', url: 'https://x.test/w.git', branch: 'release' })).toEqual([
      { field: 'docs.team.url', message: 'wiki is cloned on main, not release' }
    ])
    expect(withDocs({ repo: 'wiki', url: 'https://x.test/w.git', branch: 'main' })).toEqual([])
  })

  it('points chat team docs at the listed repo spelling and refuses repos the workspace lacks', () => {
    const draft = createEmptyWorkspaceSetupDraft('multi-repo')
    draft.repos = [scannedWorkspaceRepo('web-app')]
    const docsIn = (repoPath: string) =>
      mergeSetupPlanIntoDraft(
        draft,
        parsedPlan<SetupPlan>(
          setupPlan({
            teamDocs: { source: 'workspace-repo', repo: repoPath, path: 'docs', why: 'w' }
          })
        )
      )
    expect(docsIn('WEB-APP').draft.docs).toEqual({
      team: { repo: 'web-app', path: 'docs' },
      teamSource: 'workspace-repo',
      teamChosenByMember: false,
      teamFromConfig: false,
      links: []
    })
    expect(docsIn('wiki')).toEqual({
      draft,
      notes: [{ path: 'wiki', reason: 'team-repo-unknown' }]
    })
  })

  it('keeps every member rule decision, whole, across renamed ids, dropped items and restarts', () => {
    const item = (id: string, decision: string, extra: Record<string, unknown> = {}) => ({
      id,
      text: `rule ${id}`,
      origin: 'agents-md',
      decision,
      why: 'w',
      ...extra
    })
    const rulePlan = (items: unknown[]) =>
      parsedPlan<RulePlan>({ schemaVersion: 1, kind: 'rule-plan', items })
    const draft = createEmptyWorkspaceSetupDraft('single-repo')
    draft.rules.files = [{ file: 'old.md', when: 'Old', content: 'kept' }]
    const first = mergeRulePlanIntoDraft(
      draft,
      rulePlan([
        item('safety', 'always', { sourceLine: 3 }),
        item('style', 'rule-file', { ruleFile: 'code.md', when: 'When writing code' }),
        item('pr', 'doc-link')
      ])
    )
    expect(placed(first.rules.decisions)).toEqual([
      { id: 'safety', title: 'rule safety', action: 'always', ruleFile: null, sourceLine: 3 },
      {
        id: 'style',
        title: 'rule style',
        action: 'move-to-rules',
        ruleFile: 'code.md',
        when: 'When writing code'
      },
      { id: 'pr', title: 'rule pr', action: 'doc-link', ruleFile: null }
    ])
    const [safety, style, pr] = first.rules.decisions
    const edited = restarted({
      ...first,
      rules: {
        ...first.rules,
        decisions: [
          safety,
          editRuleDecision(style, { ruleFile: 'style.md', when: 'When styling' }),
          editRuleDecision(pr, { action: 'keep' })
        ]
      }
    })

    const second = mergeRulePlanIntoDraft(
      edited,
      rulePlan([
        { ...item('code-style', 'doc-link'), text: 'rule style' },
        { ...item('core', 'merge-into-skill', { sourceLine: 3 }), text: 'Never force-push' }
      ])
    )
    // The row keeps its own id (Undo and edits target it) and answers to the plan's new one.
    expect(placed(second.rules.decisions)).toEqual([
      {
        id: 'style',
        title: 'rule style',
        action: 'move-to-rules',
        ruleFile: 'style.md',
        when: 'When styling',
        memberEdits: ['ruleFile', 'when'],
        planIds: ['code-style']
      },
      {
        id: 'core',
        title: 'Never force-push',
        action: 'merge-skill',
        ruleFile: null,
        sourceLine: 3
      },
      { id: 'pr', title: 'rule pr', action: 'keep', ruleFile: null, memberEdits: ['action'] }
    ])
    expect(second.rules.files).toEqual(draft.rules.files)
  })

  it('never moves a member decision to another rule when ids are renamed or text is reworded', () => {
    const item = (id: string, text: string, extra: Record<string, unknown> = {}) => ({
      id,
      text,
      origin: 'agents-md',
      decision: 'merge-into-skill',
      why: 'w',
      ...extra
    })
    const rulePlan = (items: unknown[]) =>
      parsedPlan<RulePlan>({ schemaVersion: 1, kind: 'rule-plan', items })
    const draft = createEmptyWorkspaceSetupDraft('multi-repo')
    const memberRow = (id: string, title: string, extra: Record<string, unknown> = {}) =>
      editRuleDecision(
        { id, title, action: 'merge-skill', ruleFile: null, ...extra },
        { action: 'doc-link' }
      )
    draft.rules.decisions = [
      memberRow('stable', 'Original wording'),
      memberRow('push', 'Never push to main', { sourceLine: 12 }),
      memberRow('same', 'Same text'),
      editRuleDecision(
        { id: 'style', title: 'Style', action: 'keep', ruleFile: null },
        { action: 'move-to-rules', ruleFile: 'code.md' }
      )
    ]
    const merged = mergeRulePlanIntoDraft(
      draft,
      rulePlan([
        item('fresh', 'Original wording'),
        item('stable', 'Clarified wording'),
        item('r1', 'Run the tests before a commit', { sourceLine: 12 }),
        item('r2', 'Never push straight to main'),
        item('x', 'Same text'),
        item('y', 'Same text'),
        item('code', 'Code rules', {
          decision: 'rule-file',
          ruleFile: 'code.md',
          when: 'When coding'
        })
      ])
    )
    const agent = (id: string, title: string, extra: Record<string, unknown> = {}) => ({
      id,
      title,
      action: 'merge-skill',
      ruleFile: null,
      ...extra
    })
    expect(placed(merged.rules.decisions)).toEqual([
      agent('fresh', 'Original wording'),
      {
        ...agent('stable', 'Clarified wording', { action: 'doc-link' }),
        memberEdits: ['action'],
        aliases: ['Original wording']
      },
      agent('r1', 'Run the tests before a commit', { sourceLine: 12 }),
      agent('r2', 'Never push straight to main'),
      agent('x', 'Same text'),
      agent('y', 'Same text'),
      agent('code', 'Code rules', {
        action: 'move-to-rules',
        ruleFile: 'code.md',
        when: 'When coding'
      }),
      draft.rules.decisions[1],
      draft.rules.decisions[2],
      { ...draft.rules.decisions[3], when: 'When coding' }
    ])
    // A possible rewording of a rule the member changed is held for the member, never written on a guess.
    const included = new Map(merged.rules.decisions.map((row) => [row.id, row.included !== false]))
    expect(['fresh', 'r1', 'code'].map((id) => included.get(id))).toEqual([true, true, true])
    expect(['r2', 'x', 'y'].map((id) => included.get(id))).toEqual([false, false, false])
  })

  it('never writes a rule the member removed again, however often the agent repeats it', () => {
    const draft = createEmptyWorkspaceSetupDraft('multi-repo')
    draft.rules.decisions = [
      {
        id: 'saved:always:0',
        title: 'Never push to main',
        action: 'always',
        ruleFile: null,
        included: false,
        removed: true,
        saved: { place: 'always', line: '- Never push to main', nth: 0, start: 0, end: 20 }
      }
    ]
    const repeat = (id: string) => ({
      id,
      text: 'Never push to main',
      origin: 'suggested',
      decision: 'always',
      why: 'w'
    })
    const merged = mergeRulePlanIntoDraft(
      draft,
      parsedPlan<RulePlan>({
        schemaVersion: 1,
        kind: 'rule-plan',
        items: [repeat('a'), repeat('b')]
      }),
      { acceptSuggestions: true }
    )
    expect(
      merged.rules.decisions.filter((row) => row.removed !== true && row.included !== false)
    ).toEqual([])
  })
})
