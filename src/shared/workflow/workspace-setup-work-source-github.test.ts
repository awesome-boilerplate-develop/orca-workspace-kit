import { describe, expect, it } from 'vitest'
import {
  githubNeedsProject,
  githubProjectRefOf,
  githubProjectScope
} from './workspace-setup-work-source-github'

describe('GitHub work source scope', () => {
  it('writes the Project as owner and number and reads it back', () => {
    const scope = githubProjectScope('awesome-boilerplate-develop', 3)
    expect(scope).toEqual({ project: 'awesome-boilerplate-develop/3' })
    expect(githubProjectRefOf(scope)).toEqual({
      kind: 'number',
      owner: 'awesome-boilerplate-develop',
      number: 3
    })
  })

  it('reads a saved repository plus Project title as that Project', () => {
    const ref = githubProjectRefOf({
      project: 'acme/api',
      board: 'acme/Owk multi-repo'
    })
    expect(ref).toEqual({ kind: 'title', owner: 'acme', title: 'Owk multi-repo' })
  })

  it('asks for a Project when only a repository was saved', () => {
    expect(githubProjectRefOf({ project: 'acme/api' })).toEqual({ kind: 'repository' })
    expect(githubNeedsProject([{ project: 'acme/api' }])).toBe(true)
    expect(githubNeedsProject([{ project: 'acme/3' }])).toBe(false)
    expect(githubNeedsProject([])).toBe(true)
  })
})
