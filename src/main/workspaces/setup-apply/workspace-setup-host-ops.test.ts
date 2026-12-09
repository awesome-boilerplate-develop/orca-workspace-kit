import { execFileSync } from 'node:child_process'
import {
  existsSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createEmptyWorkspaceSetupDraft } from '../../../shared/workflow/workspace-setup-draft'
import { mergeScannedRepos } from '../../../shared/workflow/workspace-setup-scan-merge'
import {
  buildWorkspaceSetupPlan,
  workspaceSetupInspectRequest
} from '../../../shared/workflow/workspace-setup-plan'
import { classifyIgnoredRepos } from '../../../shared/workflow/workspace-setup-ignore-lines'
import type { WorkspaceSetupDraft } from '../../../shared/workflow/workspace-setup-draft'
import { agentsMdBlock } from '../../../shared/workspace-kit/workspace-managed-blocks'
import { getDiskBaselineSignature } from '../../../shared/file-write/disk-baseline-signature'
import type { WorkspaceFileEdit } from '../../../shared/workspace-kit/workspace-file-edit'
import { runWorkspaceSetupHostOp } from './workspace-setup-host-ops'

const roots: string[] = []

function git(cwd: string, ...args: string[]): string {
  return execFileSync(
    'git',
    [
      '-c',
      'user.name=t',
      '-c',
      'user.email=t@example.com',
      '-c',
      'init.defaultBranch=main',
      ...args
    ],
    { cwd, encoding: 'utf8' }
  )
}

function tempRoot(): string {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'orca-setup-host-')))
  roots.push(root)
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true })
  }
})

const AGENTS_BLOCK = { type: 'marked-block' as const, block: agentsMdBlock() }
const RULE_EDIT = { type: 'rule-file' as const, rule: { when: 'When coding', content: 'x\n' } }

/** A directory link that works without privilege on Windows too (a junction there). */
function linkDirectory(target: string, path: string): void {
  symlinkSync(target, path, 'junction')
}

/** File symlinks need privilege on standard Windows accounts; the caller skips that case when refused. */
function tryLinkFile(target: string, path: string): boolean {
  try {
    symlinkSync(target, path, 'file')
    return true
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'EPERM') {
      return false
    }
    throw error
  }
}

describe('workspace setup host ops', () => {
  it('never writes through a link, a hard link, into .git or into a child repository', async () => {
    const root = tempRoot()
    const outside = tempRoot()
    writeFileSync(join(outside, 'AGENTS.md'), '# someone else\n')
    const fileLinked = tryLinkFile(join(outside, 'AGENTS.md'), join(root, 'AGENTS.md'))
    linkDirectory(outside, join(root, '.workspace'))
    mkdirSync(join(root, 'apps', 'web'), { recursive: true })
    git(join(root, 'apps', 'web'), 'init', '-q')

    const edit = (path: string, change: typeof AGENTS_BLOCK | typeof RULE_EDIT = AGENTS_BLOCK) =>
      runWorkspaceSetupHostOp(root, root, { op: 'edit-file', path, edit: change })
    if (fileLinked) {
      await expect(edit('AGENTS.md')).rejects.toThrow('is a link')
    }
    await expect(edit('.workspace/rules/a.md', RULE_EDIT)).rejects.toThrow('is a link')
    await expect(
      runWorkspaceSetupHostOp(root, root, { op: 'remove-setup-drafts', files: [] })
    ).rejects.toThrow('is a link')
    // The host allowlist: only Orca's files, with Orca's own edit shapes, whatever the caller sends.
    await expect(edit('apps/web/AGENTS.md')).rejects.toThrow('does not touch')
    await expect(
      edit('AGENTS.md', { type: 'marked-block', block: { ...agentsMdBlock(), lines: ['rm -rf'] } })
    ).rejects.toThrow('does not touch')
    // Every segment is checked, also after a missing folder.
    const admit = (path: string) =>
      runWorkspaceSetupHostOp(root, root, {
        op: 'clone-admission',
        path,
        url: 'https://example.com/docs.git',
        branch: null
      })
    await expect(admit('apps/web/docs')).resolves.toEqual({
      status: 'refused',
      reason: 'apps/web is a repository; setup never writes inside it.'
    })
    await expect(admit('newdir/.git')).resolves.toMatchObject({ status: 'refused' })
    expect(readFileSync(join(outside, 'AGENTS.md'), 'utf8')).toBe('# someone else\n')

    // A hard link: writing in place would change the alias outside the root.
    const hard = tempRoot()
    writeFileSync(join(outside, 'shared.md'), '# shared\n')
    linkSync(join(outside, 'shared.md'), join(hard, 'AGENTS.md'))
    await expect(
      runWorkspaceSetupHostOp(hard, hard, {
        op: 'edit-file',
        path: 'AGENTS.md',
        edit: AGENTS_BLOCK
      })
    ).rejects.toThrow('hard links')
    expect(readFileSync(join(outside, 'shared.md'), 'utf8')).toBe('# shared\n')
  })

  it('reads each child repo’s branch, and a detached or unborn HEAD as unknown', async () => {
    const root = tempRoot()
    for (const name of ['docs', 'api', 'fresh']) {
      mkdirSync(join(root, name))
      git(join(root, name), 'init', '-q')
    }
    for (const name of ['docs', 'api']) {
      git(join(root, name), 'commit', '--allow-empty', '-q', '-m', 'first')
    }
    git(join(root, 'docs'), 'checkout', '-q', '-b', 'team/booking')
    git(join(root, 'api'), 'checkout', '-q', '--detach')
    mkdirSync(join(root, 'plain'))

    await expect(
      runWorkspaceSetupHostOp(root, root, {
        op: 'repo-branches',
        paths: ['docs', 'api', 'fresh', 'plain', 'missing']
      })
    ).resolves.toEqual({
      docs: 'team/booking',
      api: null,
      fresh: null,
      plain: null,
      missing: null
    })
    // With `remotes` each answer also carries the origin, credentials removed; no origin or no repo is null.
    git(
      join(root, 'docs'),
      'remote',
      'add',
      'origin',
      'https://user:secret@example.com/acme/docs.git'
    )
    const facts = await runWorkspaceSetupHostOp(root, root, {
      op: 'repo-branches',
      paths: ['docs', 'api', 'plain'],
      remotes: true
    })
    expect(facts).toEqual({
      docs: { branch: 'team/booking', remoteUrl: 'https://example.com/acme/docs.git' },
      api: { branch: null, remoteUrl: null },
      plain: { branch: null, remoteUrl: null }
    })
  })

  it('removes a claimed draft only while it is the file Orca read, and keeps everything else', async () => {
    const root = tempRoot()
    const setup = join(root, '.workspace', 'setup')
    mkdirSync(join(setup, 'archive'), { recursive: true })
    git(join(setup, 'archive'), 'init', '-q')
    writeFileSync(join(setup, 'setup-plan.json'), '{"by":"agent"}')
    writeFileSync(join(setup, 'rule-plan.json'), '{"by":"agent"}')
    writeFileSync(join(setup, 'notes.txt'), 'mine\n')
    const claimOf = (name: 'setup-plan.json' | 'rule-plan.json') => ({
      name,
      signature: getDiskBaselineSignature(readFileSync(join(setup, name), 'utf8'))
    })
    const claims = [claimOf('setup-plan.json'), claimOf('rule-plan.json')]
    // The member replaced the rule plan after Orca read it: it is no longer the agent's file.
    writeFileSync(join(setup, 'rule-plan.json'), '{"by":"member"}')
    const remove = () =>
      runWorkspaceSetupHostOp(root, root, { op: 'remove-setup-drafts', files: claims })
    await expect(remove()).resolves.toEqual({
      removed: ['setup-plan.json'],
      kept: ['rule-plan.json'],
      leftover: true
    })
    expect(readFileSync(join(setup, 'rule-plan.json'), 'utf8')).toBe('{"by":"member"}')
    expect(readFileSync(join(setup, 'notes.txt'), 'utf8')).toBe('mine\n')
    expect(git(join(setup, 'archive'), 'rev-parse', '--is-inside-work-tree').trim()).toBe('true')

    // The capped read never transfers an oversized draft.
    writeFileSync(join(setup, 'rule-plan.json'), 'x'.repeat(256 * 1024 + 1))
    await expect(runWorkspaceSetupHostOp(root, root, { op: 'read-setup-drafts' })).resolves.toEqual(
      {
        'setup-plan.json': { status: 'missing' },
        'rule-plan.json': { status: 'too-large' },
        'skill-plan.json': { status: 'missing' }
      }
    )

    rmSync(join(setup, 'notes.txt'))
    rmSync(join(setup, 'archive'), { recursive: true })
    rmSync(join(setup, 'rule-plan.json'))
    await expect(remove()).resolves.toEqual({ removed: [], kept: [], leftover: false })
    expect(existsSync(setup)).toBe(false)
  })

  it('keeps Orca’s .gitignore lines through Apply, a real rescan and a second Apply', async () => {
    const root = tempRoot()
    git(root, 'init', '-q')
    writeFileSync(join(root, '.gitignore'), 'vendor/\n')
    for (const repo of ['apps/web', 'vendor/lib']) {
      mkdirSync(join(root, repo), { recursive: true })
      git(join(root, repo), 'init', '-q')
    }
    const plan = async (draft: WorkspaceSetupDraft) =>
      buildWorkspaceSetupPlan({
        draft,
        workspaceName: 'acme',
        host: { supported: true },
        facts: await runWorkspaceSetupHostOp(root, root, workspaceSetupInspectRequest(draft)),
        kindConfirmed: true,
        rootRegisteredAsGit: true,
        registeredRepoPaths: new Set(),
        existingRules: []
      })
    // What detection does: real `git check-ignore`, then Orca's own lines discounted.
    const rescan = (draft: WorkspaceSetupDraft) => {
      const paths = ['apps/web', 'vendor/lib']
      let ignored = ''
      try {
        ignored = git(root, 'check-ignore', ...paths.map((path) => `${path}/`))
      } catch (error) {
        // check-ignore exits 1 when some paths are not ignored; its stdout still lists the ignored ones.
        ignored = error instanceof Error && 'stdout' in error ? String(error.stdout) : ''
      }
      const gitIgnored = new Set(
        ignored
          .split('\n')
          .filter(Boolean)
          .map((p) => p.replace(/\/$/, ''))
      )
      const gitignore = readFileSync(join(root, '.gitignore'), 'utf8')
      return mergeScannedRepos(draft, classifyIgnoredRepos(paths, gitIgnored, gitignore))
    }
    const applyGitignore = async (draft: WorkspaceSetupDraft) => {
      const task = (await plan(draft)).tasks.find((row) => row.id === 'gitignore')
      if (task?.op.type !== 'edit-file') {
        throw new Error('no .gitignore task')
      }
      await runWorkspaceSetupHostOp(root, root, {
        op: 'edit-file',
        path: '.gitignore',
        edit: task.op.edit
      })
      return task.changed
    }

    const draft = rescan(createEmptyWorkspaceSetupDraft('multi-repo', { rootHasGit: true }))
    expect(await applyGitignore(draft)).toBe(true)
    const afterFirst = readFileSync(join(root, '.gitignore'), 'utf8')
    expect(afterFirst).toContain('/apps/web/\n')
    expect(afterFirst).not.toContain('/vendor/lib/')

    expect(await applyGitignore(rescan(draft))).toBe(false)
    expect(readFileSync(join(root, '.gitignore'), 'utf8')).toBe(afterFirst)
    expect(git(root, 'status', '--porcelain', '--untracked-files=all')).not.toContain('apps/web')
  })

  it('leaves the folder skeleton with a .gitkeep only where empty, idempotently, never touching files', async () => {
    const root = tempRoot()
    git(root, 'init', '-q')
    // A planned rule whose row is skipped (only skeleton rows run below) must not cost the folder its .gitkeep.
    const draft: WorkspaceSetupDraft = {
      ...createEmptyWorkspaceSetupDraft('multi-repo', { rootHasGit: true }),
      rules: {
        skipped: false,
        decisions: [],
        files: [{ file: 'code.md', when: 'When coding', content: 'x\n', intent: 'create' }]
      }
    }
    mkdirSync(join(root, '.personal-docs'))
    writeFileSync(join(root, '.personal-docs/notes.md'), 'mine\n')
    const apply = async () => {
      const plan = buildWorkspaceSetupPlan({
        draft,
        workspaceName: 'acme',
        host: { supported: true },
        facts: await runWorkspaceSetupHostOp(root, root, workspaceSetupInspectRequest(draft)),
        kindConfirmed: true,
        rootRegisteredAsGit: true,
        registeredRepoPaths: new Set(),
        existingRules: []
      })
      const rows = plan.tasks.filter((task) => task.id.startsWith('gitkeep:') && task.changed)
      for (const row of rows) {
        if (row.op.type !== 'create-dir') {
          throw new Error(`unexpected ${row.op.type}`)
        }
        await runWorkspaceSetupHostOp(root, root, {
          op: 'ensure-dir',
          path: row.op.path,
          gitkeep: row.op.gitkeep
        })
      }
      return rows.map((row) => row.target)
    }

    expect(await apply()).toEqual(['.personal-docs/stories/.gitkeep', '.workspace/rules/.gitkeep'])
    expect(git(root, 'status', '--porcelain', '--untracked-files=all')).toBe(
      '?? .personal-docs/notes.md\n?? .personal-docs/stories/.gitkeep\n?? .workspace/rules/.gitkeep\n'
    )
    expect(readFileSync(join(root, '.workspace/rules/.gitkeep'), 'utf8')).toBe('')
    expect(await apply()).toEqual([])

    // A folder that later holds files keeps its .gitkeep; a folder with files never gets one.
    writeFileSync(join(root, '.workspace/rules/code.md'), 'rule\n')
    rmSync(join(root, '.personal-docs/stories/.gitkeep'))
    writeFileSync(join(root, '.personal-docs/stories/s1.md'), 'story\n')
    expect(await apply()).toEqual([])
    await runWorkspaceSetupHostOp(root, root, {
      op: 'ensure-dir',
      path: '.personal-docs/stories',
      gitkeep: true
    })
    expect(existsSync(join(root, '.workspace/rules/.gitkeep'))).toBe(true)
    expect(existsSync(join(root, '.personal-docs/stories/.gitkeep'))).toBe(false)
    expect(readFileSync(join(root, '.personal-docs/notes.md'), 'utf8')).toBe('mine\n')
    await expect(
      runWorkspaceSetupHostOp(root, root, { op: 'ensure-dir', path: 'src', gitkeep: true })
    ).rejects.toThrow('does not touch')
  })

  it('refuses to rewrite a file that is not lossless UTF-8 text', async () => {
    const root = tempRoot()
    writeFileSync(join(root, 'AGENTS.md'), '# Team\n')
    const first = await runWorkspaceSetupHostOp(root, root, {
      op: 'edit-file',
      path: 'AGENTS.md',
      edit: AGENTS_BLOCK
    })
    expect(first).toEqual({ status: 'written' })
    writeFileSync(join(root, 'AGENTS.md'), Buffer.from([0xff, 0xfe, 0x00]))
    await expect(
      runWorkspaceSetupHostOp(root, root, {
        op: 'edit-file',
        path: 'AGENTS.md',
        edit: AGENTS_BLOCK
      })
    ).rejects.toThrow('not UTF-8')
  })

  it('never overwrites a file it may only create, nor one changed since the settings were read', async () => {
    const root = tempRoot()
    mkdirSync(join(root, '.workspace', 'rules'), { recursive: true })
    writeFileSync(join(root, '.workspace', 'rules', 'a.md'), '---\nwhen: Theirs\n---\n\ntheirs\n')
    await expect(
      runWorkspaceSetupHostOp(root, root, {
        op: 'edit-file',
        path: '.workspace/rules/a.md',
        edit: RULE_EDIT,
        expect: { kind: 'absent' }
      })
    ).resolves.toEqual({ status: 'conflict', reason: 'exists' })
    expect(readFileSync(join(root, '.workspace', 'rules', 'a.md'), 'utf8')).toContain('theirs')
    // A write that already landed (interrupted before the row was marked done) is complete, not a conflict.
    writeFileSync(join(root, '.workspace', 'rules', 'b.md'), '---\nwhen: When coding\n---\n\nx\n')
    await expect(
      runWorkspaceSetupHostOp(root, root, {
        op: 'edit-file',
        path: '.workspace/rules/b.md',
        edit: RULE_EDIT,
        expect: { kind: 'absent' }
      })
    ).resolves.toEqual({ status: 'unchanged' })

    writeFileSync(join(root, 'AGENTS.md'), '# Team, edited elsewhere\n')
    await expect(
      runWorkspaceSetupHostOp(root, root, {
        op: 'edit-file',
        path: 'AGENTS.md',
        edit: AGENTS_BLOCK,
        expect: { kind: 'signature', signature: getDiskBaselineSignature('# Team\n') }
      })
    ).resolves.toEqual({ status: 'conflict', reason: 'baseline' })
    expect(readFileSync(join(root, 'AGENTS.md'), 'utf8')).toBe('# Team, edited elsewhere\n')
  })
  it('splices saved rule lines on disk, fenced to the text read, and deletes a file left owned-empty', async () => {
    const root = tempRoot()
    const dir = join(root, '.workspace', 'rules')
    mkdirSync(dir, { recursive: true })
    const text = '---\nwhen: When coding\n---\n\nKeep this prose.\n- one\n- two\n'
    writeFileSync(join(dir, 'a.md'), text)
    const one = text.indexOf('- one')
    const run = (path: string, signature: string, edit: WorkspaceFileEdit) =>
      runWorkspaceSetupHostOp(root, root, {
        op: 'edit-file',
        path,
        edit,
        expect: { kind: 'signature', signature: getDiskBaselineSignature(signature) }
      })
    const splice = (start: number, end: number, was: string, text: string): WorkspaceFileEdit => ({
      type: 'splice-file',
      splices: [{ start, end, was, text }]
    })
    // Edited since the rerun read it: refused, nothing written.
    await expect(
      run('.workspace/rules/a.md', 'older text', splice(one, one + 5, '- one', '- uno'))
    ).resolves.toEqual({ status: 'conflict', reason: 'baseline' })
    expect(readFileSync(join(dir, 'a.md'), 'utf8')).toBe(text)
    // A range that no longer holds what was planned is refused, never applied elsewhere.
    await expect(
      run('.workspace/rules/a.md', text, splice(one, one + 5, '- two', '- uno'))
    ).rejects.toThrow(/no longer holds/)
    expect(readFileSync(join(dir, 'a.md'), 'utf8')).toBe(text)
    await expect(
      run('.workspace/rules/a.md', text, splice(one, one + 5, '- one', '- uno'))
    ).resolves.toEqual({ status: 'written' })
    expect(readFileSync(join(dir, 'a.md'), 'utf8')).toBe(text.replace('- one', '- uno'))
    // Only Aurox's own frontmatter is left: the file goes away.
    const only = '---\nwhen: When testing\n---\n\n- only\n'
    writeFileSync(join(dir, 'b.md'), only)
    const at = only.indexOf('- only')
    const cut: WorkspaceFileEdit = {
      type: 'splice-file',
      splices: [{ start: at, end: only.length, was: '- only\n', text: '' }],
      deleteWhenOwnedEmpty: true
    }
    await expect(run('.workspace/rules/b.md', only, cut)).resolves.toEqual({ status: 'written' })
    expect(existsSync(join(dir, 'b.md'))).toBe(false)
    // A member's comment in the frontmatter is not Aurox's: the file stays, minus the lines.
    const noted = '---\n# keep me\nwhen: When testing\n---\n\n- only\n'
    writeFileSync(join(dir, 'c.md'), noted)
    const cutNoted: WorkspaceFileEdit = {
      type: 'splice-file',
      splices: [{ start: noted.indexOf('- only'), end: noted.length, was: '- only\n', text: '' }],
      deleteWhenOwnedEmpty: true
    }
    await expect(run('.workspace/rules/c.md', noted, cutNoted)).resolves.toEqual({
      status: 'written'
    })
    expect(readFileSync(join(dir, 'c.md'), 'utf8')).toBe(
      '---\n# keep me\nwhen: When testing\n---\n\n'
    )
    expect(existsSync(join(dir, 'a.md'))).toBe(true)
  })
})
