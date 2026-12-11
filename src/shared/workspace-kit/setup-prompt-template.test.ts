import { describe, expect, it } from 'vitest'
import { renderSetupPromptTemplate } from './setup-prompt-template'
import { SETUP_PROMPT_PARTIALS, SETUP_PROMPT_TEMPLATES } from './setup-prompt-registry'

describe('renderSetupPromptTemplate', () => {
  it('inserts a value that contains placeholders as it is', () => {
    expect(renderSetupPromptTemplate('a {{x}} b {{y}}', { x: '{{y}} {{#if z}}', y: 'Y' })).toBe(
      'a {{y}} {{#if z}} b Y'
    )
  })

  it('leaves no blank line where an if is off', () => {
    const template = 'one\n{{#if a}}\nA\n{{#if b}}\nB\n{{/if}}\n{{/if}}\ntwo'
    expect(renderSetupPromptTemplate(template, { a: true, b: false })).toBe('one\nA\ntwo')
    expect(renderSetupPromptTemplate(template, { a: false, b: true })).toBe('one\ntwo')
    expect(renderSetupPromptTemplate(template, { a: 'text', b: '' })).toBe('one\nA\ntwo')
  })

  it('expands a partial on its own line with the same values', () => {
    expect(renderSetupPromptTemplate('{{> p}}\nend', { x: 'X' }, { p: '- {{x}}\n' })).toBe(
      '- X\nend'
    )
  })

  it('throws on a placeholder with no value, an unknown partial or an unbalanced if', () => {
    expect(() => renderSetupPromptTemplate('{{x}}', {})).toThrow(/no value: x/)
    expect(() => renderSetupPromptTemplate('{{#if x}}\nA\n{{/if}}', {})).toThrow(/no value: x/)
    expect(() => renderSetupPromptTemplate('{{> nope}}', {})).toThrow(
      /Unknown setup prompt partial/
    )
    expect(() => renderSetupPromptTemplate('{{#if x}}\nA', { x: true })).toThrow(/without {{\/if}}/)
    expect(() => renderSetupPromptTemplate('A\n{{/if}}', {})).toThrow(/without {{#if}}/)
    expect(() => renderSetupPromptTemplate('a {{ x y }}', { x: '1' })).toThrow(/malformed/)
  })

  it('shipped templates reference only partials that exist and fill every placeholder', () => {
    const names = (text: string): string[] =>
      [...text.matchAll(/\{\{\s*(?:#if\s+)?([A-Za-z]\w*)\s*\}\}/g)].map((match) => match[1])
    const every = new Set<string>()
    for (const text of [
      ...Object.values(SETUP_PROMPT_TEMPLATES),
      ...Object.values(SETUP_PROMPT_PARTIALS)
    ]) {
      for (const name of names(text)) {
        every.add(name)
      }
    }
    const values = Object.fromEntries([...every].map((name) => [name, `<${name}>`]))
    for (const [name, text] of Object.entries(SETUP_PROMPT_TEMPLATES)) {
      const out = renderSetupPromptTemplate(text, values, SETUP_PROMPT_PARTIALS)
      expect(out, name).not.toMatch(/\{\{|\}\}/)
    }
  })
})
