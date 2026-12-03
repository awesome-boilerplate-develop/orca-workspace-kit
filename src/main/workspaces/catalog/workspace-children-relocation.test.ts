import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { Repo } from '../../../shared/repository/repo-types'
import {
  applyRepoMoves,
  planChildRelocation,
  rebaseChildPath
} from './workspace-children-relocation'

const dirs: string[] = []
afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

function repo(id: string, path: string): Repo {
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the code under test reads only id, path, displayName and kind.
  return { id, path, displayName: id, kind: 'git', badgeColor: '#000', addedAt: 0 } as Repo
}

describe('workspace children relocation', () => {
  it('keeps each child at its relative path under the new root, with the case of the registered path', () => {
    expect(rebaseChildPath('/old/ws', '/new/ws', '/old/ws/apps/api')).toBe(
      join('/new/ws', 'apps', 'api')
    )
    expect(rebaseChildPath('/old/ws', '/new/ws', '/elsewhere/api')).toBeNull()
  })

  it('reports the child that is absent from the new folder and writes nothing', async () => {
    const base = realpathSync(mkdtempSync(join(tmpdir(), 'owk-children-')))
    dirs.push(base)
    mkdirSync(join(base, 'new', 'api'), { recursive: true })
    mkdirSync(join(base, 'new', 'sso'), { recursive: true })
    execFileSync('git', ['init', '-q'], { cwd: join(base, 'new', 'api') })
    const root = repo('root', join(base, 'old'))
    const repos = [
      root,
      repo('api', join(base, 'old', 'api')),
      repo('sso', join(base, 'old', 'sso'))
    ]
    const plan = await planChildRelocation({ getRepos: () => repos }, root, join(base, 'new'))
    if (plan === 'unavailable') {
      throw new Error('git unavailable')
    }
    expect(plan.map((c) => [c.repoId, c.problem])).toEqual([
      ['api', null],
      ['sso', 'not-a-repository']
    ])
    expect(repos.map((r) => r.path)).toEqual([
      join(base, 'old'),
      join(base, 'old', 'api'),
      join(base, 'old', 'sso')
    ])
  })

  it('puts every repo back when one cannot be updated', () => {
    const rows = [repo('root', '/old/ws'), repo('api', '/old/ws/api'), repo('sso', '/old/ws/sso')]
    const renamed: string[] = []
    const store = {
      updateRepo: (target: Repo, updates: { path?: string }) => {
        const row = rows.find((r) => r.id === target.id)
        if (!row || (target.id === 'sso' && updates.path?.startsWith('/new'))) {
          return null
        }
        row.path = updates.path ?? row.path
        return { ...row }
      },
      migrateWorktreeIdentity: () => {}
    }
    const moved = applyRepoMoves(
      store,
      rows.map((row) => ({ repo: { ...row }, newPath: row.path.replace('/old', '/new') })),
      (id) => renamed.push(id)
    )
    expect(moved).toBeNull()
    expect(rows.map((r) => r.path)).toEqual(['/old/ws', '/old/ws/api', '/old/ws/sso'])
    expect(renamed).toEqual([])
  })
})
