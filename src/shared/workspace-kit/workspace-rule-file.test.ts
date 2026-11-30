import { describe, expect, it } from 'vitest'
import { readWorkspaceRuleFile, writeWorkspaceRuleFile } from './workspace-rule-file'

const SPEC_EXAMPLE = [
  '---',
  'when: When writing or reviewing code: English comments and names, Material classes',
  'owner:   me    # keep this comment',
  'tags: [ a,  b ]',
  '---',
  '',
  'Use English names.',
  'No final newline'
].join('\r\n')

describe('workspace rule file', () => {
  it('reads the spec example, whose when line is not valid YAML', () => {
    expect(readWorkspaceRuleFile(SPEC_EXAMPLE)).toEqual({
      ok: true,
      when: 'When writing or reviewing code: English comments and names, Material classes',
      content: 'Use English names.\r\nNo final newline'
    })
  })

  it('writes back unchanged bytes, and a new when changes only that line', () => {
    const parsed = readWorkspaceRuleFile(SPEC_EXAMPLE)
    if (!parsed.ok) {
      throw new Error(parsed.error)
    }
    expect(writeWorkspaceRuleFile(SPEC_EXAMPLE, parsed)).toEqual({ ok: true, text: SPEC_EXAMPLE })
    const spaced = SPEC_EXAMPLE.replace('Material classes', 'Material  classes')
    const spacedRule = readWorkspaceRuleFile(spaced)
    expect(spacedRule.ok && writeWorkspaceRuleFile(spaced, spacedRule)).toEqual({
      ok: true,
      text: spaced
    })
    expect(
      writeWorkspaceRuleFile(SPEC_EXAMPLE, { ...parsed, when: 'When reviewing: code' })
    ).toEqual({
      ok: true,
      text: SPEC_EXAMPLE.replace(/^when: [^\r]*/m, 'when: "When reviewing: code"')
    })
  })

  it.each([
    ['an inline comment', 'when: old # keep\nowner: me\n', 'when: new # keep\nowner: me\n'],
    ['the `when :` spelling', 'when :   old\n', 'when :   new\n'],
    ['a quoted key', '"when": old\n', '"when": new\n'],
    [
      'a block scalar with a blank line',
      'when: |\n  line one\n\n  line two\nowner: me\n',
      'when: new\nowner: me\n'
    ],
    [
      'a block scalar header comment',
      'when: |  # keep\n  old\nowner: me\n',
      'when: new  # keep\nowner: me\n'
    ]
  ])('replaces only the when value with %s', (_name, yaml, expected) => {
    const result = writeWorkspaceRuleFile(`---\n${yaml}---\n\nbody`, {
      when: 'new',
      content: 'body'
    })
    expect(result).toEqual({ ok: true, text: `---\n${expected}---\n\nbody` })
  })

  it.each([
    ['an unfinished when sequence', 'when: [a, b\n'],
    ['a multi-line value after an unquoted colon', 'when: a: b\n  more\n'],
    ['other malformed YAML next to a plain when', 'when: plain\nowner: [x\n'],
    ['other malformed YAML next to a spec-style when', 'when: a: b\nowner: [x\n']
  ])('refuses %s as invalid-yaml on read and write', (_name, yaml) => {
    const text = `---\n${yaml}---\n\nbody`
    expect(readWorkspaceRuleFile(text)).toEqual({ ok: false, error: 'invalid-yaml' })
    expect(writeWorkspaceRuleFile(text, { when: 'new', content: 'body' })).toEqual({
      ok: false,
      error: 'invalid-yaml'
    })
  })

  it('refuses files without frontmatter or without when instead of rebuilding them', () => {
    const rule = { when: 'x', content: 'y' }
    expect(writeWorkspaceRuleFile('Just my notes\n', rule)).toEqual({
      ok: false,
      error: 'missing-frontmatter'
    })
    expect(writeWorkspaceRuleFile('---\nowner: me\nno closing fence\n', rule)).toEqual({
      ok: false,
      error: 'missing-frontmatter'
    })
    expect(writeWorkspaceRuleFile('---\nowner: me\n---\nbody', rule)).toEqual({
      ok: false,
      error: 'missing-when'
    })
    expect(writeWorkspaceRuleFile(null, { when: ' ', content: 'y' })).toEqual({
      ok: false,
      error: 'missing-when'
    })
  })

  it('creates a file that reads back to the same rule', () => {
    const rule = { when: 'When adding a migration: never edit', content: 'Applied ones stay.\n' }
    const created = writeWorkspaceRuleFile(null, rule)
    expect(created).toEqual({
      ok: true,
      text: '---\nwhen: "When adding a migration: never edit"\n---\n\nApplied ones stay.\n'
    })
    expect(created.ok && readWorkspaceRuleFile(created.text)).toEqual({ ok: true, ...rule })
  })
})
