import { describe, expect, it } from 'vitest'
import {
  draftFromWorkspaceConfig,
  workspaceConfigFromDraft
} from '../workflow/workspace-setup-draft'
import { readWorkspaceInstructions, writeWorkspaceInstructions } from './workspace-instructions'
import { renderWorkspaceInstructionsBody } from './workspace-instructions-body'
import type { WorkspaceInstructionsConfig } from './workspace-instructions-config'

// A file as a member wrote it before repositories had docs of their own: comments, odd spacing, keys Aurox ignores.
const LEGACY = [
  '---',
  'schemaVersion: 1',
  'kind:   multi-repo  # keep',
  'docs:',
  '  team:',
  '    repo: team-docs',
  '    branch: team/booking',
  '    path: teams/booking',
  '    memberNote: mine',
  'repos:',
  '- path: mobile   # app',
  '  roles: [implementation]',
  '  pinned: true',
  '- path: team-docs',
  '  roles: [reference]',
  '---',
  ''
].join('\n')

function read(text: string): { config: WorkspaceInstructionsConfig; generatedLines: string[] } {
  const result = readWorkspaceInstructions(text)
  if (!result.ok) {
    throw new Error(`does not read: ${result.error}`)
  }
  return { config: result.config, generatedLines: result.generatedLines ?? [] }
}

const body = (config: WorkspaceInstructionsConfig): string[] =>
  renderWorkspaceInstructionsBody({
    workspaceName: 'acme',
    config,
    rules: [],
    docLinks: []
  })

/** What the settings page does on Apply: file → config → draft → config → file. */
function applyUnchanged(text: string): string {
  const { config } = read(text)
  const draft = draftFromWorkspaceConfig(config, { docLinks: [], rules: [] })
  const written = writeWorkspaceInstructions(text, {
    config: workspaceConfigFromDraft(draft),
    generatedLines: body(config)
  })
  if (!written.ok) {
    throw new Error(written.error)
  }
  return written.text
}

describe('team docs in .workspace/instructions.md', () => {
  it('reads a file with only docs.team as whole-workspace docs and rewrites nothing when nothing changed', () => {
    const first = applyUnchanged(LEGACY)
    expect(read(LEGACY).config.docs.team).toEqual({
      repo: 'team-docs',
      branch: 'team/booking',
      path: 'teams/booking'
    })
    // Only the generated block is added; the member's frontmatter stays byte for byte.
    expect(first.startsWith(LEGACY.slice(0, LEGACY.lastIndexOf('---\n')))).toBe(true)
    expect(applyUnchanged(first)).toBe(first)
  })

  it('adds and removes one repository’s docs without touching the member’s keys and comments', () => {
    const base = applyUnchanged(LEGACY)
    const { config } = read(base)
    const withDocs: WorkspaceInstructionsConfig = {
      ...config,
      repos: config.repos.map((repo) =>
        repo.path === 'mobile'
          ? {
              ...repo,
              docs: { repo: 'mobile-docs', url: 'https://example.com/acme/mobile-docs.git' }
            }
          : repo
      )
    }
    const added = writeWorkspaceInstructions(base, {
      config: withDocs,
      generatedLines: body(withDocs)
    })
    if (!added.ok) {
      throw new Error(added.error)
    }
    expect(added.text).toContain('pinned: true')
    expect(added.text).toContain('memberNote: mine')
    expect(added.text).toContain('# app')
    expect(read(added.text).config.repos[0].docs).toEqual({
      repo: 'mobile-docs',
      url: 'https://example.com/acme/mobile-docs.git'
    })
    const removed = writeWorkspaceInstructions(added.text, {
      config,
      generatedLines: body(config)
    })
    if (!removed.ok) {
      throw new Error(removed.error)
    }
    expect(read(removed.text).config).toEqual(config)
    expect(removed.text).not.toContain('mobile-docs')
    expect(removed.text).toContain('pinned: true')
    expect(removed.text).toContain('# app')
  })

  it('writes a repository’s docs at the end of its line, and none for repositories without', () => {
    const { config } = read(LEGACY)
    const lines = body({
      ...config,
      repos: [
        {
          path: 'mobile',
          roles: ['implementation'],
          docs: { repo: 'mobile-docs', branch: 'main', path: 'api' }
        },
        { path: 'admin', roles: [], docs: { externalFolder: '/Users/me/handbook' } },
        { path: 'team-docs', roles: ['reference'] }
      ]
    })
    expect(lines).toContain(
      '  - Path: [mobile/](../mobile) · Role: implementation · Repo knowledge: [mobile-docs/api](../mobile-docs/api) — branch main'
    )
    expect(lines).toContain(
      '  - Path: [admin/](../admin) · Repo knowledge: `/Users/me/handbook` — outside the workspace'
    )
    expect(lines).toContain('  - Path: [team-docs/](../team-docs) · Role: reference')
    expect(lines).toContain(
      'Team knowledge: [team-docs/teams/booking](../team-docs/teams/booking) — branch team/booking'
    )
  })
})
