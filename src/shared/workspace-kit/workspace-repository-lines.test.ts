import { describe, expect, it } from 'vitest'
import { readWorkspaceInstructions, writeWorkspaceInstructions } from './workspace-instructions'
import {
  agentsMdReposInSavedText,
  generatedSections,
  withSavedKnowledgeWording,
  withSavedRepositoryWording
} from './workspace-instructions-blocks'
import { CLONE_INTRO_LINE, renderWorkspaceInstructionsBody } from './workspace-instructions-body'
import type { WorkspaceInstructionsConfig } from './workspace-instructions-config'
import { applyFileSplices } from './workspace-file-splices'
import { planInstructionsEdit } from './workspace-instructions-splices'
import { createSetupPlanSchema } from './setup-plan-schema'

const REMOTE = 'https://github.com/org/api.git'

function config(repos: WorkspaceInstructionsConfig['repos']): WorkspaceInstructionsConfig {
  return {
    schemaVersion: 1,
    kind: 'multi-repo',
    docs: { team: null },
    workSource: null,
    defaultAgent: 'inherit',
    roles: ['implementation', 'reference'],
    repos
  }
}

function render(cfg: WorkspaceInstructionsConfig, agentsMdRepos: string[] = []): string[] {
  return renderWorkspaceInstructionsBody({
    workspaceName: 'multi-repo',
    config: cfg,
    rules: [],
    docLinks: [],
    agentsMdRepos
  })
}

describe('the H3 repository entry', () => {
  it('is written as the pattern says and its facts read back from the frontmatter', () => {
    const cfg = config([
      {
        path: 'api',
        roles: ['implementation'],
        what: 'Booking REST API for the clinic apps',
        stack: 'NestJS, PostgreSQL',
        remote: REMOTE,
        docs: { folder: 'api-docs' }
      },
      { path: 'docs', roles: ['reference'], remote: 'git@github.com:org/docs.git' },
      { path: 'scripts', roles: ['implementation', 'reference'], what: 'Release scripts' }
    ])
    const lines = render(cfg, ['api', 'scripts'])
    expect(generatedSections(lines).repositories).toEqual([
      '## Repositories',
      '',
      'If a folder is missing, clone its Remote into that path from the workspace root.',
      '',
      '- **api**: Booking REST API for the clinic apps',
      `  - Path: [api/](../api) · Role: implementation · Stack: NestJS, PostgreSQL · Repo knowledge: [api-docs](../api-docs) · Remote: ${REMOTE}`,
      '  - Read its `AGENTS.md` first.',
      '- **docs**',
      '  - Path: [docs/](../docs) · Role: reference · Remote: git@github.com:org/docs.git',
      '- **scripts**: Release scripts',
      '  - Path: [scripts/](../scripts) · Role: implementation, reference',
      '  - Read its `AGENTS.md` first.',
      ''
    ])
    const written = writeWorkspaceInstructions(null, { config: cfg, generatedLines: lines })
    if (!written.ok) {
      throw new Error(written.error)
    }
    const read = readWorkspaceInstructions(written.text)
    if (!read.ok) {
      throw new Error(read.error)
    }
    expect(read.config.repos).toEqual(cfg.repos)
    expect(agentsMdReposInSavedText(written.text, read.config.repos)).toEqual(['api', 'scripts'])
  })

  it('has no clone sentence when no repository has a remote', () => {
    const lines = render(config([{ path: 'scripts', roles: ['reference'] }]))
    expect(generatedSections(lines).repositories).toEqual([
      '## Repositories',
      '',
      '- **scripts**',
      '  - Path: [scripts/](../scripts) · Role: reference',
      ''
    ])
  })

  const OLDER_FORMATS: Record<string, (agents: boolean) => string[] | null> = {
    'pre-H3': (agents) => (agents ? null : ['- `api` — implementation']),
    'one-line H3': (agents) => [
      `- \`api\` (The API): ../api — implementation. Clone from ${REMOTE} if missing.${agents ? ' Read its AGENTS.md first.' : ''}`
    ],
    'Missing? sub-bullet': (agents) => [
      '- **api**: The API',
      '  - Path: [api/](../api) · Role: implementation',
      `  - Missing? From the workspace root: \`git clone ${REMOTE} api\``,
      ...(agents ? ['  - Read its `AGENTS.md` first.'] : [])
    ]
  }

  for (const [name, oldLines] of Object.entries(OLDER_FORMATS)) {
    for (const agents of [false, true]) {
      const saved = oldLines(agents)
      if (saved === null) {
        continue
      }
      it(`rewrites a block saved in the ${name} format${agents ? ' with AGENTS.md' : ''} once, without calling it hand-edited`, () => {
        const old = config([
          name === 'pre-H3'
            ? { path: 'api', roles: ['implementation'] }
            : { path: 'api', roles: ['implementation'], what: 'The API', remote: REMOTE }
        ])
        const next = config([
          {
            path: 'api',
            roles: ['implementation'],
            what: 'The API',
            stack: 'NestJS',
            remote: REMOTE
          }
        ])
        const withoutIntro = render(old, agents ? ['api'] : [])
          .join('\n')
          .replace(`${CLONE_INTRO_LINE}\n\n`, '')
          .split('\n')
        const savedFile = writeWorkspaceInstructions(null, {
          config: old,
          generatedLines: withoutIntro.flatMap((line) =>
            line.startsWith('- **api**') ? saved : line.startsWith('  - ') ? [] : [line]
          )
        })
        if (!savedFile.ok) {
          throw new Error(savedFile.error)
        }
        const plan = (text: string) =>
          planInstructionsEdit({
            text,
            config: next,
            rows: [],
            alwaysAdds: [],
            docAdds: [],
            before: generatedSections(
              withSavedRepositoryWording(
                render(old, agentsMdReposInSavedText(text, old.repos)),
                text,
                old.repos
              )
            ),
            after: generatedSections(render(next, agents ? ['api'] : [])),
            final: generatedSections(render(next, agents ? ['api'] : []))
          })
        const accepted = plan(savedFile.text)
        expect(accepted.ok).toBe(true)
        if (!accepted.ok) {
          return
        }
        const rewritten = applyFileSplices(savedFile.text, accepted.add) ?? ''
        expect(rewritten).toContain(
          `${CLONE_INTRO_LINE}\n\n- **api**: The API\n  - Path: [api/](../api) · Role: implementation · Stack: NestJS · Remote: ${REMOTE}\n`
        )
        expect(rewritten).not.toContain('Missing?')
        expect(rewritten).not.toContain('- `api`')
        expect(plan(savedFile.text.replace(saved[0], `${saved[0]} (my own words)`)).ok).toBe(false)
      })
    }
  }
})

describe('a block saved before both the H3 and the knowledge rename', () => {
  it('is rewritten once, and still refused when hand-edited', () => {
    const withDocs = (repo: WorkspaceInstructionsConfig['repos'][number]) => ({
      ...config([{ ...repo, docs: { folder: 'api-docs' } }]),
      docs: { team: { folder: 'team-docs' } }
    })
    const old = withDocs({ path: 'api', roles: ['implementation'] })
    const next = withDocs({ path: 'api', roles: ['implementation'], what: 'The API' })
    const oldLine = '- `api` — implementation · team docs: [api-docs](../api-docs)'
    const savedFile = writeWorkspaceInstructions(null, {
      config: old,
      generatedLines: render(old).flatMap((line) =>
        line.startsWith('- **api**')
          ? [oldLine]
          : line.startsWith('  - ')
            ? []
            : [line.replace('Team knowledge:', 'Team docs:')]
      )
    })
    if (!savedFile.ok) {
      throw new Error(savedFile.error)
    }
    const plan = (text: string) =>
      planInstructionsEdit({
        text,
        config: next,
        rows: [],
        alwaysAdds: [],
        docAdds: [],
        before: generatedSections(
          withSavedKnowledgeWording(withSavedRepositoryWording(render(old), text, old.repos), text)
        ),
        after: generatedSections(render(next)),
        final: generatedSections(render(next))
      })
    const accepted = plan(savedFile.text)
    expect(accepted.ok).toBe(true)
    if (!accepted.ok) {
      return
    }
    const rewritten = applyFileSplices(savedFile.text, accepted.add) ?? ''
    expect(rewritten).toContain(
      '- **api**: The API\n  - Path: [api/](../api) · Role: implementation · Repo knowledge: [api-docs](../api-docs)'
    )
    expect(rewritten).toContain('Team knowledge: [team-docs](../team-docs)')
    expect(rewritten).not.toMatch(/team docs/i)
    expect(plan(savedFile.text.replace(oldLine, `${oldLine} (my own words)`)).ok).toBe(false)
  })
})

describe('the setup plan `what` and `stack`', () => {
  const plan = (what: unknown, stack?: unknown) =>
    createSetupPlanSchema().safeParse({
      schemaVersion: 1,
      kind: 'setup-plan',
      repos: [
        {
          path: 'api',
          source: 'existing',
          roles: ['implementation'],
          why: 'It is the API',
          what,
          ...(stack === undefined ? {} : { stack })
        }
      ]
    })

  it('takes one line of up to 100 characters and refuses a longer or multi-line one', () => {
    expect(plan('Booking REST API').success).toBe(true)
    expect(plan('x'.repeat(100)).success).toBe(true)
    expect(plan('x'.repeat(101)).success).toBe(false)
    expect(plan('Booking API\nNestJS').success).toBe(false)
    expect(plan('Booking API', 'NestJS, PostgreSQL').success).toBe(true)
    expect(plan('Booking API', 'x'.repeat(61)).success).toBe(false)
    expect(plan('Booking API', 'NestJS\nPostgreSQL').success).toBe(false)
  })
})
