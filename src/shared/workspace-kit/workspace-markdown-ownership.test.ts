import { describe, expect, it } from 'vitest'
import { instructionRuleLines } from './workspace-instructions-blocks'
import { holdsLiveRule } from './workspace-live-rule-requirement'
import { readRuleFile } from './workspace-rule-lines'
import { writeWorkspaceInstructions } from './workspace-instructions'
import { savedRulesNotice } from '../workflow/workspace-setup-saved-rule-rows'

const CONFIG = {
  schemaVersion: 1 as const,
  kind: 'multi-repo' as const,
  docs: { team: null },
  workSource: null,
  defaultAgent: 'inherit',
  roles: [],
  repos: []
}

function instructions(lines: string[]): string {
  const written = writeWorkspaceInstructions(null, { config: CONFIG, generatedLines: lines })
  if (!written.ok) {
    throw new Error(written.error)
  }
  return written.text
}

const BEGIN_RE = /^<!-- aurox:begin.*-->$/m
const END = '<!-- aurox:end — your own notes go below this line -->'

describe('Markdown the preview shows as one piece is one piece to the rule reader', () => {
  const lines = ['', '## Every task', '', '- Example', '']

  it('reads a bullet of the generated block as a rule', () => {
    const text = instructions(lines)
    expect(instructionRuleLines(text)?.always.map((rule) => rule.text)).toEqual(['Example'])
    expect(holdsLiveRule(text, 'always', 'Example')).toBe(true)
  })

  it('does not read a block whose markers sit inside a raw HTML block as the member file', () => {
    const plain = instructions(lines)
    const begin = BEGIN_RE.exec(plain)?.[0] ?? ''
    const wrapped = plain.replace(begin, `<pre>\n${begin}`).replace(END, `${END}\n</pre>`)
    expect(wrapped).toContain('<pre>')
    expect(instructionRuleLines(wrapped)).toBeNull()
    expect(holdsLiveRule(wrapped, 'always', 'Example')).toBe(false)
    expect(savedRulesNotice({ instructionsText: wrapped, ruleFiles: [] }, false)).toEqual([
      expect.objectContaining({ file: 'instructions.md', reason: 'unreadable' })
    ])
  })

  it('locks a bullet whose link label is defined after the end marker', () => {
    const text = `${instructions(['', '## Every task', '', '- Read [Guide]', ''])}\n[Guide]: ../GUIDE.md\n`
    const found = instructionRuleLines(text)
    expect(found?.always).toEqual([])
    expect(found?.lockedAlways).toEqual([expect.objectContaining({ text: 'Read [Guide]' })])
    expect(holdsLiveRule(text, 'always', 'Read [Guide]')).toBe(false)
  })

  it('treats display math as one opaque block, never as rule lines', () => {
    const text = '---\nwhen: Notes\n---\n\n$$\n\n- Example\n\n$$\n'
    expect(readRuleFile(text)?.rules).toEqual([])
    expect(holdsLiveRule(text, 'rule', 'Example')).toBe(false)
  })

  it('reports offsets into the original text when the file starts with a BOM', () => {
    const text = '\uFEFF---\nwhen: Notes\n---\n\n- Example\n'
    const rule = readRuleFile(text)?.rules[0]
    expect(rule && text.slice(rule.start, rule.end)).toBe('- Example')
    expect(readRuleFile(text)?.locked).toEqual([])
  })
})
