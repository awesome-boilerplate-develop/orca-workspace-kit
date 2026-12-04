import { describe, expect, it } from 'vitest'
import type { WorkspaceInstructionsConfig } from './workspace-instructions-config'
import { readWorkspaceInstructions, writeWorkspaceInstructions } from './workspace-instructions'

const file = (...workSource: string[]): string =>
  ['---', 'schemaVersion: 1', 'kind: multi-repo', ...workSource, 'roles: []', '---', ''].join('\n')

function configOf(text: string): WorkspaceInstructionsConfig {
  const read = readWorkspaceInstructions(text)
  if (!read.ok) {
    throw new Error(`unreadable: ${read.error} ${read.detail ?? ''}`)
  }
  return read.config
}

const SOURCE: NonNullable<WorkspaceInstructionsConfig['workSource']> = {
  provider: 'azure-devops',
  hosting: 'services',
  url: 'https://dev.azure.com/pawcare',
  account: 'an.nguyen@pawcare.vn',
  auth: 'azure-cli',
  access: 'read-only',
  scopes: [{ project: 'PawCare', team: 'Booking Team', board: 'Stories' }, { project: 'Identity' }]
}

describe('workSource frontmatter', () => {
  it('round-trips several scopes without a credential-shaped key', () => {
    const config = { ...configOf(file('workSource: null')), workSource: SOURCE }
    const written = writeWorkspaceInstructions(file('workSource: null'), {
      config,
      generatedLines: []
    })
    if (!written.ok) {
      throw new Error(written.error)
    }
    expect(configOf(written.text).workSource).toEqual(SOURCE)
    expect(written.text).toMatch(/scopes:\n {4}- project: PawCare/)
    expect(written.text).not.toMatch(/token|password|secret/i)
  })

  it('reads the older single-board shape as one scope and rewrites it as scopes', () => {
    const legacy = file(
      'workSource:',
      '  provider: azure-devops',
      '  url: https://dev.azure.com/pawcare',
      '  project: PawCare',
      '  team: Booking Team'
    )
    const config = configOf(legacy)
    expect(config.workSource?.scopes).toEqual([{ project: 'PawCare', team: 'Booking Team' }])
    const unchanged = writeWorkspaceInstructions(legacy, { config, generatedLines: [] })
    expect(unchanged.ok && unchanged.text.startsWith(legacy.trimEnd())).toBe(true)

    const changed = writeWorkspaceInstructions(legacy, {
      config: {
        ...config,
        workSource: { ...config.workSource!, scopes: [{ project: 'Identity' }] }
      },
      generatedLines: []
    })
    if (!changed.ok) {
      throw new Error(changed.error)
    }
    expect(changed.text).not.toMatch(/^ {2}team:/m)
    expect(configOf(changed.text).workSource?.scopes).toEqual([{ project: 'Identity' }])
  })

  it.each([
    ['user and password in the URL', 'url: https://u:t@dev.azure.com/x'],
    ['a non-http URL', 'url: ftp://dev.azure.com/x'],
    ['an unknown provider', 'provider: trello']
  ])('refuses %s', (_name, line) => {
    const yaml = line.startsWith('provider')
      ? ['workSource:', `  ${line}`]
      : ['workSource:', '  provider: jira', `  ${line}`]
    expect(readWorkspaceInstructions(file(...yaml)).ok).toBe(false)
  })
})
