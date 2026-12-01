import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { readMetadata, tryReadMetadata } from '../../../cli/runtime/profile/metadata'
import { dropForeignOrcaSessionEnv } from '../../../cli/runtime/profile/upstream-session-env'
import { RuntimeClient } from '../../../cli/runtime/client'
import { isUpstreamProfilePath } from './fork-profile-paths'

// A regression here lets this product read, drive or overwrite the real Orca's profile and runtime.
const roots: string[] = []
afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true })
  }
})

function profileWithRuntime(productId?: string): string {
  const root = mkdtempSync(join(tmpdir(), 'fork-identity-'))
  roots.push(root)
  writeFileSync(
    join(root, 'orca-runtime.json'),
    JSON.stringify({
      runtimeId: 'r',
      pid: 1,
      transports: [{ kind: 'unix', endpoint: join(root, 'o.sock') }],
      authToken: 't',
      startedAt: 1,
      ...(productId ? { productId } : {})
    })
  )
  return root
}

const UPSTREAM_SESSION = {
  ORCA_CLI_COMMAND: '/Applications/Orca.app/Contents/Resources/bin/orca',
  ORCA_TERMINAL_HANDLE: 'term_1',
  ORCA_APP_EXECUTABLE: '/Applications/Orca.app/Contents/MacOS/Orca',
  ORCA_RUNTIME_SOURCE_ID: 'upstream',
  ORCA_RUNTIME_SOURCE_INCARNATION: 'upstream-1',
  PATH: '/usr/bin'
}

describe('the CLI only inherits a session this product started', () => {
  it.each([
    ['upstream default', '/Users/me/Library/Application Support/orca'],
    ['upstream per-worktree dev', '/Users/me/Library/Application Support/orca-dev-wt/0a1b2c3d4e']
  ])('drops an %s profile and its launch overrides', (_label, profile) => {
    const env: NodeJS.ProcessEnv = { ...UPSTREAM_SESSION, ORCA_USER_DATA_PATH: profile }
    expect(dropForeignOrcaSessionEnv(env)).toBe(true)
    expect(env).toEqual({ PATH: '/usr/bin' })
  })

  it('drops a custom profile whose runtime belongs to upstream Orca', () => {
    const env: NodeJS.ProcessEnv = {
      ...UPSTREAM_SESSION,
      ORCA_USER_DATA_PATH: profileWithRuntime()
    }
    dropForeignOrcaSessionEnv(env)
    expect(env).toEqual({ PATH: '/usr/bin' })
  })

  it('keeps a custom profile whose live runtime is this product', () => {
    const profile = profileWithRuntime('dev.orca-workspace-kit.app')
    const env: NodeJS.ProcessEnv = { ...UPSTREAM_SESSION, ORCA_USER_DATA_PATH: profile }
    dropForeignOrcaSessionEnv(env)
    expect(env).toEqual({ PATH: '/usr/bin', ORCA_USER_DATA_PATH: profile })
  })

  it('keeps everything under this product’s own marker', () => {
    const env: NodeJS.ProcessEnv = {
      ...UPSTREAM_SESSION,
      ORCA_USER_DATA_PATH: '/Users/me/custom',
      ORCA_PRODUCT_ID: 'dev.orca-workspace-kit.app'
    }
    expect(dropForeignOrcaSessionEnv(env)).toBe(false)
    expect(env.ORCA_USER_DATA_PATH).toBe('/Users/me/custom')
  })
})

describe('an upstream terminal’s remote route never reaches this CLI', () => {
  it.each(['ORCA_PAIRING_CODE', 'ORCA_REMOTE_PAIRING', 'ORCA_ENVIRONMENT'])(
    'routes locally after dropping %s',
    (key) => {
      const saved = { ...process.env }
      try {
        Object.assign(process.env, UPSTREAM_SESSION, { [key]: 'orca://pair?code=upstream' })
        delete process.env.ORCA_PRODUCT_ID
        dropForeignOrcaSessionEnv(process.env)
        // RuntimeClient reads its default route from the process env, as the CLI entry does.
        expect(new RuntimeClient(profileWithRuntime()).isRemote).toBe(false)
      } finally {
        for (const name of Object.keys(process.env)) {
          if (!(name in saved)) {
            delete process.env[name]
          }
        }
        Object.assign(process.env, saved)
      }
    }
  )
})

describe('the CLI never connects to another product’s runtime', () => {
  it('refuses upstream runtime metadata and accepts its own', () => {
    const upstream = profileWithRuntime()
    expect(() => readMetadata(upstream)).toThrow(/another Orca app/)
    expect(tryReadMetadata(upstream)).toBeNull()
    expect(readMetadata(profileWithRuntime('dev.orca-workspace-kit.app')).runtimeId).toBe('r')
  })
})

describe('upstream profile paths use the target platform’s rules on any host', () => {
  it.each([
    ['darwin', '/Users/me/Library/Application Support/ORCA', true],
    ['darwin', '/Users/me/Library/Application Support/orca-dev-wt/abc', true],
    ['darwin', '/Users/me/Library/Application Support/Orca Workspace Kit', false],
    ['darwin', '/Users/me/Library/Application Support/orca-dev-wk', false],
    ['win32', 'C:\\Users\\me\\AppData\\Roaming\\Orca', true],
    ['win32', 'c:\\users\\me\\appdata\\roaming\\orca-dev-wt\\abc', true],
    ['win32', 'C:\\Users\\me\\AppData\\Roaming\\Orca Workspace Kit', false],
    ['linux', '/home/me/.config/orca', true],
    ['linux', '/home/me/.config/Orca', true],
    ['linux', '/home/me/.config/ORCA', false]
  ] as const)('%s %s → %s', (platform, path, expected) => {
    const home =
      platform === 'win32' ? 'C:\\Users\\me' : platform === 'darwin' ? '/Users/me' : '/home/me'
    const env = platform === 'win32' ? { APPDATA: 'C:\\Users\\me\\AppData\\Roaming' } : {}
    expect(isUpstreamProfilePath(path, platform, home, env)).toBe(expected)
  })
})
