import { describe, expect, it } from 'vitest'
import type { ClaudeMemoryFile } from './claude-agents-import'
import { checkClaudeAgentsImport } from './claude-agents-import'
import { upsertMarkedBlock } from './marked-block'
import { agentsMdBlock, claudeAgentsImportBlock } from './workspace-managed-blocks'

function withBlock(text: string, spec = claudeAgentsImportBlock()): string {
  const result = upsertMarkedBlock(text, spec)
  return result.ok ? result.text : ''
}

const MENTIONS_ONLY = [
  'Do not write `@AGENTS.md` here.',
  '```md',
  '@AGENTS.md',
  '```',
  '<!-- @AGENTS.md -->',
  'email me@AGENTS.md.example'
].join('\n')

const root = (
  content: string,
  fileName: ClaudeMemoryFile['fileName'] = 'CLAUDE.md',
  resolvesToAgentsMd = false
): ClaudeMemoryFile => ({ fileName, location: 'root', resolvesToAgentsMd, content })
const parent = (content: string): ClaudeMemoryFile => ({
  fileName: 'CLAUDE.md',
  location: 'parent',
  resolvesToAgentsMd: false,
  content
})

describe('Claude AGENTS.md import check', () => {
  it.each([
    ['a root import', [root('@RTK.md\n@AGENTS.md\n')], { status: 'imports-agents-md' }],
    [
      'a root ./ import',
      [root('See @./AGENTS.md for rules', 'CLAUDE.local.md')],
      { status: 'imports-agents-md' }
    ],
    [
      'the applied Orca import block',
      [root(withBlock('# Team\n'))],
      { status: 'imports-agents-md' }
    ],
    [
      'a CLAUDE.md symlinked to AGENTS.md before AGENTS.md has its block',
      [root('# Team\n', 'CLAUDE.md', true)],
      { status: 'imports-agents-md' }
    ],
    [
      'a file that already carries the AGENTS.md block',
      [root(withBlock('# Team\n', agentsMdBlock()))],
      { status: 'imports-agents-md' }
    ],
    [
      'mentions only in code or comments',
      [root(MENTIONS_ONLY)],
      { status: 'needs-import', target: 'CLAUDE.md' }
    ],
    [
      'a parent import, which resolves to the parent AGENTS.md',
      [root('# Team\n'), parent('@AGENTS.md\n')],
      { status: 'needs-import', target: 'CLAUDE.md' }
    ],
    [
      'only a root CLAUDE.local.md',
      [root('', 'CLAUDE.local.md'), parent('')],
      { status: 'needs-import', target: 'CLAUDE.local.md' }
    ],
    ['only parent files', [parent('@AGENTS.md\n')], { status: 'parent-only' }]
  ])('%s', (_name, files, expected) => {
    expect(checkClaudeAgentsImport(files)).toEqual(expected)
  })
})
