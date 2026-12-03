import { describe, expect, it } from 'vitest'
import { isFileLeftAsIs } from './apply-error-message'

describe('which refused writes leave a file as it is and let setup go on', () => {
  it('skips only the refusals about content Aurox did not write', () => {
    expect(isFileLeftAsIs('.workspace/rules/git.md: unterminated-markdown')).toBe(true)
    expect(isFileLeftAsIs('AGENTS.md: unterminated-block (marker inside a code fence)')).toBe(true)
    expect(isFileLeftAsIs('.workspace/rules/git.md: missing-when')).toBe(false)
    expect(isFileLeftAsIs('.workspace/rules/git.md: stale-edit')).toBe(false)
    expect(isFileLeftAsIs('Aurox quit while this was running.')).toBe(false)
  })
})
