import { describe, expect, it } from 'vitest'
import { detectAzureDevOpsFromRemote, normalizeAzureDevOpsAccountUrl } from './account-url'

describe('Azure DevOps account URLs', () => {
  it('reduces every Services spelling to the organization URL', () => {
    const expected = {
      hosting: 'services',
      url: 'https://dev.azure.com/contoso',
      organization: 'contoso'
    }
    for (const input of [
      'contoso',
      'https://dev.azure.com/contoso/',
      'https://dev.azure.com/contoso/My%20Project/_git/repo',
      'https://contoso.visualstudio.com/Proj/_boards'
    ]) {
      expect(normalizeAzureDevOpsAccountUrl(input)).toEqual(expected)
    }
  })

  it('keeps the Server collection path and drops web-area suffixes', () => {
    expect(
      normalizeAzureDevOpsAccountUrl('https://tfs.corp.local:8080/tfs/DefaultCollection/_workitems')
    ).toEqual({
      hosting: 'server',
      url: 'https://tfs.corp.local:8080/tfs/DefaultCollection',
      organization: null
    })
  })

  it('rejects credentials in the URL, other schemes, and a hosting mismatch', () => {
    expect(normalizeAzureDevOpsAccountUrl('https://user:pw@dev.azure.com/contoso')).toBeNull()
    expect(normalizeAzureDevOpsAccountUrl('ssh://dev.azure.com/contoso')).toBeNull()
    expect(normalizeAzureDevOpsAccountUrl('https://tfs.corp.local/', 'server')).toBeNull()
    expect(normalizeAzureDevOpsAccountUrl('https://dev.azure.com/contoso', 'server')).toBeNull()
    expect(normalizeAzureDevOpsAccountUrl('https://tfs.corp.local/tfs/Col', 'services')).toBeNull()
  })

  it('derives the account from git remotes of both hostings', () => {
    expect(detectAzureDevOpsFromRemote('git@ssh.dev.azure.com:v3/contoso/Proj%20X/repo')).toEqual({
      hosting: 'services',
      url: 'https://dev.azure.com/contoso',
      organization: 'contoso',
      project: 'Proj X'
    })
    expect(detectAzureDevOpsFromRemote('https://tfs.corp.local/tfs/Col/Proj/_git/repo')).toEqual({
      hosting: 'server',
      url: 'https://tfs.corp.local/tfs/Col',
      organization: null,
      project: 'Proj'
    })
    expect(detectAzureDevOpsFromRemote('https://github.com/a/b.git')).toBeNull()
  })
})
