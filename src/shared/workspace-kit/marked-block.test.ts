import { describe, expect, it } from 'vitest'
import type { MarkedBlockSpec } from './marked-block'
import { upsertMarkedBlock } from './marked-block'
import {
  agentsMdBlock,
  claudeAgentsImportBlock,
  localExcludeBlock,
  workspaceGitignoreBlock
} from './workspace-managed-blocks'

function upsert(text: string | null, spec: MarkedBlockSpec = agentsMdBlock()): string {
  const result = upsertMarkedBlock(text, spec)
  if (!result.ok) {
    throw new Error(result.error)
  }
  return result.text
}

const AGENTS_BLOCK = [
  '<!-- orca-workspace:begin — managed by Orca -->',
  '',
  "**Before doing anything else:** if `.workspace/instructions.md` exists, read it first. It lists this workspace's repositories, rules and personal docs, and its rules override general habits.",
  '<!-- orca-workspace:end -->'
].join('\n')

describe('marked block', () => {
  it('writes the exact AGENTS.md block at the top of a new file', () => {
    expect(upsert(null)).toBe(`${AGENTS_BLOCK}\n`)
  })

  it.each([
    ['AGENTS.md, CRLF, no final newline', '# Team\r\n\r\nUse tabs.\r\nlast line', agentsMdBlock()],
    ['CLAUDE.md with a BOM', '﻿# Claude\n\nRead the docs.\n', claudeAgentsImportBlock()],
    ['.gitignore, no final newline', 'node_modules/\n*.log', workspaceGitignoreBlock(['app'])],
    ['.git/info/exclude', '# git ls-files --others\n', localExcludeBlock()]
  ])('%s: a second run changes nothing and the original text is kept', (_name, original, spec) => {
    const once = upsert(original, spec)
    expect(upsert(once, spec)).toBe(once)
    expect(once.match(/orca-workspace:begin/g)).toHaveLength(1)
    if (spec.placement === 'top') {
      expect(once.startsWith('﻿')).toBe(original.startsWith('﻿'))
      expect(once.endsWith(original.replace(/^﻿/, ''))).toBe(true)
    } else {
      expect(once.startsWith(original)).toBe(true)
    }
  })

  it('inserts a top block after YAML frontmatter, not above it', () => {
    expect(upsert('---\r\ntitle: x\r\n---\r\nBody')).toBe(
      `---\r\ntitle: x\r\n---\r\n\r\n${AGENTS_BLOCK.replace(/\n/g, '\r\n')}\r\n\r\nBody`
    )
  })

  it('updates only the inner lines, keeping marker bytes, indentation and the text around them', () => {
    const before =
      'a\r\n  # orca-workspace:begin — managed by Orca  \r\n/old/\r\n\t# orca-workspace:end\r\nb'
    expect(upsert(before, localExcludeBlock())).toBe(
      'a\r\n  # orca-workspace:begin — managed by Orca  \r\n/.workspace/\r\n/.personal-docs/\r\n\t# orca-workspace:end\r\nb'
    )
  })

  it('ignores markers inside code fences, inside other text, or with another label', () => {
    const original = [
      '# Team',
      '```md',
      '``` text after backticks does not close the fence',
      '<!-- orca-workspace:begin — managed by Orca -->',
      'example',
      '<!-- orca-workspace:end -->',
      '```',
      'Quote: <!-- orca-workspace:begin — managed by Orca --> inline',
      '<!-- orca-workspace:begin — generated from the settings above -->',
      'other block',
      '<!-- orca-workspace:end -->',
      ''
    ].join('\n')
    expect(upsert(original)).toBe(`${AGENTS_BLOCK}\n\n${original}`)
  })

  it('collapses a byte-identical copy and refuses to touch a differing one', () => {
    const block = upsert(null)
    expect(upsert(`${block}\nnotes\n${block}tail\n`)).toBe(`${block}\nnotes\ntail\n`)
    const differing = `${block}\nnotes\n${block.replace('Before', 'After')}`
    expect(upsertMarkedBlock(differing, agentsMdBlock())).toEqual({
      ok: false,
      error: 'duplicate-block'
    })
  })

  it('refuses an unterminated block and content that contains a marker', () => {
    const unterminated = '# orca-workspace:begin — managed by Orca\n/x/\n'
    expect(upsertMarkedBlock(unterminated, localExcludeBlock())).toEqual({
      ok: false,
      error: 'unterminated-block'
    })
    const spec = { ...localExcludeBlock(), lines: ['# orca-workspace:end'] }
    expect(upsertMarkedBlock('', spec)).toEqual({ ok: false, error: 'marker-in-content' })
  })

  it('escapes glob characters in repo names and rejects escaping repo paths', () => {
    expect(workspaceGitignoreBlock(['a[1]*?']).lines[0]).toBe('/a\\[1\\]\\*\\?/')
    expect(() => workspaceGitignoreBlock(['../outside'])).toThrow(/Unsafe workspace path/)
  })
})
