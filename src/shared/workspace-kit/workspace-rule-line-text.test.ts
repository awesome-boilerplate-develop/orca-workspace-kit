import { describe, expect, it } from 'vitest'
import { planRuleFileEdit } from './workspace-rule-file-splices'
import { writeWorkspaceRuleFile } from './workspace-rule-file'
import { ruleBulletLine, ruleLineSource } from './workspace-rule-line-text'
import { readRuleFile } from './workspace-rule-lines'
import { applyFileSplices } from './workspace-file-splices'

const HEAD = '---\nwhen: x\n---\n\n'

const TRICKY = [
  'Use bun (bun run <script>); never npm.',
  'Create a feature/<short-name> branch.',
  'Keep <!-- a note --> out of it',
  '<!-- starts with a comment',
  'ends with a comment start <!--',
  '<?php echo 1 ?> processing instruction',
  '<!DOCTYPE html> declaration',
  '<![CDATA[ raw ]]> data',
  '<pre>',
  '<div>block start',
  '<script>alert(1)</script>',
  '<style>',
  '# heading',
  '## Heading two',
  '> quote',
  '---',
  '***',
  '___',
  '- nested bullet',
  '* star bullet',
  '+ plus bullet',
  '1. numbered',
  '2) numbered paren',
  '```',
  '```js',
  '~~~',
  '[ ] task box',
  '[x] checked',
  '[label]: https://example.com/x',
  'see [docs] and ![img] and [^note]',
  '$$',
  '$$ x = 1 $$',
  '| a | b |',
  '    indented code',
  '\ttabbed',
  'trailing hard break  ',
  'trailing backslash\\',
  'two\nlines',
  'crlf\r\nlines',
  'lone\rcarriage',
  'unicode separator\u0085next',
  'nul\0byte',
  '=== setext',
  '<a href="x">link</a> and <br/> and <input type="text" disabled>',
  '\\<!-- already escaped',
  '\\\\<!-- escaped backslash then comment',
  '&lt;!-- entity',
  '`<!--` in a code span',
  '<https://example.com/auto>',
  '<user@example.com>'
]

function alphabetFuzz(count: number): string[] {
  const alphabet = [
    '<',
    '>',
    '!',
    '-',
    '#',
    '`',
    '[',
    ']',
    '(',
    ')',
    '*',
    '_',
    '\\',
    ' ',
    'a',
    '1',
    '.',
    ':',
    '|',
    '$',
    '~',
    '=',
    '&',
    '\n',
    '\t'
  ]
  let seed = 20260101
  const next = (): number => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed
  }
  return Array.from({ length: count }, () =>
    Array.from({ length: 1 + (next() % 12) }, () => alphabet[next() % alphabet.length]).join('')
  )
}

describe("Aurox's own rule text always reads back as one live rule line", () => {
  const all = [...TRICKY, ...alphabetFuzz(400)].filter((text) => ruleLineSource(text) !== '')

  it('never locks or hides a line it writes, next to plain bullets and in a created rule file', () => {
    for (const text of all) {
      const line = ruleBulletLine(text)
      const created = writeWorkspaceRuleFile(null, { when: 'x', content: `- a\n${line}\n- b\n` })
      expect(created.ok, JSON.stringify(text)).toBe(true)
      const read = created.ok ? readRuleFile(created.text) : null
      expect(read?.locked, JSON.stringify(text)).toEqual([])
      expect(
        read?.rules.map((rule) => rule.raw),
        JSON.stringify(text)
      ).toEqual(['- a', line, '- b'])
    }
  })

  it('adds, edits and removes such a line on a rerun', () => {
    for (const text of all) {
      const base = `${HEAD}- keep\n- old\n`
      const old = readRuleFile(base)?.rules[1]
      if (!old) {
        throw new Error('no old rule')
      }
      const plan = planRuleFileEdit(
        base,
        [{ start: old.start, end: old.end, was: old.raw, text }],
        [ruleBulletLine(`${text} added`)]
      )
      expect(plan.ok, JSON.stringify(text)).toBe(true)
      const written = plan.ok ? (applyFileSplices(base, plan.add) ?? '') : ''
      const read = readRuleFile(written)
      expect(read?.locked, JSON.stringify(text)).toEqual([])
      expect(read?.rules, JSON.stringify(text)).toHaveLength(3)
    }
  })

  it('keeps plain tags and placeholders exactly as typed, and escapes only what would hide a line', () => {
    expect(ruleLineSource('Use bun (bun run <script>); never npm.')).toBe(
      'Use bun (bun run <script>); never npm.'
    )
    expect(ruleLineSource('Keep <!-- note --> out')).toBe('Keep \\<!-- note --> out')
    expect(ruleLineSource('# heading')).toBe('\\# heading')
    expect(ruleLineSource('1. numbered')).toBe('1\\. numbered')
    expect(ruleLineSource('two\nlines  ')).toBe('two lines')
    expect(ruleLineSource('Keep it \\<!-- escaped')).toBe('Keep it \\<!-- escaped')
  })

  it('is stable: a line it wrote is not changed when it is written again', () => {
    for (const text of all) {
      const once = ruleLineSource(text)
      expect(ruleLineSource(once), JSON.stringify(text)).toBe(once)
    }
  })

  it('still refuses a file whose own content is not safe to add to', () => {
    const open = `${HEAD}- a\n\`\`\`\nunclosed\n`
    expect(writeWorkspaceRuleFile(open, { when: 'x', content: '- c\n', addLines: true })).toEqual({
      ok: false,
      error: 'unterminated-markdown'
    })
  })
})
