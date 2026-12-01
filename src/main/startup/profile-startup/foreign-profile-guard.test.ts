import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { platformAppDataPath } from '../../../shared/app-lifecycle/identity/fork-profile-paths'
import { claimProcessEnvForThisProduct, describeForeignProfile } from './foreign-profile-guard'

// A regression here lets this desktop open, migrate or overwrite the real Orca's profile.
const roots: string[] = []
afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true })
  }
})

function customProfile(productId?: string): string {
  const root = mkdtempSync(join(tmpdir(), 'foreign-profile-'))
  roots.push(root)
  writeFileSync(
    join(root, 'orca-runtime.json'),
    JSON.stringify({ runtimeId: 'r', ...(productId ? { productId } : {}) })
  )
  return root
}

describe('desktop profile ingress', () => {
  const appData = platformAppDataPath(process.platform, homedir(), process.env)

  it('refuses upstream’s per-worktree dev profile and a custom profile its runtime owns', () => {
    expect(describeForeignProfile(join(appData, 'orca-dev-wt', 'abc123'), appData)).toMatch(
      /upstream Orca/
    )
    expect(describeForeignProfile(customProfile(), appData)).toMatch(/another Orca app/)
  })

  it('opens a custom profile this product’s runtime owns', () => {
    expect(describeForeignProfile(customProfile('dev.orca-workspace-kit.app'), appData)).toBeNull()
  })

  it('drops launch overrides inherited from another Orca app’s terminal', () => {
    const env: NodeJS.ProcessEnv = {
      ORCA_APP_EXECUTABLE: '/Applications/Orca.app/Contents/MacOS/Orca',
      ORCA_OPEN_COMMAND: 'open -a Orca',
      ORCA_AGENT_HOOK_PORT: '1'
    }
    claimProcessEnvForThisProduct(env)
    expect(env).toEqual({ ORCA_PRODUCT_ID: 'dev.orca-workspace-kit.app' })
  })
})
