import { describe, expect, it } from 'vitest'
import {
  instructionsFrontmatterSplice,
  readWorkspaceInstructions,
  writeWorkspaceInstructions
} from './workspace-instructions'
import type { WorkspaceInstructionsConfig } from './workspace-instructions-config'

const file = (...yaml: string[]): string =>
  `---\nschemaVersion: 1\nkind: multi-repo\n${yaml.join('\n')}\n---\n`

function configOf(text: string): WorkspaceInstructionsConfig {
  const read = readWorkspaceInstructions(text)
  if (!read.ok) {
    throw new Error('does not read')
  }
  return read.config
}

const write = (text: string, config: WorkspaceInstructionsConfig) =>
  writeWorkspaceInstructions(text, { config, generatedLines: ['body'] })

describe('keys the member added under keys Aurox owns', () => {
  it('leaves the file as it is when the draft writes back what the config read', () => {
    const text = file('language:', '  memberOnly: keep', 'docs:', '  team: null')
    const { language: _language, ...saved } = configOf(text)
    // A saved draft has no language; the config read an empty one.
    expect(instructionsFrontmatterSplice(text, saved)).toEqual({ ok: true, splice: null })
  })

  it('refuses to clear docs.team or workSource while they hold keys of the member', () => {
    const team = file('docs:', '  team:', '    folder: guide', '    memberOnly: keep')
    expect(write(team, { ...configOf(team), docs: { team: null } })).toMatchObject({
      ok: false,
      error: 'invalid-yaml'
    })
    const source = file('workSource:', '  provider: linear', '  memberOnly: keep')
    expect(write(source, { ...configOf(source), workSource: null })).toMatchObject({
      ok: false,
      error: 'invalid-yaml'
    })
  })

  it('edits and clears only the owned leaves, keeping the member keys beside them', () => {
    const text = file('language:', '  prompt: vi', '  memberOnly: keep # mine')
    const edited = write(text, { ...configOf(text), language: { prompt: 'en' } })
    expect(edited).toMatchObject({ ok: true })
    expect(edited.ok && edited.text).toContain('prompt: en\n  memberOnly: keep # mine\n')
    const { language: _language, ...cleared } = configOf(text)
    const result = write(text, cleared)
    expect(result.ok && result.text).toContain('language:\n  memberOnly: keep # mine\n')
    expect(result.ok && result.text).not.toContain('prompt')
  })

  it('refuses to clear an owned value that carries a comment of the member', () => {
    for (const yaml of [
      'language:\n  # Use vi until localization lands\n  prompt: vi',
      'language:\n  prompt: vi # keep vi'
    ]) {
      const text = file(yaml)
      const { language: _language, ...cleared } = configOf(text)
      expect(write(text, cleared)).toMatchObject({ ok: false, error: 'invalid-yaml' })
      // Changing the value keeps the comment, so that is still allowed.
      expect(write(text, { ...configOf(text), language: { prompt: 'en' } })).toMatchObject({
        ok: true
      })
    }
  })

  it('refuses to replace a commented map with null, keeping the member comment', () => {
    const source = file('workSource:', '  # tracked in Linear', '  provider: linear')
    expect(write(source, { ...configOf(source), workSource: null })).toMatchObject({
      ok: false,
      error: 'invalid-yaml'
    })
    const team = file('docs:', '  team:', '    # the sprint folder', '    folder: guide')
    expect(write(team, { ...configOf(team), docs: { team: null } })).toMatchObject({
      ok: false,
      error: 'invalid-yaml'
    })
    // Without a comment the map is replaced as before.
    const plain = file('workSource:', '  provider: linear')
    expect(write(plain, { ...configOf(plain), workSource: null })).toMatchObject({ ok: true })
  })
})
