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

  it('does not take a fence-like line with text for a closing fence', () => {
    const body = ['```sh', '```suffix', '- example, not a rule', '```', '- real rule', ''].join(
      '\n'
    )
    expect(readRuleLines(body).map((line) => line.raw)).toEqual(['- real rule'])
  })

  it('reads past an HTML comment that opens and closes on one line, and skips one that stays open', () => {
    const body = ['<!-- a --> <!-- b', '- inside the second comment', '-->', '- after', ''].join(
      '\n'
    )
    expect(readRuleLines(body).map((line) => line.raw)).toEqual(['- after'])
  })

  it('keeps a file when its frontmatter holds a comment, however it is written', () => {
    for (const yaml of ['when: x # note', '# note\nwhen: x', 'when: |  # why\n  x']) {
      expect(edit(`---\n${yaml}\n---\n\n- only\n`, [{ from: '- only', text: null }])).toMatchObject(
        {
          deleted: false
        }
      )
    }
  })

  it('adds a line a nested bullet only shares the text of, and refuses a tail that would hide it', () => {
    expect(
      editWorkspaceRuleFileLines('---\nwhen: x\n---\n- parent\n  - only\n', {
        changes: [],
        append: ['- only']
      })
    ).toMatchObject({ text: '---\nwhen: x\n---\n- parent\n  - only\n- only\n' })
    expect(
      editWorkspaceRuleFileLines('---\nwhen: x\n---\n- a\n```\ncode\n', {
        changes: [],
        append: ['- b']
      })
    ).toEqual({ ok: false, error: 'unterminated-markdown' })
  })
})
