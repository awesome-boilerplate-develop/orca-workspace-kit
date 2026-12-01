import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { Repo } from '../../../shared/repository/repo-types'
import { WORKTREE_CREATE_PREPARATION_LOCK_PREFIX } from '../../../shared/worktree/creation/create-preparation'
import { profileStateAccessMachineIdentity } from '../../persistence/profile-state/access/profile-state-access-identity'
import type { RuntimeStore } from '../construction/runtime-store-contract'
import {
  preparationOwnerExitedHere,
  resetStalePreparationCleanupForTests,
  startStalePreparationCleanup
} from '../../workspaces/creation/preparation/worktree-create-preparation-stale-cleanup'
import { RuntimeRepositorySettingsController } from './runtime-repository-settings-controller'

function git(cwd: string, ...args: string[]): string {
  return execFileSync('git', args, { cwd, encoding: 'utf8' })
}

/** A prepared checkout whose owner process has exited: stale cleanup may reclaim it unless it is preserved. */
function createOrphanedPreparation(root: string, repo: string): { path: string; reason: string } {
  const deadPid = spawnSync(process.execPath, ['-e', '']).pid
  const machine = profileStateAccessMachineIdentity()
  const reason = `${WORKTREE_CREATE_PREPARATION_LOCK_PREFIX}${deadPid}:session-1${machine ? `:machine=${machine}` : ''}`
  const path = join(root, '.orca-preparing', `${deadPid}-11111111-1111-4111-8111-111111111111`)
  mkdirSync(join(root, '.orca-preparing'), { recursive: true })
  git(repo, 'worktree', 'add', '--detach', path)
  git(repo, 'worktree', 'lock', '--reason', reason, path)
  return { path, reason }
}

describe('deregister-only project removal', () => {
  const roots: string[] = []
  afterEach(async () => {
    await resetStalePreparationCleanupForTests()
    for (const root of roots.splice(0)) {
      rmSync(root, { recursive: true, force: true })
    }
  })

  function setup(stop: () => Promise<unknown> = async () => undefined) {
    const root = realpathSync(mkdtempSync(join(tmpdir(), 'orca-deregister-')))
    roots.push(root)
    const repo = join(root, 'repo')
    mkdirSync(repo)
    git(repo, 'init', '-q', '-b', 'main')
    git(repo, 'config', 'user.email', 'test@example.com')
    git(repo, 'config', 'user.name', 'Test')
    writeFileSync(join(repo, 'README.md'), 'init\n')
    git(repo, 'add', 'README.md')
    git(repo, 'commit', '-q', '-m', 'init')
    const linked = join(root, 'linked')
    git(repo, 'worktree', 'add', '-q', '-b', 'feature', linked)
    const prepared = createOrphanedPreparation(root, repo)

    const row: Repo = { id: 'repo-1', path: repo, displayName: 'repo', badgeColor: '', addedAt: 0 }
    let rows: Repo[] = [row]
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: deregister reads only these store members.
    const store = {
      getRepos: () => rows,
      getRepoForHost: (id: string) => rows.find((entry) => entry.id === id) ?? null,
      removeProjectForHost: (removed: Repo) => {
        rows = rows.filter((entry) => entry.id !== removed.id)
      }
    } as unknown as RuntimeStore
    const controller = new RuntimeRepositorySettingsController({
      getStore: () => store,
      resolveRepo: async () => row,
      forgetTerminalTopology: () => {},
      stopProjectTerminals: stop,
      invalidateResolvedWorktrees: () => {},
      invalidateWorktreeScan: () => {},
      notifyReposChanged: () => {},
      notifyWorktreesChanged: () => {}
    })
    return { repo, linked, prepared, row, controller, rows: () => rows }
  }

  it('keeps every checkout folder and Git registration, and later stale cleanup never reclaims them', async () => {
    const { repo, linked, prepared, row, controller, rows } = setup()
    // Without the deregister-only preservation, this checkout is reclaimable.
    expect(preparationOwnerExitedHere(prepared.reason, repo, {})).toBe(true)

    await controller.remove(row, { deregisterOnly: true, expectedPath: repo })
    expect(rows()).toEqual([])

    // The next preparation (for example after re-adding the workspace) scans for stale checkouts first.
    await startStalePreparationCleanup('deregister-test', repo, {})
    await resetStalePreparationCleanupForTests()

    const registered = git(repo, 'worktree', 'list', '--porcelain')
    for (const path of [linked, prepared.path]) {
      expect(existsSync(join(path, '.git'))).toBe(true)
      expect(registered).toContain(`worktree ${path}\n`)
    }
    expect(registered).toContain(`locked ${prepared.reason}`)
  })

  it('keeps the project registered when a session does not confirm its stop or the row moved', async () => {
    const unstopped = setup(async () => {
      throw new Error('terminal_stop_unconfirmed')
    })
    await expect(
      unstopped.controller.remove(unstopped.row, { deregisterOnly: true })
    ).rejects.toThrow('terminal_stop_unconfirmed')
    expect(unstopped.rows()).toHaveLength(1)

    const moved = setup()
    await expect(
      moved.controller.remove(moved.row, { deregisterOnly: true, expectedPath: '/elsewhere' })
    ).rejects.toThrow('workspace_changed')
    expect(moved.rows()).toHaveLength(1)
  })
})
