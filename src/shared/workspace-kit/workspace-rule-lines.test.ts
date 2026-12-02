import { describe, expect, it } from 'vitest'
import { editWorkspaceRuleFileLines, readRuleLines } from './workspace-rule-lines'

const edit = (text: string, changes: { from: string; nth?: number; text: string | null }[]) =>
  editWorkspaceRuleFileLines(text, {
    changes: changes.map((change) => ({ nth: 0, ...change })),
    append: []
  })

describe('rule lines', () => {
  it('reads only top-level bullets outside code fences and HTML comments', () => {
    expect(
      readRuleLines(
        [
          '- one',
          '  - nested',
          '```',
          '- fenced',
          '```',
          '<!--',
          '- commented',
          '-->',
          '1. numbered',
          '* two',
          '- one'
        ].join('\n')
      ).map((line) => [line.raw, line.nth])
    ).toEqual([
      ['- one', 0],
      ['* two', 0],
      ['- one', 1]
    ])
  })

  it('does nothing for a line that is not there (a retried write that already landed)', () => {
    const text = '---\nwhen: x\n---\n\n- kept\n'
    expect(edit(text, [{ from: '- gone', text: null }])).toMatchObject({
      ok: true,
      changed: false,
      text
    })
  })

  it('keeps a file whose frontmatter holds more than when, or whose body holds anything else', () => {
    const extra = '---\nwhen: x\nowner: me\n---\n\n- only\n'
    expect(edit(extra, [{ from: '- only', text: null }])).toMatchObject({ deleted: false })
    const prose = '---\nwhen: x\n---\n\nSome notes.\n- only\n'
    expect(edit(prose, [{ from: '- only', text: null }])).toMatchObject({
      deleted: false,
      text: '---\nwhen: x\n---\n\nSome notes.\n'
    })
    const plain = '---\nwhen: x\n---\n\n- only\n'
    expect(edit(plain, [{ from: '- only', text: null }])).toMatchObject({ deleted: true })
  })

  it('adds lines on their own line even when the file has no final break', () => {
    expect(
      editWorkspaceRuleFileLines('---\nwhen: x\n---\n\n- a', { changes: [], append: ['- b'] })
    ).toMatchObject({ text: '---\nwhen: x\n---\n\n- a\n- b\n' })
  })
})
