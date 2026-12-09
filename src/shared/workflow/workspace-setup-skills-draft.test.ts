import { describe, expect, it } from 'vitest'
import { skillsDraftSchema } from './workspace-setup-skills-schema'
import { proposeSkillDecisions, skillsConfigParts } from './workspace-setup-skills-draft'
import type { WorkspaceSetupSkillFound } from './workspace-setup-skills-types'

const found = (repo: string): WorkspaceSetupSkillFound => ({
  repo,
  kind: 'skill',
  name: 'deploy',
  agentName: null,
  signature: 'same-hash',
  changedMs: 1,
  files: 1,
  bytes: 10,
  installed: false,
  secret: null,
  problem: null
})

describe('skills default proposal', () => {
  it('links an item with identical content in every repo that holds it, copying nothing', () => {
    const decisions = proposeSkillDecisions([found('api'), found('web')], [], null)
    expect(decisions).toEqual([
      { kind: 'skill', name: 'deploy', type: 'repo-specific', repos: ['api', 'web'] }
    ])
    const { skills } = skillsConfigParts(
      'multi-repo',
      { skipped: false, decisions, prefixes: { api: 'api', web: 'web' } },
      new Set(['api', 'web'])
    )
    expect(skills).toEqual({
      copied: [],
      linked: [
        { kind: 'skill', name: 'deploy', repo: 'api' },
        { kind: 'skill', name: 'deploy', repo: 'web' }
      ]
    })
  })

  it('reads a stored duplicate type as shared and keeps its source repo', () => {
    const parsed = skillsDraftSchema().parse({
      skipped: false,
      decisions: [
        { kind: 'skill', name: 'deploy', type: 'duplicate', repos: ['api', 'web'], from: 'web' }
      ],
      prefixes: {}
    })
    expect(parsed?.decisions[0]).toMatchObject({ type: 'shared', from: 'web' })
  })
})
