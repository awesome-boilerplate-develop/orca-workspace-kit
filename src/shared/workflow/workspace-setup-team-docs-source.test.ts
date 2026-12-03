import { describe, expect, it } from 'vitest'
import { findRepoByRemoteUrl, teamDocsAfterUrlEdit } from './workspace-setup-team-docs-source'

const repos = [
  {
    path: 'team-docs',
    remoteUrl: 'https://github.com/awesome-boilerplate-develop/owk-test-team-docs.git'
  },
  { path: 'api', remoteUrl: 'git@github.com:org/api.git' },
  { path: 'plain', remoteUrl: null }
]

describe('matching a typed repository URL against the workspace’s repositories', () => {
  it('ignores host case, .git and a trailing slash, and treats https and ssh spellings as one repository', () => {
    const team = 'https://GitHub.com/awesome-boilerplate-develop/owk-test-team-docs'
    expect(findRepoByRemoteUrl(team, repos)).toBe('team-docs')
    expect(findRepoByRemoteUrl(`${team}.git/`, repos)).toBe('team-docs')
    expect(findRepoByRemoteUrl('https://github.com/org/api', repos)).toBe('api')
    expect(findRepoByRemoteUrl('ssh://git@github.com/org/api.git', repos)).toBe('api')
  })

  it('never matches another repository, an empty URL or a repo whose origin is unknown', () => {
    expect(findRepoByRemoteUrl('https://github.com/org/api-docs.git', repos)).toBeNull()
    expect(findRepoByRemoteUrl('https://gitlab.com/org/api.git', repos)).toBeNull()
    expect(findRepoByRemoteUrl('  ', repos)).toBeNull()
    expect(findRepoByRemoteUrl('https://github.com/org/plain.git', repos)).toBeNull()
  })

  it('names the matched repo, or follows the URL’s repository name for the clone folder until the member sets one', () => {
    const blank = { repo: '', url: '' }
    expect(teamDocsAfterUrlEdit(blank, 'git@github.com:org/api.git', repos)).toEqual({
      repo: 'api',
      url: 'git@github.com:org/api.git'
    })
    const typed = teamDocsAfterUrlEdit(blank, 'https://github.com/org/api-docs.git', repos)
    expect(typed.repo).toBe('api-docs')
    // The folder keeps following the URL while it is the URL's own name, and clears with it.
    expect(teamDocsAfterUrlEdit(typed, 'https://github.com/org/guides.git', repos).repo).toBe(
      'guides'
    )
    expect(teamDocsAfterUrlEdit(typed, '', repos).repo).toBe('')
    expect(
      teamDocsAfterUrlEdit(
        { ...typed, repo: 'my-docs' },
        'https://github.com/org/guides.git',
        repos
      ).repo
    ).toBe('my-docs')
  })
})
