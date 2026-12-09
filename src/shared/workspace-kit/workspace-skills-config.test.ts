import { describe, expect, it } from 'vitest'
import { renderWorkspaceInstructionsBody } from './workspace-instructions-body'
import type { WorkspaceInstructionsConfig } from './workspace-instructions-config'
import { readWorkspaceInstructions, writeWorkspaceInstructions } from './workspace-instructions'
import { workspaceGitignoreBlock } from './workspace-managed-blocks'

const HAND_EDITED = [
  '---',
  'schemaVersion: 1',
  'kind:   multi-repo     # hand comment',
  'workSource: null',
  'repos:',
  '- path: Shell   # main app',
  '  roles: []',
  '- path: Api',
  '  roles: []',
  'futureKey: keep me',
  '---',
  ''
].join('\n')

function read(text: string): WorkspaceInstructionsConfig {
  const result = readWorkspaceInstructions(text)
  if (!result.ok) {
    throw new Error(`${result.error}: ${result.detail}`)
  }
  return result.config
}

function save(text: string | null, config: WorkspaceInstructionsConfig): string {
  const body = renderWorkspaceInstructionsBody({
    workspaceName: 'A1H',
    config,
    rules: [],
    docLinks: []
  })
  const result = writeWorkspaceInstructions(text, { config, generatedLines: body })
  if (!result.ok) {
    throw new Error(`${result.error}: ${result.detail}`)
  }
  return result.text
}

describe('skills in the instructions file', () => {
  it('writes skills and prefixes, keeps hand edits, reads them back, and a second save changes nothing', () => {
    const base = read(HAND_EDITED)
    const config: WorkspaceInstructionsConfig = {
      ...base,
      repos: base.repos.map((repo, index) => ({
        ...repo,
        skillPrefix: index === 0 ? 'shell' : 'api'
      })),
      skills: {
        copied: [{ kind: 'skill', name: 'review', from: 'Shell' }],
        linked: [{ kind: 'agent', name: 'planner', repo: 'Api', mode: 'link' }]
      }
    }
    const first = save(HAND_EDITED, config)
    expect(first).toContain('# hand comment')
    expect(first).toContain('futureKey: keep me')
    expect(first).toContain('## Skills and subagents')
    const back = read(first)
    expect(back.skills).toEqual(config.skills)
    expect(back.repos.map((repo) => repo.skillPrefix)).toEqual(['shell', 'api'])
    expect(save(first, back)).toBe(first)
  })

  it('skills null and absent both render no section, and an empty list drops it', () => {
    const base = read(HAND_EDITED)
    const skipped = save(HAND_EDITED, { ...base, skills: null })
    expect(skipped).not.toContain('## Skills and subagents')
    expect(read(skipped).skills ?? null).toBeNull()
    const empty = save(HAND_EDITED, { ...base, skills: { copied: [], linked: [] } })
    expect(empty).not.toContain('## Skills and subagents')
  })

  it('the ignore block lists one skills and one agents line per prefix', () => {
    const block = workspaceGitignoreBlock(['Shell'], ['shell', 'api']).lines.join('\n')
    expect(block).toContain('.claude/skills/shell-*')
    expect(block).toContain('.claude/agents/api-*.md')
  })
})
