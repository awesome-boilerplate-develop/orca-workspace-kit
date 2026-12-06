import { describe, expect, it } from 'vitest'
import { azureDevOpsHostingOfUrl } from './azure-devops-hosting-of-url'

describe('azureDevOpsHostingOfUrl', () => {
  it.each([
    ['https://dev.azure.com/contoso', 'services'],
    ['https://contoso.visualstudio.com', 'services'],
    ['HTTPS://DEV.AZURE.COM/contoso', 'services'],
    ['https://tfs.acme.local/tfs/DefaultCollection', 'server'],
    ['http://localhost:8080/tfs/Col', 'server'],
    ['https://dev.a', null],
    ['https://dev.azure.co', null],
    ['https://contoso.v', null],
    ['https://contoso.visualstudio.co', null],
    ['dev.azure', null],
    ['https://dev', null],
    ['https://dev.azure.', null],
    ['ssh://dev.azure.com/contoso', null],
    ['', null]
  ])('%s -> %s', (input, expected) => {
    expect(azureDevOpsHostingOfUrl(input)).toBe(expected)
  })
})
