import { describe, expect, it } from 'vitest'
import type { WorkspaceSetupDraft } from './workspace-setup-draft'
import {
  createEmptyWorkspaceSetupDraft,
  scannedWorkspaceRepo,
  switchDraftKind
} from './workspace-setup-draft'
import type { WorkspaceSetupHostFacts } from './workspace-setup-host-ops'
import type { WorkspaceSetupPlanInput } from './workspace-setup-plan'
import { buildWorkspaceSetupPlan } from './workspace-setup-plan'

function facts(overrides: Partial<WorkspaceSetupHostFacts> = {}): WorkspaceSetupHostFacts {
  return {
    rootPath: '/work/acme',
    git: { state: 'none', parentRoot: null, branch: null, remoteUrl: null, message: null },
    exclude: { state: 'not-applicable', path: null, text: null },
    files: {
      '.gitignore': { text: null, problem: null },
      '.workspace/instructions.md': { text: null, problem: null },
      '.workspace/rules/code.md': { text: null, problem: null },
      'AGENTS.md': { text: '# Team rules\n', problem: null }
    },
    paths: { '.personal-docs': 'missing', '.workspace/setup': 'missing' },
    folders: { '.workspace/rules': 'missing', '.personal-docs/stories': 'missing' },
    clones: { api: { status: 'absent' }, 'team-docs': { status: 'absent' } },
    claude: {
      files: [
        {
          fileName: 'CLAUDE.md',
          location: 'root',
          resolvesToAgentsMd: false,
          content: '# Claude\n',
          importsAgentsMd: false,
          identity: '16777220:1234'
        }
      ],
      version: null
    },
    ...overrides
  }
}

function multiRepoDraft(): WorkspaceSetupDraft {
  const draft = createEmptyWorkspaceSetupDraft('multi-repo', { rootHasGit: false })
  return {
    ...draft,
    repos: [
      scannedWorkspaceRepo('apps/web'),
      {
        ...scannedWorkspaceRepo('api'),
        source: 'chat',
        clone: { url: 'https://org@dev.azure.com/org/p/_git/api', branch: null }
      }
    ],
    rules: {
      skipped: false,
      decisions: [],
      files: [{ file: 'code.md', when: 'When writing code', content: 'Use English names.\n' }]
    },
    docs: {
      team: { repo: 'team-docs', branch: 'main', url: 'https://example.com/acme/docs.git' },
      teamSource: 'clone-url',
      links: []
    },
    agentInstructions: {
      claudeCheck: { status: 'needs-import', target: 'CLAUDE.md' },
      addAgentsImport: true,
      claudeVersion: null
    }
  }
}

function input(
  draft: WorkspaceSetupDraft,
  overrides: Partial<WorkspaceSetupPlanInput> = {}
): WorkspaceSetupPlanInput {
  return {
    draft,
    workspaceName: 'acme',
    host: { supported: true },
    facts: facts(),
    kindConfirmed: true,
    rootRegisteredAsGit: false,
    registeredRepoPaths: new Set(),
    existingRules: [],
    ...overrides
  }
}

describe('buildWorkspaceSetupPlan', () => {
  it('orders a multi-repo apply as 3.9 lists it and marks rows the rest depends on as required', () => {
    const plan = buildWorkspaceSetupPlan(input(multiRepoDraft()))
    expect(plan.problems).toEqual([])
    expect(plan.tasks.map((task) => [task.id, task.kind, task.skippable])).toEqual([
      ['clone:api', 'clone', true],
      ['clone-team-docs', 'clone', true],
      ['register-repos', 'register', true],
      ['git-init', 'run', false],
      ['gitignore', 'create', true],
      ['personal-docs', 'create', true],
      ['gitkeep:.personal-docs/stories', 'create', true],
      ['instructions', 'create', false],
      ['rule:code.md', 'create', true],
      ['gitkeep:.workspace/rules', 'create', true],
      ['agents-md', 'modify', false],
      ['claude-import', 'modify', true]
    ])
    // Rule rows keep only a signature of the rule text; a file absent at Review is created, never overwritten.
    expect(plan.tasks.find((task) => task.id === 'rule:code.md')?.op).toEqual({
      type: 'rule-file',
      file: 'code.md',
      when: 'When writing code',
      contentSignature: expect.any(String),
      createOnly: true
    })
    expect(plan.tasks.find((task) => task.id === 'claude-import')?.op).toMatchObject({
      fileName: 'CLAUDE.md',
      identity: '16777220:1234'
    })
  })

  it('orders a single-repo apply through the actual exclude file the host found', () => {
    const plan = buildWorkspaceSetupPlan(
      input(createEmptyWorkspaceSetupDraft('single-repo'), {
        facts: facts({
          git: { state: 'root', parentRoot: null, branch: 'main', remoteUrl: null, message: null },
          exclude: { state: 'own', path: '/work/acme/.git/info/exclude', text: '# git\n' }
        }),
        rootRegisteredAsGit: true
      })
    )
    expect(plan.problems).toEqual([])
    expect(plan.tasks.map((task) => task.id)).toEqual([
      'info-exclude',
      'personal-docs',
      'gitkeep:.personal-docs/stories',
      'instructions',
      'gitkeep:.workspace/rules',
      'agents-md'
    ])
    expect(plan.tasks[0]).toMatchObject({
      target: '/work/acme/.git/info/exclude',
      preview:
        '# git\n\n# aurox:begin — managed by Aurox\n/.workspace/\n/.personal-docs/\n# aurox:end\n'
    })
  })

  it('refuses up front, before any write, what setup cannot do safely', () => {
    const fields = (overrides: Partial<WorkspaceSetupPlanInput>, draft = multiRepoDraft()) =>
      buildWorkspaceSetupPlan(input(draft, overrides)).problems.map((problem) => problem.field)
    expect(
      fields({
        host: { supported: false, reason: 'Applying setup on SSH hosts is not supported yet.' }
      })
    ).toEqual(['host'])
    expect(fields({ kindConfirmed: false })).toEqual(['kind'])
    expect(
      fields({
        facts: facts({
          git: {
            state: 'inside-parent',
            parentRoot: '/work',
            branch: null,
            remoteUrl: null,
            message: null
          }
        })
      })
    ).toEqual(['workspaceGit'])
    expect(
      fields(
        {
          facts: facts({
            git: {
              state: 'root',
              parentRoot: null,
              branch: 'main',
              remoteUrl: null,
              message: null
            },
            exclude: { state: 'external', path: null, text: null }
          })
        },
        createEmptyWorkspaceSetupDraft('single-repo')
      )
    ).toEqual(['localFiles'])
  })

  it('keeps every repo and clone, team docs included, out of Orca entries, .git and other repos, ignoring case', () => {
    const hostile: WorkspaceSetupDraft = {
      ...multiRepoDraft(),
      repos: [
        scannedWorkspaceRepo('apps/web'),
        scannedWorkspaceRepo('APPS/WEB/inner'),
        scannedWorkspaceRepo('.Git/hooks'),
        scannedWorkspaceRepo('.WORKSPACE'),
        scannedWorkspaceRepo('Agents.md'),
        {
          ...scannedWorkspaceRepo('tok'),
          clone: { url: 'https://ghp_abcdef@github.com/o/r', branch: null }
        },
        {
          ...scannedWorkspaceRepo('br'),
          clone: { url: 'https://github.com/o/r', branch: '--upload-pack=x' }
        }
      ],
      docs: {
        team: { repo: 'apps/web/docs', url: 'https://example.com/docs.git' },
        teamSource: 'clone-url',
        links: []
      },
      rules: {
        skipped: false,
        decisions: [],
        files: [
          { file: 'a.md', when: 'x', content: 'x' },
          { file: 'A.md', when: 'x', content: 'x' }
        ]
      }
    }
    const plan = buildWorkspaceSetupPlan(input(hostile))
    expect(plan.problems.map((problem) => problem.field)).toEqual([
      'repos.APPS/WEB/inner',
      'repos..Git/hooks',
      'repos..WORKSPACE',
      'repos.Agents.md',
      'repos.tok',
      'repos.br',
      'docs.team.repo',
      'rules.A.md'
    ])
    expect(plan.tasks.filter((task) => task.kind === 'clone')).toEqual([])
    // A local folder never schedules a clone.
    const local = buildWorkspaceSetupPlan(
      input({
        ...multiRepoDraft(),
        docs: { ...multiRepoDraft().docs, team: { folder: 'notes' }, teamSource: 'local-folder' }
      })
    )
    expect(local.tasks.map((task) => task.id)).not.toContain('clone-team-docs')
  })

  it('writes no rule file and blocks on no proposal while Rules is skipped, keeping proposals in the draft', () => {
    const draft = multiRepoDraft()
    const skipped = {
      ...draft,
      rules: {
        ...draft.rules,
        skipped: true,
        files: [...draft.rules.files, { file: 'bad/x.md', when: '', content: '' }]
      }
    }
    const plan = buildWorkspaceSetupPlan(input(skipped))
    expect(plan.tasks.filter((task) => task.op.type === 'rule-file')).toEqual([])
    expect(plan.problems).toEqual([])
    expect(plan.instructionsPreview).not.toContain('rules/code.md')
    expect(skipped.rules.files).toHaveLength(2)
  })

  it('requires at least one included repository and an added paste buffer in a multi-repo draft', () => {
    const draft = multiRepoDraft()
    const none = { ...draft, repos: draft.repos.map((repo) => ({ ...repo, included: false })) }
    expect(buildWorkspaceSetupPlan(input(none)).problems.map((p) => p.field)).toContain('repos')
    const pasted = { ...draft, pendingCloneUrls: 'https://example.com/acme/new.git' }
    expect(buildWorkspaceSetupPlan(input(pasted)).problems.map((p) => p.field)).toEqual([
      'repos.paste'
    ])
  })

  it('fails an occupied clone target on its row and reuses a matching finished clone', () => {
    const plan = buildWorkspaceSetupPlan(
      input(multiRepoDraft(), {
        facts: facts({
          clones: {
            api: { status: 'refused', reason: 'api is not empty and is not a clone.' },
            'team-docs': { status: 'reusable' }
          }
        })
      })
    )
    expect(plan.tasks.slice(0, 2).map((task) => [task.id, task.changed, task.error])).toEqual([
      ['clone:api', true, 'api is not empty and is not a clone.'],
      ['clone-team-docs', false, null]
    ])
  })

  it('keeps a repo in Orca’s .gitignore block when only that block ignores it (rescan after Apply)', () => {
    const first = buildWorkspaceSetupPlan(input(multiRepoDraft()))
    const gitignore = first.tasks.find((task) => task.id === 'gitignore')?.preview ?? null
    expect(gitignore).toContain('/apps/web/\n')
    // A rescan sees apps/web as ignored, but by Orca's own line.
    const rescanned: WorkspaceSetupDraft = {
      ...multiRepoDraft(),
      repos: multiRepoDraft().repos.map((repo) => ({ ...repo, ignoredByRoot: true }))
    }
    const again = buildWorkspaceSetupPlan(
      input(rescanned, {
        facts: facts({
          files: { ...facts().files, '.gitignore': { text: gitignore, problem: null } }
        })
      })
    )
    expect(again.tasks.find((task) => task.id === 'gitignore')).toMatchObject({
      changed: false,
      preview: gitignore
    })
  })

  it('counts a .personal-docs repository as done and switches a folder project on a Git root to Git', () => {
    const plan = buildWorkspaceSetupPlan(
      input(multiRepoDraft(), {
        facts: facts({
          git: { state: 'root', parentRoot: null, branch: 'main', remoteUrl: null, message: null },
          paths: { '.personal-docs': 'git-repo', '.workspace/setup': 'missing' }
        }),
        rootRegisteredAsGit: false
      })
    )
    expect(plan.tasks.find((task) => task.id === 'personal-docs')).toMatchObject({
      changed: false,
      error: null
    })
    expect(plan.tasks.find((task) => task.id === 'git-init')).toMatchObject({
      label: 'Switch the project to Git',
      skippable: false
    })
  })

  it('turns an inconclusive multi-repo draft into an applicable single-repo one when the member chooses it', () => {
    const single = switchDraftKind(multiRepoDraft(), 'single-repo')
    expect(single.repos.map((repo) => repo.path)).toEqual(['.'])
    expect(single.agent).toEqual(multiRepoDraft().agent)
    const plan = buildWorkspaceSetupPlan(
      input(single, {
        facts: facts({
          git: { state: 'root', parentRoot: null, branch: 'main', remoteUrl: null, message: null },
          exclude: { state: 'own', path: '/work/acme/.git/info/exclude', text: null }
        }),
        rootRegisteredAsGit: true
      })
    )
    expect(plan.problems).toEqual([])
  })

  it('keeps .gitignore and registration out of a role-only settings edit, and the block order on a new repo', () => {
    const saved = (roles: string[]): WorkspaceSetupDraft => ({
      ...createEmptyWorkspaceSetupDraft('multi-repo', { rootHasGit: true }),
      repos: ['api', 'web'].map((path) => ({
        ...scannedWorkspaceRepo(path),
        roles: path === 'api' ? roles : ['implementation'],
        ignoredByRoot: null,
        fromConfig: true
      }))
    })
    const gitignore = '# aurox:begin — managed by Aurox\n/web/\n/api/\n# aurox:end\n'
    const settingsFacts = facts({
      git: { state: 'root', parentRoot: null, branch: 'main', remoteUrl: null, message: null },
      files: {
        ...facts().files,
        '.gitignore': { text: gitignore, problem: null }
      },
      paths: { '.personal-docs': 'directory', '.workspace/setup': 'missing' },
      clones: {}
    })
    const settingsInput = (draft: WorkspaceSetupDraft): WorkspaceSetupPlanInput =>
      input(draft, {
        facts: settingsFacts,
        rootRegisteredAsGit: true,
        registeredRepoPaths: new Set(['web']),
        settingsScope: saved(['implementation'])
      })
    const changed = (plan: ReturnType<typeof buildWorkspaceSetupPlan>, id: string) =>
      plan.tasks.find((task) => task.id === id)?.changed

    const roleOnly = buildWorkspaceSetupPlan(settingsInput(saved(['reference'])))
    expect(changed(roleOnly, 'gitignore')).toBe(false)
    expect(changed(roleOnly, 'register-repos')).toBe(false)
    expect(changed(roleOnly, 'instructions')).toBe(true)

    const added = saved(['implementation'])
    added.repos.push({ ...scannedWorkspaceRepo('docs'), ignoredByRoot: false })
    const withRepo = buildWorkspaceSetupPlan(settingsInput(added))
    expect(withRepo.tasks.find((task) => task.id === 'gitignore')?.preview).toContain(
      '/web/\n/api/\n/docs/'
    )
  })

  it('excludes the team docs clone from a single repository’s Git before the clone runs', () => {
    const draft = createEmptyWorkspaceSetupDraft('single-repo')
    const plan = buildWorkspaceSetupPlan(
      input(
        {
          ...draft,
          docs: {
            ...draft.docs,
            team: { repo: 'api-docs', url: 'https://example.com/acme/api-docs.git' },
            teamSource: 'clone-url'
          }
        },
        {
          facts: facts({
            git: {
              state: 'root',
              parentRoot: null,
              branch: 'main',
              remoteUrl: null,
              message: null
            },
            exclude: { state: 'own', path: '/work/acme/.git/info/exclude', text: '# git\n' },
            clones: { 'api-docs': { status: 'absent' } }
          }),
          rootRegisteredAsGit: true
        }
      )
    )
    expect(plan.problems).toEqual([])
    const ids = plan.tasks.map((task) => task.id)
    expect(ids.indexOf('info-exclude')).toBeLessThan(ids.indexOf('clone-team-docs'))
    expect(plan.tasks.find((task) => task.id === 'info-exclude')?.op).toEqual({
      type: 'info-exclude',
      patterns: ['/.workspace/', '/.personal-docs/', '/api-docs/']
    })
    // The clone never runs unless the exclude row did.
    expect(plan.tasks.find((task) => task.id === 'clone-team-docs')?.needs).toEqual([
      'info-exclude'
    ])
  })

  it('clones each repository’s own docs once and keeps every clone out of the root’s Git', () => {
    const draft = multiRepoDraft()
    const [web, api] = draft.repos
    const docs = (repo: string) => ({ repo, url: `https://example.com/acme/${repo}.git` })
    const plan = buildWorkspaceSetupPlan(
      input(
        {
          ...draft,
          repos: [
            { ...web, docs: docs('web-docs') },
            // Same repository and folder as the whole-workspace docs: one clone serves both.
            { ...api, docs: { repo: 'team-docs', url: 'https://example.com/acme/docs.git' } }
          ]
        },
        {
          facts: facts({
            clones: {
              api: { status: 'absent' },
              'team-docs': { status: 'absent' },
              'web-docs': { status: 'absent' }
            }
          })
        }
      )
    )
    expect(plan.problems).toEqual([])
    expect(plan.tasks.filter((task) => task.kind === 'clone').map((task) => task.id)).toEqual([
      'clone:api',
      'clone-team-docs',
      'clone-team-docs:web-docs'
    ])
    expect(plan.tasks.find((task) => task.id === 'register-repos')?.op).toMatchObject({
      paths: ['apps/web', 'api', 'team-docs', 'web-docs']
    })
    expect(plan.tasks.find((task) => task.id === 'gitignore')?.preview).toContain('/web-docs/\n')
  })

  it('reports two docs entries cloning one folder from different repositories on the later entry', () => {
    const draft = multiRepoDraft()
    const plan = buildWorkspaceSetupPlan(
      input({
        ...draft,
        repos: [
          {
            ...draft.repos[0],
            docs: { repo: 'team-docs', url: 'https://example.com/acme/other.git' }
          },
          draft.repos[1]
        ]
      })
    )
    expect(plan.problems.map((problem) => problem.field)).toEqual(['docs.repos.apps/web.url'])
  })
})
