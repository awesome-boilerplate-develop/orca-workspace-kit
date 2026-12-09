import { describe, expect, it } from 'vitest'
import { readWorkspaceInstructions, writeWorkspaceInstructions } from './workspace-instructions'
import {
  agentsMdReposInSavedText,
  generatedSections,
  withSavedRepositoryWording
} from './workspace-instructions-blocks'
import { renderWorkspaceInstructionsBody } from './workspace-instructions-body'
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

describe('the H3 repository line', () => {
  it('is written as the pattern says and its facts read back from the frontmatter', () => {
    const cfg = config([
      { path: 'api', roles: ['implementation'], what: 'Booking REST API (NestJS)', remote: REMOTE },
      { path: 'docs', roles: ['reference'], remote: 'git@github.com:org/docs.git' },
      { path: 'scripts', roles: ['implementation', 'reference'] }
    ])
    const lines = render(cfg, ['api', 'scripts'])
    expect(generatedSections(lines).repositories).toEqual([
      '## Repositories',
      '',
      `- \`api\` (Booking REST API (NestJS)): ../api — implementation. Clone from ${REMOTE} if missing. Read its AGENTS.md first.`,
      '- `docs`: ../docs — reference. Clone from git@github.com:org/docs.git if missing.',
      '- `scripts`: ../scripts — implementation, reference. Read its AGENTS.md first.',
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

  it('rewrites a block saved with the older line once, without calling it hand-edited', () => {
    const old = config([{ path: 'api', roles: ['implementation'] }])
    const next = config([
      { path: 'api', roles: ['implementation'], what: 'The API', remote: REMOTE }
    ])
    const oldLine = '- `api` — implementation'
    const saved = writeWorkspaceInstructions(null, {
      config: old,
      generatedLines: render(old).map((line) => (line.startsWith('- `api`') ? oldLine : line))
    })
    if (!saved.ok) {
      throw new Error(saved.error)
    }
    const plan = (text: string) =>
      planInstructionsEdit({
        text,
        config: next,
        rows: [],
        alwaysAdds: [],
        docAdds: [],
        before: generatedSections(withSavedRepositoryWording(render(old), text, old.repos)),
        after: generatedSections(render(next)),
        final: generatedSections(render(next))
      })
    const accepted = plan(saved.text)
    expect(accepted.ok).toBe(true)
    if (!accepted.ok) {
      return
    }
    const rewritten = applyFileSplices(saved.text, accepted.add) ?? ''
    expect(rewritten).toContain(
      `- \`api\` (The API): ../api — implementation. Clone from ${REMOTE} if missing.`
    )
    expect(rewritten).not.toContain(`${oldLine}\n`)
    expect(plan(saved.text.replace(oldLine, `${oldLine} (my own words)`)).ok).toBe(false)
  })
})

describe('the setup plan `what`', () => {
  const plan = (what: unknown) =>
    createSetupPlanSchema().safeParse({
      schemaVersion: 1,
      kind: 'setup-plan',
      repos: [
        { path: 'api', source: 'existing', roles: ['implementation'], why: 'It is the API', what }
      ]
    })

  it('takes one line of up to 100 characters and refuses a longer or multi-line one', () => {
    expect(plan('Booking REST API').success).toBe(true)
    expect(plan('x'.repeat(100)).success).toBe(true)
    expect(plan('x'.repeat(101)).success).toBe(false)
    expect(plan('Booking API\nNestJS').success).toBe(false)
  })
})
