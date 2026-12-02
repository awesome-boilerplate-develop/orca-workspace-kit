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
  it('reads only top-level bullets outside code fences and HTML comments', () => {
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
      ''
    ].join('\n')
    const read = readRuleFile(text)
    expect(
      read?.rules.map((rule) => [rule.raw, rule.nth, text.slice(rule.start, rule.end)])
    ).toEqual([
      ['- one', 0, '- one'],
      ['* two', 0, '* two'],
      ['- one', 1, '- one']
    ])
    expect(read?.rules[0].continued).toBe(true)
    expect(read?.rules[1].continued).toBe(false)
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

  it('refuses a range that is not a saved line, and a removal that would orphan text under it', () => {
    const text = `${HEAD}- a\n  - under a\n- b\n`
    const stale = planRuleFileEdit(text, [{ start: 0, end: 4, was: '---\n', text: null }], [])
    expect(stale.ok).toBe(false)
    // Same offsets, different text: the file changed under the plan.
    const other = `${HEAD}- b\n`
    const same = ranges(`${HEAD}- a\n`)[0]
    expect(planRuleFileEdit(other, [{ ...same, text: null }], []).ok).toBe(false)
    expect(run(text, [{ at: 0, text: null }])).toEqual({
      refused: 'a removed line has text under it'
    })
    expect(run(text, [{ at: 0, text: 'a, edited' }])).toBe(`${HEAD}- a, edited\n  - under a\n- b\n`)
  })

  it('refuses edited or added text that would change how the file reads', () => {
    const text = `${HEAD}- a\n- b\n`
    expect(run(text, [{ at: 0, text: 'a <!-- hidden' }])).toMatchObject({
      refused: expect.any(String)
    })
    expect(run(text, [{ at: 0, text: '--> a' }])).toMatchObject({ refused: expect.any(String) })
    expect(run(text, [{ at: 0, text: '   ' }])).toMatchObject({ refused: expect.any(String) })
    expect(run(text, [], ['- c <!-- hidden'])).toMatchObject({ refused: expect.any(String) })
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

describe('raw HTML blocks and inline constructs Aurox does not own', () => {
  it('reads no rule inside a raw HTML block, and refuses the file for appends while one is open', () => {
    const read = (body: string) => readRuleFile(`${HEAD}${body}`)
    expect(read('<pre>\n- example\n</pre>\n- real\n')?.rules.map((r) => r.raw)).toEqual(['- real'])
    expect(read('<details>\n- example\n\n- after blank\n')?.rules.map((r) => r.raw)).toEqual([
      '- after blank'
    ])
    expect(read('<pre>\n- example\n')).toMatchObject({ open: true, rules: [] })
  })

  it('refuses removing a line that has text under it, even after blank lines', () => {
    const text = `${HEAD}- Keep it\n\n  Member note\n`
    expect(run(text, [{ at: 0, text: null }])).toEqual({
      refused: 'a removed line has text under it'
    })
  })

  it('refuses cutting or editing a line with an inline comment or tag, so no member note goes with it', () => {
    const text = `${HEAD}- Keep it <!-- member note -->\n`
    expect(run(text, [{ at: 0, text: null }])).toEqual({
      refused: 'a saved line carries an inline comment or tag'
    })
    expect(run(`${HEAD}- Keep <b>it</b>\n`, [{ at: 0, text: 'Keep that' }])).toMatchObject({
      refused: expect.any(String)
    })
    expect(run(`${HEAD}- See <https://a.example/x>\n`, [{ at: 0, text: null }])).toBe(HEAD)
  })
})
