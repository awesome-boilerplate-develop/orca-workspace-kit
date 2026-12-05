import { describe, expect, it } from 'vitest'
import { workSourceFlowOf, workSourceFromFlow } from './workspace-setup-work-source'

describe('one board per workspace', () => {
  it('reads an older file with several scopes as its first board and writes exactly one scope', () => {
    const flow = workSourceFlowOf({
      provider: 'azure-devops',
      url: 'https://dev.azure.com/org',
      access: 'read-only',
      scopes: [
        { project: 'owk-test', team: 'multi-repo' },
        { project: 'owk-test', team: 'one-repo' }
      ]
    })
    expect(flow?.scopes).toEqual([{ project: 'owk-test', team: 'multi-repo' }])
    const written =
      flow && workSourceFromFlow({ ...flow, scopes: [...flow.scopes, { project: 'x' }] })
    expect(written?.scopes).toEqual([{ project: 'owk-test', team: 'multi-repo' }])
  })
})
