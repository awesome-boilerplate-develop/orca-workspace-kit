import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type {
  WorkspaceSetupSkillWork,
  WorkspaceSetupSkillsApplyResult
} from '../../../shared/workflow/workspace-setup-skills-types'
import { runWorkspaceSetupHostOp } from './workspace-setup-host-ops'

const roots: string[] = []

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true })
  }
})

function tempDir(): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'orca-skills-')))
  roots.push(dir)
  return dir
}

function write(path: string, text: string): void {
  mkdirSync(join(path, '..'), { recursive: true })
  writeFileSync(path, text)
}

/** A root with two child repos (a `.git` folder is all a repo boundary needs here). */
function workspace() {
  const root = tempDir()
  for (const repo of ['api', 'tests']) {
    mkdirSync(join(root, repo, '.git'), { recursive: true })
  }
  write(join(root, 'tests/.claude/skills/generate/SKILL.md'), '# Generate\n')
  write(join(root, 'tests/.claude/skills/generate/scripts/run.sh'), 'echo run\n')
  write(
    join(root, 'tests/.claude/agents/framework-reviewer.md'),
    '---\nname: framework-reviewer\n---\n'
  )
  write(join(root, 'api/.claude/skills/review/SKILL.md'), '# Review\n')
  return root
}

const REPOS = ['api', 'tests']

async function apply(
  root: string,
  items: WorkspaceSetupSkillWork[],
  options: { dryRun?: boolean; repos?: string[] } = {}
): Promise<WorkspaceSetupSkillsApplyResult> {
  return runWorkspaceSetupHostOp(root, root, {
    op: 'skills-apply',
    repos: options.repos ?? REPOS,
    items,
    ...(options.dryRun ? { dryRun: true } : {})
  })
}

const linkSkill = (repo: string, name: string, prefix: string): WorkspaceSetupSkillWork => ({
  action: 'link',
  kind: 'skill',
  name,
  repo,
  prefix
})

describe('skill and subagent links', () => {
  it('links a repo skill and subagent into the root and keeps a second apply unchanged', async () => {
    const root = workspace()
    const items: WorkspaceSetupSkillWork[] = [
      linkSkill('tests', 'generate', 'autotest'),
      {
        action: 'link',
        kind: 'agent',
        name: 'framework-reviewer',
        repo: 'tests',
        prefix: 'autotest'
      }
    ]
    const first = await apply(root, items)
    expect(first.outcomes.map((o) => o.status)).toEqual(['written', 'written'])
    const link = join(root, '.claude/skills/autotest-generate')
    expect(readFileSync(join(link, 'scripts/run.sh'), 'utf8')).toBe('echo run\n')
    expect(
      readFileSync(join(root, '.claude/agents/autotest-framework-reviewer.md'), 'utf8')
    ).toContain('framework-reviewer')
    if (process.platform !== 'win32') {
      expect(readlinkSync(link)).toBe('../../tests/.claude/skills/generate')
    }
    expect((await apply(root, items)).outcomes.map((o) => o.status)).toEqual([
      'unchanged',
      'unchanged'
    ])
  })

  it('a dry run answers without writing', async () => {
    const root = workspace()
    const result = await apply(root, [linkSkill('tests', 'generate', 'autotest')], { dryRun: true })
    expect(result.outcomes[0].status).toBe('pending')
    expect(existsSync(join(root, '.claude'))).toBe(false)
  })

  it('refuses names and prefixes that could leave the .claude folders', async () => {
    const root = workspace()
    const result = await apply(root, [
      linkSkill('tests', '../../escape', 'autotest'),
      linkSkill('tests', 'a/b', 'autotest'),
      linkSkill('tests', 'generate', '../up'),
      linkSkill('tests', 'generate', 'Au')
    ])
    expect(result.outcomes.every((o) => o.status === 'skipped')).toBe(true)
    expect(existsSync(join(root, '.claude'))).toBe(false)
    expect(existsSync(join(root, '..', 'escape'))).toBe(false)
  })

  it('refuses a repo that is not listed or leaves the root', async () => {
    const root = workspace()
    const unlisted = await apply(root, [linkSkill('tests', 'generate', 'autotest')], {
      repos: ['api']
    })
    expect(unlisted.outcomes[0].status).toBe('skipped')
    await expect(
      apply(root, [linkSkill('../outside', 'x', 'autotest')], { repos: ['../outside'] })
    ).rejects.toThrow(/does not touch/)
    expect(existsSync(join(root, '.claude'))).toBe(false)
  })

  it('never writes through a linked .claude folder', async () => {
    const root = workspace()
    const outside = tempDir()
    symlinkSync(outside, join(root, '.claude'), 'junction')
    const result = await apply(root, [linkSkill('tests', 'generate', 'autotest')])
    expect(result.outcomes[0]).toMatchObject({ status: 'skipped' })
    expect(result.outcomes[0].reason).toMatch(/is a link/)
    expect(existsSync(join(outside, 'skills'))).toBe(false)
  })

  it('never writes through a linked skills folder inside .claude', async () => {
    const root = workspace()
    const outside = tempDir()
    mkdirSync(join(root, '.claude'))
    symlinkSync(outside, join(root, '.claude/skills'), 'junction')
    const result = await apply(root, [linkSkill('tests', 'generate', 'autotest')])
    expect(result.outcomes[0].status).toBe('skipped')
    expect(existsSync(join(outside, 'autotest-generate'))).toBe(false)
  })

  it('refuses a target that is itself a link out of the repo', async () => {
    const root = workspace()
    const outside = tempDir()
    write(join(outside, 'SKILL.md'), '# elsewhere\n')
    symlinkSync(outside, join(root, 'tests/.claude/skills/escape'), 'junction')
    const result = await apply(root, [linkSkill('tests', 'escape', 'autotest')])
    expect(result.outcomes[0].status).toBe('skipped')
    expect(existsSync(join(root, '.claude/skills/autotest-escape'))).toBe(false)
  })

  it('never overwrites what Aurox did not create', async () => {
    const root = workspace()
    write(join(root, '.claude/skills/autotest-generate/SKILL.md'), 'mine\n')
    write(join(root, '.claude/agents/autotest-framework-reviewer.md'), 'mine too\n')
    const result = await apply(root, [
      linkSkill('tests', 'generate', 'autotest'),
      {
        action: 'link',
        kind: 'agent',
        name: 'framework-reviewer',
        repo: 'tests',
        prefix: 'autotest'
      }
    ])
    expect(result.outcomes.map((o) => o.status)).toEqual(['skipped', 'skipped'])
    expect(result.outcomes[0].reason).toMatch(/already exists in the root/)
    expect(readFileSync(join(root, '.claude/skills/autotest-generate/SKILL.md'), 'utf8')).toBe(
      'mine\n'
    )
    expect(readFileSync(join(root, '.claude/agents/autotest-framework-reviewer.md'), 'utf8')).toBe(
      'mine too\n'
    )
  })

  it('leaves a link that points somewhere else', async () => {
    const root = workspace()
    mkdirSync(join(root, '.claude/skills'), { recursive: true })
    symlinkSync(
      join(root, 'api/.claude/skills/review'),
      join(root, '.claude/skills/autotest-generate'),
      'junction'
    )
    const result = await apply(root, [linkSkill('tests', 'generate', 'autotest')])
    expect(result.outcomes[0].status).toBe('skipped')
    expect(result.outcomes[0].reason).toMatch(/points elsewhere/)
  })

  it('removes a link Aurox made and never its target, and leaves anything else', async () => {
    const root = workspace()
    await apply(root, [
      linkSkill('tests', 'generate', 'autotest'),
      linkSkill('api', 'review', 'api')
    ])
    write(join(root, '.claude/skills/api-other/SKILL.md'), 'mine\n')
    const result = await apply(root, [
      { action: 'unlink', kind: 'skill', name: 'generate', repo: 'tests', prefix: 'autotest' },
      { action: 'unlink', kind: 'skill', name: 'other', repo: 'api', prefix: 'api' }
    ])
    expect(result.outcomes.map((o) => o.status)).toEqual(['written', 'skipped'])
    expect(lstatSyncOrNull(join(root, '.claude/skills/autotest-generate'))).toBeNull()
    expect(readFileSync(join(root, 'tests/.claude/skills/generate/SKILL.md'), 'utf8')).toBe(
      '# Generate\n'
    )
    expect(readFileSync(join(root, '.claude/skills/api-other/SKILL.md'), 'utf8')).toBe('mine\n')
    expect(lstatSyncOrNull(join(root, '.claude/skills/api-review'))).not.toBeNull()
  })
})

function lstatSyncOrNull(path: string) {
  try {
    return lstatSync(path)
  } catch {
    return null
  }
}

describe('skill and subagent copies', () => {
  it('copies a skill folder and a subagent, then keeps them on the next apply', async () => {
    const root = workspace()
    const items: WorkspaceSetupSkillWork[] = [
      { action: 'copy', kind: 'skill', name: 'generate', from: 'tests' },
      { action: 'copy', kind: 'agent', name: 'framework-reviewer', from: 'tests' }
    ]
    expect((await apply(root, items)).outcomes.map((o) => o.status)).toEqual(['written', 'written'])
    expect(lstatSync(join(root, '.claude/skills/generate')).isSymbolicLink()).toBe(false)
    expect(readFileSync(join(root, '.claude/skills/generate/scripts/run.sh'), 'utf8')).toBe(
      'echo run\n'
    )
    const again = await apply(
      root,
      items.map((item): WorkspaceSetupSkillWork =>
        item.action === 'copy' ? { ...item, alreadyCopied: true } : item
      )
    )
    expect(again.outcomes.map((o) => o.status)).toEqual(['unchanged', 'unchanged'])
  })

  it('never overwrites an existing entry of the root', async () => {
    const root = workspace()
    write(join(root, '.claude/skills/generate/SKILL.md'), 'root owns this\n')
    const result = await apply(root, [
      { action: 'copy', kind: 'skill', name: 'generate', from: 'tests' }
    ])
    expect(result.outcomes[0].status).toBe('skipped')
    expect(readFileSync(join(root, '.claude/skills/generate/SKILL.md'), 'utf8')).toBe(
      'root owns this\n'
    )
  })

  it('stops a copy that holds a secret, naming the file and line but not the value', async () => {
    const root = workspace()
    write(
      join(root, 'tests/.claude/skills/generate/scripts/env.sh'),
      'a=1\nexport token=ghp_abcdefghijklmnopqrstuvwxyz0123456789\n'
    )
    const result = await apply(root, [
      { action: 'copy', kind: 'skill', name: 'generate', from: 'tests' }
    ])
    expect(result.outcomes[0].status).toBe('skipped')
    expect(result.outcomes[0].reason).toBe(
      'Looks like a secret in tests/.claude/skills/generate/scripts/env.sh:2'
    )
    expect(existsSync(join(root, '.claude/skills/generate'))).toBe(false)
  })

  it('refuses to copy a skill that holds a link', async () => {
    const root = workspace()
    symlinkSync(tempDir(), join(root, 'tests/.claude/skills/generate/ref'), 'junction')
    const result = await apply(root, [
      { action: 'copy', kind: 'skill', name: 'generate', from: 'tests' }
    ])
    expect(result.outcomes[0].status).toBe('skipped')
    expect(existsSync(join(root, '.claude/skills/generate'))).toBe(false)
  })
})
