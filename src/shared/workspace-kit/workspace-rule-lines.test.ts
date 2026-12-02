import { describe, expect, it } from 'vitest'
import { applyFileSplices } from './workspace-file-splices'
import { planRuleFileEdit } from './workspace-rule-file-splices'
import { writeWorkspaceRuleFile } from './workspace-rule-file'
import { readRuleFile } from './workspace-rule-lines'

const HEAD = '---\nwhen: x\n---\n\n'

function ranges(text: string): { start: number; end: number; was: string }[] {
  return (readRuleFile(text)?.rules ?? []).map((rule) => ({
    start: rule.start,
    end: rule.end,
    was: rule.raw
  }))
}

/** The file after the plan's add pass then its remove pass, or the refusal. */
function run(
  text: string,
  changes: { at: number; text: string | null }[],
  append: string[] = []
): string | { refused: string } {
  const found = ranges(text)
  const plan = planRuleFileEdit(
    text,
    changes.map((change) => ({ ...found[change.at], text: change.text })),
    append
  )
  if (!plan.ok) {
    return { refused: plan.reason }
  }
  const first = applyFileSplices(text, plan.add) ?? ''
  return applyFileSplices(first, plan.remove) ?? ''
}

describe('rule lines read with exact offsets', () => {
  it('reads only top-level one-line bullets, and locks the ones that are more than that', () => {
    const text = [
      '---',
      'when: x',
      '---',
      '- one',
      '  - nested',
      '```',
      '- fenced',
      '```',
      '<!--',
      '- commented',
      '-->',
      '<!-- a --> <!-- b',
      '- inside the second comment',
      '-->',
      '1. numbered',
      '* two',
      '- one',
      '- with <b>tag</b>',
      '- wrapped',
      'lazy continuation',
      ''
    ].join('\n')
    const read = readRuleFile(text)
    expect(
      read?.rules.map((rule) => [rule.raw, rule.nth, text.slice(rule.start, rule.end)])
    ).toEqual([
      ['* two', 0, '* two'],
      ['- one', 0, '- one']
    ])
    expect(read?.locked.map((line) => [line.raw, line.reason])).toEqual([
      ['- one', 'compound'],
      ['- inside the second comment', 'multi-line'],
      ['- with <b>tag</b>', 'inline-html'],
      ['- wrapped', 'multi-line']
    ])
  })
})

describe('planning a rule file edit', () => {
  it('edits the second of two identical lines and removes the third by range, whatever the text says', () => {
    const text = `${HEAD}- same\n- same\n- same\n`
    expect(
      run(text, [
        { at: 1, text: 'changed' },
        { at: 2, text: null }
      ])
    ).toBe(`${HEAD}- same\n- changed\n`)
  })

  it('keeps a fenced copy of a line when the real bullet is removed', () => {
    const text = `${HEAD}\`\`\`\n- same\n\`\`\`\n\n- same\n`
    expect(run(text, [{ at: 0, text: null }])).toBe(`${HEAD}\`\`\`\n- same\n\`\`\`\n\n`)
  })

  it('refuses a range that is not a saved line, and never offers a bullet with text under it', () => {
    const text = `${HEAD}- a\n  - under a\n- b\n`
    const stale = planRuleFileEdit(text, [{ start: 0, end: 4, was: '---\n', text: null }], [])
    expect(stale.ok).toBe(false)
    // Same offsets, different text: the file changed under the plan.
    const other = `${HEAD}- b\n`
    const same = ranges(`${HEAD}- a\n`)[0]
    expect(planRuleFileEdit(other, [{ ...same, text: null }], []).ok).toBe(false)
    // `- a` has a nested list, so it is locked: only `- b` is a row.
    expect(ranges(text)).toHaveLength(1)
    const locked = readRuleFile(text)?.locked[0]
    expect(
      planRuleFileEdit(
        text,
        [{ start: locked?.start ?? 0, end: (locked?.start ?? 0) + 3, was: '- a', text: null }],
        []
      ).ok
    ).toBe(false)
  })

  it('refuses edited or added text that would change how the file reads', () => {
    const text = `${HEAD}- a\n- b\n`
    // Text that opens an HTML block, hides a rule behind a tag, or ends up empty is not a plain line.
    expect(run(text, [{ at: 0, text: '<!-- hidden' }])).toMatchObject({
      refused: expect.any(String)
    })
    expect(run(text, [{ at: 0, text: 'a <b>bold</b>' }])).toMatchObject({
      refused: expect.any(String)
    })
    expect(run(text, [{ at: 0, text: '   ' }])).toMatchObject({ refused: expect.any(String) })
    expect(run(text, [], ['- <pre>'])).toMatchObject({ refused: expect.any(String) })
    expect(run(`${text}\`\`\`\nunclosed\n`, [], ['- c'])).toMatchObject({
      refused: expect.any(String)
    })
  })

  it('adds a line a removed line also had the text of, and skips one a surviving line has', () => {
    const text = `${HEAD}- a\n- b`
    expect(run(text, [{ at: 0, text: null }], ['- a', '- b', '- c'])).toBe(`${HEAD}- b\n- a\n- c\n`)
  })

  it('deletes only a file left as exactly Aurox wrote it', () => {
    const plan = (text: string) => {
      const found = ranges(text)
      return planRuleFileEdit(
        text,
        found.map((line) => ({ ...line, text: null })),
        []
      )
    }
    expect(plan(`${HEAD}- only\n`)).toMatchObject({ ok: true, deletes: true })
    expect(plan('---\nwhen: x\nowner: me\n---\n\n- only\n')).toMatchObject({ deletes: false })
    expect(plan('---\n# note\nwhen: x\n---\n\n- only\n')).toMatchObject({ deletes: false })
    expect(plan('---\nwhen: x # note\n---\n\n- only\n')).toMatchObject({ deletes: false })
    expect(plan(`${HEAD}Some notes.\n- only\n`)).toMatchObject({ deletes: false })
    expect(plan(`${HEAD}<!-- keep -->\n- only\n`)).toMatchObject({ deletes: false })
  })
})

describe('adding lines to a rule file by content', () => {
  it('refuses lines that would land inside a code block the file leaves open', () => {
    const rule = { when: 'x', content: '- c\n', addLines: true }
    expect(writeWorkspaceRuleFile(`${HEAD}- a\n`, rule)).toEqual({
      ok: true,
      text: `${HEAD}- a\n- c\n`
    })
    expect(writeWorkspaceRuleFile(`${HEAD}- a\n\`\`\`\nunclosed\n`, rule)).toEqual({
      ok: false,
      error: 'unterminated-markdown'
    })
  })
})

describe('what the parser reads as structure, not heuristics', () => {
  const rows = (body: string) => readRuleFile(`${HEAD}${body}`)

  it('reads no rule inside a raw HTML block, wherever it starts or ends', () => {
    expect(rows('<pre>\n- example\n</pre>\n- real\n')?.rules.map((r) => r.raw)).toEqual(['- real'])
    // An unrelated end tag does not close <pre>; a thematic break does not hide a custom-tag block.
    expect(rows('<pre>\n</style>\n- Example\n</pre>\n')?.rules).toEqual([])
    expect(rows('---\n<custom>\n- Example\n</custom>\n')?.rules).toEqual([])
    expect(rows('<details>\n- example\n\n- after blank\n')?.rules.map((r) => r.raw)).toEqual([
      '- after blank'
    ])
  })

  it('never offers a bullet followed by indented or lazy continuation text, so none is orphaned', () => {
    for (const body of ['- Keep it\n\n  Member note\n', '- Keep it\nMember continuation\n']) {
      expect(rows(body)?.rules).toEqual([])
      expect(rows(body)?.locked).toHaveLength(1)
      expect(run(`${HEAD}${body}`, [])).toBe(`${HEAD}${body}`)
    }
  })

  it('locks a line with an inline comment or tag, so its member note is never cut', () => {
    const text = `${HEAD}- Keep it <!-- member note -->\n`
    expect(rows('- Keep it <!-- member note -->\n')?.locked.map((l) => l.reason)).toEqual([
      'inline-html'
    ])
    expect(readRuleFile(text)?.rules).toEqual([])
    expect(rows('- See <https://a.example/x>\n')?.rules).toHaveLength(1)
  })

  it('refuses a removal that would turn the text before it into a heading', () => {
    const text = `${HEAD}Intro\n- a\n---\n`
    expect(run(text, [{ at: 0, text: null }])).toMatchObject({ refused: expect.any(String) })
  })
})
