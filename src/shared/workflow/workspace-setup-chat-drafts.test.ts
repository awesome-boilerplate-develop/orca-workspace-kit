import { describe, expect, it } from 'vitest'
import { attributeSetupDrafts, setupDraftStillClaimed } from './workspace-setup-chat-drafts'

const present = (signature: string) => ({ status: 'present', signature }) as const

// Cancel and Apply delete exactly the claimed versions (D5): nothing the agent did not write may ever be claimed.
describe('setup draft attribution', () => {
  it('attributes only the two artifacts the agent changed, fails closed, and never matches a replacement', () => {
    const observed = {
      'setup-plan.json': present('agent-setup'),
      'rule-plan.json': present('agent-rules'),
      'team-notes.json': present('new-unrelated-file')
    }
    // A known baseline: the old setup plan was there before; the rule plan was not; the unrelated file is ignored.
    const claims = attributeSetupDrafts(
      { 'setup-plan.json': present('old-setup'), 'rule-plan.json': { status: 'missing' } },
      observed,
      []
    )
    expect(claims).toEqual([
      { name: 'setup-plan.json', signature: 'agent-setup' },
      { name: 'rule-plan.json', signature: 'agent-rules' }
    ])
    // A file still exactly as it was before the agent ran is not the agent's.
    expect(
      attributeSetupDrafts(
        { 'setup-plan.json': present('old-setup') },
        { 'setup-plan.json': present('old-setup') },
        []
      )
    ).toEqual([])
    // Unknown baseline (the first read failed): claim nothing.
    expect(
      attributeSetupDrafts({ 'setup-plan.json': { status: 'unknown' } }, observed, [])
    ).toEqual([])
    // The member replaced the agent's file after its last turn: the version no longer matches, so it is kept.
    expect(setupDraftStillClaimed(claims[0], 'member-setup')).toBe(false)
    expect(setupDraftStillClaimed(claims[0], 'agent-setup')).toBe(true)
  })
})
