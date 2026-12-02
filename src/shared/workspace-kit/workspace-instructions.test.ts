import { describe, expect, it } from 'vitest'
import type { WorkspaceDocLink } from './workspace-instructions-body'
import { renderWorkspaceInstructionsBody } from './workspace-instructions-body'
import type { WorkspaceInstructionsConfig } from './workspace-instructions-config'
import { readWorkspaceInstructions, writeWorkspaceInstructions } from './workspace-instructions'

// Deliberately not in the YAML library's canonical form, so any re-stringify shows up as a diff.
const FRONTMATTER = [
  '---',
  'schemaVersion: 1',
  'kind:   multi-repo     # or single-repo',
  'docs:',
  '  team:',
  '    repo: Mcare21.AgenticAI.V2',
  '    branch: custom/team-8',
  '    path: team-8',
  'workSource: null',
  'defaultAgent: inherit    # agent id',
  'roles: [ implementation,  reference ]',
  'repos:',
  '- path: MCare21_Shell   # main app',
  '  roles:',
  '  - implementation   # primary role',
  '  pinned: true',
  '- path: MCare21_Api',
  '  roles: []',
  'futureKey: keep me',
  'memberNote: |',
  '  <!-- orca-workspace:begin — generated from the settings above -->',
  '  a marker-like line inside a YAML block scalar',
  '---'
]

const KEPT_DOC_LINES = [
  '- [.business-docs/INDEX.md](../.business-docs/INDEX.md) — Ticket specs by sprint',
  '- [wiki](https://wiki.example.com/x) — Team wiki',
  '- [a](../docs/a.md) - hyphen, not an em dash',
  '* [b](../docs/b.md) — star bullet',
  '- [c](docs/c.md) — relative to .workspace/',
  '- [team docs, my way](../Mcare21.AgenticAI.V2/team-8) — The sprint folder',
  'Free text the member typed here.',
  '- [old/team](../old/team) — Team docs (branch gone)',
  '- [wiki](https://en.example.org/wiki/A_(b)) — balanced parentheses',
  '- [manual](/manual) — absolute path, not under .workspace/',
  '### A member sub-heading',
  '- [after](../after.md) — after the sub-heading'
]

const BODY = [
  '',
  '<!-- orca-workspace:begin — generated from the settings above -->',
  '',
  '# A1H workspace',
  '',
  '## Docs — open when the situation matches',
  '',
  ...KEPT_DOC_LINES,
  '',
  '<!-- orca-workspace:end -->',
  '',
  'My own notes — Orca must not touch these.',
  '  indented, no trailing newline'
]

const HAND_EDITED = [...FRONTMATTER, ...BODY].join('\r\n')
const NOTES = 'My own notes — Orca must not touch these.\r\n  indented, no trailing newline'

function read(text: string) {
  const result = readWorkspaceInstructions(text)
  if (!result.ok) {
    throw new Error(`${result.error}: ${result.detail}`)
  }
  return result
}

function write(existing: string | null, config: WorkspaceInstructionsConfig, lines: string[]) {
  const result = writeWorkspaceInstructions(existing, { config, generatedLines: lines })
  if (!result.ok) {
    throw new Error(`${result.error}: ${result.detail}`)
  }
  return result
}

function regenerate(
  text: string,
  config?: WorkspaceInstructionsConfig,
  added: WorkspaceDocLink[] = []
): string {
  const current = read(text)
  const next = config ?? current.config
  const body = renderWorkspaceInstructionsBody({
    workspaceName: 'A1H',
    config: next,
    rules: [{ file: 'code-conventions.md', when: 'When writing or reviewing code' }],
    docLinks: [...current.docLinks, ...added]
  })
  return write(text, next, body).text
}

function frontmatterOf(text: string): string {
  return /^---\r?\n[\s\S]*?\r?\n---\r?\n/.exec(text)?.[0] ?? ''
}

describe('workspace instructions file', () => {
  it('read then write with no change gives identical bytes', () => {
    const parsed = read(HAND_EDITED)
    const result = write(HAND_EDITED, parsed.config, parsed.generatedLines ?? [])
    expect(result).toEqual({ ok: true, text: HAND_EDITED, changed: false })
  })

  it('reads a file without language (or with an unusable one) as defaults, and round-trips a written one', () => {
    const parsed = read(HAND_EDITED)
    expect(parsed.config.language).toBeUndefined()
    const bad = HAND_EDITED.replace('workSource: null', 'language: [vi]\r\nworkSource: null')
    expect(read(bad).config.language).toBeUndefined()
    const language = { prompt: 'vi', files: 'en' }
    const result = write(HAND_EDITED, { ...parsed.config, language }, parsed.generatedLines ?? [])
    if (!result.ok || !('text' in result)) {
      throw new Error('write failed')
    }
    expect(read(result.text).config.language).toEqual(language)
    expect(read(result.text).config.repos).toEqual(parsed.config.repos)
  })

  it('re-saves a body holding both the old Always and the Every task sections without losing or repeating a line', () => {
    const mixed = [
      ...FRONTMATTER,
      '',
      '<!-- orca-workspace:begin — generated from the settings above -->',
      '',
      '# A1H workspace',
      '',
      '## Every task',
      '',
      '- Never push directly to main',
      '- Use pnpm',
      '',
      '## Always',
      '',
      '- Use pnpm',
      '- Never commit secrets',
      '',
      '<!-- orca-workspace:end -->',
      ''
    ].join('\n')
    const save = (text: string): string => {
      const current = read(text)
      return write(
        text,
        current.config,
        renderWorkspaceInstructionsBody({
          workspaceName: 'A1H',
          config: current.config,
          rules: [],
          docLinks: current.docLinks,
          alwaysLines: current.alwaysLines
        })
      ).text
    }
    const expected = ['- Never push directly to main', '- Use pnpm', '- Never commit secrets']
    expect(read(mixed).alwaysLines).toEqual(expected)
    const once = save(mixed)
    expect(once).not.toContain('## Always')
    expect(once.match(/## Every task/g)).toHaveLength(1)
    expect(read(once).alwaysLines).toEqual(expected)
    expect(save(once)).toBe(once)
  })

  it('regenerating keeps the frontmatter bytes, every member doc line and the notes', () => {
    const once = regenerate(HAND_EDITED)
    expect(regenerate(once)).toBe(once)
    expect(frontmatterOf(once)).toBe(frontmatterOf(HAND_EDITED))
    for (const line of KEPT_DOC_LINES) {
      expect(once).toContain(`\r\n${line}\r\n`)
    }
    expect(once).toContain(
      '\r\nTeam docs: [Mcare21.AgenticAI.V2/team-8](../Mcare21.AgenticAI.V2/team-8) — branch custom/team-8\r\n'
    )
    expect(once.endsWith(`<!-- orca-workspace:end -->\r\n\r\n${NOTES}`)).toBe(true)
    expect(once.replace(/\r\n/g, '')).not.toContain('\n')
  })

  it('reads link targets as Markdown does and round-trips new odd paths and URLs', () => {
    const text = regenerate(HAND_EDITED, undefined, [
      { target: { path: 'docs/a b#1 (v2).md' }, description: 'Odd name' },
      { target: { url: 'https://x.example/a b)c' }, description: 'Odd URL' }
    ])
    expect(text).toContain('- [docs/a b#1 (v2).md](../docs/a%20b%231%20%28v2%29.md) — Odd name')
    expect(text).toContain('- [https://x.example/a b)c](<https://x.example/a b)c>) — Odd URL')
    const targets = new Map(
      read(text).docLinks.map((link) => ['line' in link ? link.line : '', link.target])
    )
    expect([...targets.values()]).toContainEqual({ path: 'docs/a b#1 (v2).md' })
    expect([...targets.values()]).toContainEqual({ url: 'https://x.example/a b)c' })
    expect(targets.get(KEPT_DOC_LINES[4])).toEqual({ path: '.workspace/docs/c.md' })
    expect(targets.get(KEPT_DOC_LINES[8])).toEqual({ url: 'https://en.example.org/wiki/A_(b)' })
    expect(targets.get(KEPT_DOC_LINES[9])).toBeNull()
    expect(targets.get(KEPT_DOC_LINES[11])).toEqual({ path: 'after.md' })
  })

  it('adding and removing repos keeps comments and unknown keys of the kept entries', () => {
    const config = read(HAND_EDITED).config
    const changed = regenerate(HAND_EDITED, {
      ...config,
      defaultAgent: 'claude',
      docs: { team: null },
      repos: [
        { path: 'MCare21_Shell', roles: ['implementation', 'reference'] },
        { path: 'MCare21_Web', roles: ['runtime-verification'] }
      ]
    })
    const frontmatter = frontmatterOf(changed)
    expect(frontmatter).toContain('path: MCare21_Shell # main app')
    expect(frontmatter).toContain('pinned: true')
    expect(frontmatter).toContain('- implementation # primary role')
    expect(frontmatter).toContain('futureKey: keep me')
    expect(frontmatter).toContain('# or single-repo')
    expect(frontmatter).toContain('defaultAgent: claude # agent id')
    expect(frontmatter).not.toContain('MCare21_Api')
    expect(read(changed).config.repos).toEqual([
      { path: 'MCare21_Shell', roles: ['implementation', 'reference'] },
      { path: 'MCare21_Web', roles: ['runtime-verification'] }
    ])
    expect(changed.endsWith(NOTES)).toBe(true)
  })

  it('creates a new file that reads back to the same config', () => {
    const config: WorkspaceInstructionsConfig = {
      schemaVersion: 1,
      kind: 'single-repo',
      docs: { team: { externalFolder: '/Users/me/team docs' } },
      workSource: null,
      defaultAgent: 'inherit',
      roles: ['implementation'],
      repos: [{ path: '.', roles: ['implementation'] }]
    }
    const body = renderWorkspaceInstructionsBody({
      workspaceName: 'Shop',
      config,
      rules: [],
      docLinks: []
    })
    const created = write(null, config, body).text
    expect(created).toBe(
      [
        '---',
        'schemaVersion: 1',
        'kind: single-repo',
        'docs:',
        '  team:',
        '    externalFolder: /Users/me/team docs',
        'workSource: null',
        'defaultAgent: inherit',
        'roles: [implementation]',
        'repos:',
        '  - path: .',
        '    roles: [implementation]',
        '---',
        '',
        '<!-- orca-workspace:begin — generated from the settings above -->',
        '',
        '# Shop workspace',
        '',
        'Personal docs: [.personal-docs/](../.personal-docs/) — stories, analysis, plans, NOW.md, evidence',
        '',
        'Team docs: `/Users/me/team docs` — outside the workspace',
        '',
        '## Repositories',
        '',
        '- This repository — implementation',
        '',
        '<!-- orca-workspace:end -->',
        ''
      ].join('\n')
    )
    expect(read(created).config).toEqual(config)
    expect(write(created, config, body).changed).toBe(false)
  })

  it('adds a missing generated block after the frontmatter without moving the notes', () => {
    const text = '---\nschemaVersion: 1\nkind: multi-repo\n---\n\nnotes stay'
    expect(write(text, read(text).config, ['# X workspace']).text).toBe(
      '---\nschemaVersion: 1\nkind: multi-repo\n---\n\n<!-- orca-workspace:begin — generated from the settings above -->\n# X workspace\n<!-- orca-workspace:end -->\n\nnotes stay'
    )
  })

  it.each([
    ['an empty list', 'repos:\nroles:\ndocs:', true],
    ['a repo escaping the root', 'repos:\n  - path: ../outside', false],
    ['a duplicate repo', 'repos:\n  - path: a\n  - path: a', false],
    ['the root repo in a multi-repo workspace', 'repos:\n  - path: .', false],
    ['a relative external folder', 'docs:\n  team:\n    externalFolder: team-docs', false],
    [
      'a URL with credentials',
      'workSource:\n  provider: azure-devops\n  url: https://u:t@dev.azure.com/x',
      false
    ]
  ])('validates %s', (_name, yaml, valid) => {
    const text = `---\nschemaVersion: 1\nkind: multi-repo\n${yaml}\n---\n`
    expect(readWorkspaceInstructions(text).ok).toBe(valid)
  })

  it('requires a single-repo workspace to list exactly the root repo', () => {
    const text = '---\nschemaVersion: 1\nkind: single-repo\nrepos:\n  - path: app\n---\n'
    expect(readWorkspaceInstructions(text)).toMatchObject({ ok: false, error: 'invalid-config' })
  })

  it('returns errors instead of overwriting files it cannot read safely', () => {
    const head = '---\nschemaVersion: 1\nkind: multi-repo\n---\n'
    const open = '<!-- orca-workspace:begin — generated from the settings above -->\n'
    expect(readWorkspaceInstructions('no frontmatter')).toMatchObject({
      error: 'missing-frontmatter'
    })
    expect(readWorkspaceInstructions('---\nschemaVersion: 2\n---\n')).toMatchObject({
      error: 'unsupported-schema-version'
    })
    expect(readWorkspaceInstructions(`${head}${open}x\n`)).toMatchObject({
      error: 'unterminated-block'
    })
    const quoted = `${head}${open}a\n<!-- orca-workspace:end -->\n${open}b\n<!-- orca-workspace:end -->\n`
    expect(readWorkspaceInstructions(quoted)).toMatchObject({ error: 'duplicate-block' })
  })

  it('refuses any frontmatter edit when the YAML has an anchor or alias anywhere, even under a partly owned key', () => {
    const aliased = [
      '---',
      'schemaVersion: 1',
      'kind: multi-repo',
      'templates:',
      '  shell: &shell',
      '    path: MCare21_Shell',
      '    roles: [implementation]',
      'repos:',
      '  - *shell',
      '---',
      ''
    ].join('\n')
    const config = read(aliased).config
    expect(
      writeWorkspaceInstructions(aliased, {
        config: { ...config, repos: [...config.repos, { path: 'Web', roles: [] }] },
        generatedLines: []
      })
    ).toMatchObject({ ok: false, error: 'invalid-yaml' })
    // An alias under a key Aurox owns only in part (`docs`) still counts.
    const nested =
      '---\nschemaVersion: 1\nkind: multi-repo\nroles: &roles [a]\ndocs: {team: null, memberOptions: *roles}\n---\n'
    const nestedConfig = read(nested).config
    expect(
      writeWorkspaceInstructions(nested, {
        config: { ...nestedConfig, roles: ['b'] },
        generatedLines: []
      })
    ).toMatchObject({ ok: false, error: 'invalid-yaml' })
    // Nothing to change: the bytes stay, aliases or not.
    expect(frontmatterOf(write(aliased, config, []).text)).toBe(frontmatterOf(aliased))
  })

  it('refuses to replace an aliased map rather than drop its extra keys', () => {
    const text =
      '---\nschemaVersion: 1\nkind: multi-repo\nshared: &d\n  team: null\n  note: keep\ndocs: *d\n---\n'
    const config = read(text).config
    const result = writeWorkspaceInstructions(text, {
      config: { ...config, docs: { team: { folder: 'team-docs' } } },
      generatedLines: []
    })
    expect(result).toMatchObject({ ok: false, error: 'invalid-yaml' })
  })

  it('refuses an edit that a YAML alias would copy into another key', () => {
    const text =
      '---\nschemaVersion: 1\nkind: multi-repo\nroles: &r [a]\nrepos:\n  - path: x\n    roles: *r\n---\n'
    const config = read(text).config
    const result = writeWorkspaceInstructions(text, {
      config: { ...config, roles: ['b'] },
      generatedLines: []
    })
    expect(result).toMatchObject({ ok: false, error: 'invalid-yaml' })
  })

  it('refuses an edit that would change the value or comment of a key the member owns through an alias', () => {
    const text =
      '---\nschemaVersion: 1\nkind: multi-repo\ndefaultAgent: &agent inherit\nmemberDefault: *agent   # mine\n---\n'
    const config = read(text).config
    const result = writeWorkspaceInstructions(text, {
      config: { ...config, defaultAgent: 'claude' },
      generatedLines: []
    })
    expect(result).toMatchObject({ ok: false, error: 'invalid-yaml' })
  })
})
