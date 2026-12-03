import { describe, expect, it } from 'vitest'
import { parseBrowseUrl, splitBrowseRef } from './workspace-setup-browse-url'

describe('browse URL', () => {
  it('reads each host form into repository URL and path segments', () => {
    expect(parseBrowseUrl('https://github.com/o/r/tree/team/booking')).toEqual({
      repoUrl: 'https://github.com/o/r',
      segments: ['team', 'booking'],
      file: false
    })
    expect(parseBrowseUrl('https://gitlab.com/g/sub/r/-/tree/main/docs/')).toMatchObject({
      repoUrl: 'https://gitlab.com/g/sub/r',
      segments: ['main', 'docs']
    })
    expect(parseBrowseUrl('https://gitlab.com/g/sub/r/-/blob/main/docs/a.md')?.file).toBe(true)
    expect(parseBrowseUrl('https://bitbucket.org/w/r/src/main/docs')).toMatchObject({
      repoUrl: 'https://bitbucket.org/w/r',
      segments: ['main', 'docs']
    })
    expect(parseBrowseUrl('https://gitea.io/o/r/src/branch/dev/x')).toMatchObject({
      repoUrl: 'https://gitea.io/o/r',
      segments: ['dev', 'x']
    })
  })

  it('decodes segments, drops credentials, query and fragment', () => {
    expect(parseBrowseUrl('https://u:p@github.com/o/r/tree/a%20b/c%2Fd?x=1#f')).toEqual({
      repoUrl: 'https://github.com/o/r',
      segments: ['a b', 'c/d'],
      file: false
    })
  })

  it('leaves every other URL alone', () => {
    for (const url of [
      'https://github.com/o/r',
      'https://github.com/o/r.git',
      'git@github.com:o/r.git',
      'ssh://git@host/o/r/tree/main',
      'https://dev.azure.com/org/proj/_git/repo?version=GBmain',
      'https://github.com/o/r/tree'
    ]) {
      expect(parseBrowseUrl(url)).toBeNull()
    }
  })

  it('splits branch and folder: first segment alone, else the longest real branch', () => {
    const tree = { segments: ['team', 'booking', 'teams', 'booking'], file: false }
    expect(splitBrowseRef(tree, null)).toEqual({ branch: 'team', folder: 'booking/teams/booking' })
    expect(splitBrowseRef(tree, ['team', 'team/booking'])).toEqual({
      branch: 'team/booking',
      folder: 'teams/booking'
    })
    expect(splitBrowseRef({ segments: ['main'], file: false }, ['main'])).toEqual({
      branch: 'main',
      folder: null
    })
    expect(splitBrowseRef({ segments: ['main', 'docs', 'a.md'], file: true }, null)).toEqual({
      branch: 'main',
      folder: 'docs'
    })
    expect(splitBrowseRef({ segments: ['a', 'b'], file: true }, ['a/b'])).toEqual({
      branch: 'a',
      folder: null
    })
  })
})
