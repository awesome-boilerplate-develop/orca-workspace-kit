import { describe, expect, it } from 'vitest'
import {
  externalFolderPathError,
  workspaceCloneUrlError,
  workspaceRelativePathError,
  workspaceUrlError
} from './workspace-relative-path'

describe('workspace path and URL checks', () => {
  it.each([
    '..',
    '../sibling',
    'repo/../../outside',
    'repo/..',
    './repo',
    '/etc/passwd',
    'C:/Users/me',
    'c:repo',
    'C:\\Users\\me',
    '\\\\server\\share',
    '//server/share',
    'repo\\..\\x',
    'repo\u0000.md',
    '',
    'repo//nested',
    'repo/',
    // Dangerous when the host is Windows, whatever the client OS.
    'notes.md:hidden-stream',
    'ab:c',
    'repo./x',
    'repo /x'
  ])('rejects relative path %j', (path) => {
    expect(workspaceRelativePathError(path)).not.toBeNull()
  })

  it.each(['MCare21_Shell', 'docs/INDEX.md', 'web app', 'aux', 'nul.txt', 'what?', '.hidden'])(
    'accepts relative path %j',
    (path) => {
      expect(workspaceRelativePathError(path)).toBeNull()
    }
  )

  it('accepts only absolute external folders, with user@ allowed in a folder name', () => {
    expect(externalFolderPathError('/Users/me/team docs')).toBeNull()
    expect(externalFolderPathError('/home/me/a:b@c/docs')).toBeNull()
    expect(externalFolderPathError('C:\\team-docs')).toBeNull()
    expect(externalFolderPathError('\\\\server\\share\\docs')).toBeNull()
    expect(externalFolderPathError('team-docs')).not.toBeNull()
    expect(externalFolderPathError('../team-docs')).not.toBeNull()
    expect(externalFolderPathError('smb://user:pw@host/docs')).not.toBeNull()
    expect(externalFolderPathError('//host/share/me@work/docs')).toBeNull()
    expect(externalFolderPathError('//user:password@host/docs')).not.toBeNull()
    expect(externalFolderPathError('//user@host/docs')).not.toBeNull()
    expect(externalFolderPathError('\\\\user@host\\share')).not.toBeNull()
  })

  it('accepts a user name only in ssh clone URLs, never a password', () => {
    expect(workspaceCloneUrlError('git@github.com:org/team-docs.git')).toBeNull()
    expect(workspaceCloneUrlError('ssh://git@github.com/org/repo.git')).toBeNull()
    expect(workspaceCloneUrlError('ssh://git@github.com:22/org/repo.git')).toBeNull()
    expect(workspaceCloneUrlError('ssh://git:secret@github.com/org/repo.git')).not.toBeNull()
    // A token can sit in the user-name slot; Step 5 strips https user info before saving.
    expect(workspaceCloneUrlError('https://ghp_token@github.com/org/repo.git')).not.toBeNull()
    expect(workspaceCloneUrlError('https://MyOrg@dev.azure.com/MyOrg/P/_git/Docs')).toBeNull()
    expect(workspaceCloneUrlError('https://dev.azure.com/MyOrg/P/_git/Docs')).toBeNull()
    expect(workspaceCloneUrlError('https://user:token@dev.azure.com/x')).not.toBeNull()
    expect(workspaceCloneUrlError('https://other@dev.azure.com/MyOrg/P/_git/Docs')).not.toBeNull()
    expect(workspaceCloneUrlError('https://%E0%A4%A@example.com/a/b.git')).toBe(
      'clone URL has a malformed percent-escape'
    )
    expect(workspaceCloneUrlError('https://github.com/o/r.git?token=x')).not.toBeNull()
    expect(workspaceCloneUrlError(' https://github.com/o/r.git')).not.toBeNull()
    expect(workspaceCloneUrlError('user:pw@github.com:org/repo.git')).not.toBeNull()
    expect(workspaceCloneUrlError('file:///srv/repo')).not.toBeNull()
  })

  it('accepts only http(s) links and board URLs without any user info', () => {
    expect(workspaceUrlError('https://dev.azure.com/Org')).toBeNull()
    expect(workspaceUrlError('https://user:token@dev.azure.com/Org')).not.toBeNull()
    expect(workspaceUrlError('https://token@dev.azure.com/Org')).not.toBeNull()
    expect(workspaceUrlError('file:///etc/passwd')).not.toBeNull()
  })
})
