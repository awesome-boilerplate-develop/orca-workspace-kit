import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { nativeChatMarksNewMessages } from '../../shared/native-chat/settings/native-chat-appearance-settings'
import {
  closeTestStores,
  createStore,
  dataFile,
  readPersistedState,
  testState,
  writeDataFile,
  writePersistedStateJson
} from './persistence-test-harness'
import { profileStateDatabaseFile } from '../../shared/orca-profiles/profile-state-storage-paths'
import {
  updateAgentHookSettingsFromProfileState,
  updateAgentHookSettingsInProfileState
} from './profile-state/offline-access/profile-state-offline-settings'
import { initializeNewOrcaProfileState } from '../orca-profiles/storage/new-profile-state'
import { getOrcaProfileDataFile } from '../orca-profiles/profile-storage-paths'

vi.mock('electron', () => ({
  app: { getPath: () => testState.dir },
  safeStorage: { isEncryptionAvailable: () => false }
}))

describe('existing-profile default cohorts', () => {
  beforeEach(() => {
    testState.dir = mkdtempSync(join(tmpdir(), 'orca-default-cohorts-'))
  })

  afterEach(async () => {
    await closeTestStores()
    rmSync(testState.dir, { recursive: true, force: true })
  })

  const legacyProfile = (settings: Record<string, unknown>) => ({
    schemaVersion: 1,
    repos: [],
    worktreeMeta: {},
    settings,
    ui: {},
    githubCache: { pr: {}, issue: {} },
    workspaceSession: {}
  })

  // Workflow fork: the app rail is gone, so no profile or settings write may turn it (or Activity Center) on.
  it('keeps the app rail off for new, opted-in and telemetry-only profiles', async () => {
    const fresh = createStore()
    expect(fresh.getSettings().experimentalAppRail).toBe(false)
    fresh.updateSettings({ experimentalAppRail: true, experimentalActivityCenter: true })
    expect(fresh.getSettings().experimentalAppRail).toBe(false)
    expect(fresh.getSettings().experimentalActivityCenter).toBe(false)
    await fresh.flushAsync()
    await closeTestStores()

    writeDataFile(legacyProfile({ experimentalAppRail: true, experimentalActivityCenter: true }))
    const optedIn = createStore()
    expect(optedIn.getSettings().experimentalAppRail).toBe(false)
    expect(optedIn.getSettings().experimentalActivityCenter).toBe(false)
    await optedIn.flushAsync()
    await closeTestStores()
    expect(createStore().getSettings().experimentalAppRail).toBe(false)
    await closeTestStores()

    writeDataFile({
      settings: {
        telemetry: { optedIn: true, existedBeforeTelemetryRelease: true, installId: 'install-1' }
      }
    })
    expect(createStore().getSettings().experimentalAppRail).toBe(false)
  })

  it('marks new chat messages only for existing profiles without a choice', async () => {
    const fresh = createStore()
    expect(nativeChatMarksNewMessages(fresh.getSettings())).toBe(false)
    await fresh.flushAsync()
    await closeTestStores()
    expect(nativeChatMarksNewMessages(createStore().getSettings())).toBe(false)
    await closeTestStores()

    writeDataFile(legacyProfile({ theme: 'dark' }))
    const existing = createStore()
    expect(nativeChatMarksNewMessages(existing.getSettings())).toBe(true)
    await existing.flushAsync()
    await closeTestStores()
    expect(nativeChatMarksNewMessages(createStore().getSettings())).toBe(true)
    await closeTestStores()

    writeDataFile(legacyProfile({ nativeChatMarkNewMessages: false }))
    expect(nativeChatMarksNewMessages(createStore().getSettings())).toBe(false)
  })

  it('keeps New messages on for an existing profile after an offline write that spreads defaults', async () => {
    writePersistedStateJson(dataFile(), JSON.stringify(legacyProfile({ theme: 'dark' })))
    updateAgentHookSettingsInProfileState(
      {
        dataFile: dataFile(),
        databaseFile: profileStateDatabaseFile(testState.dir),
        profileId: 'persistence-test'
      },
      true
    )
    const settings = createStore().getSettings()
    expect(settings.agentStatusHooksEnabled).toBe(true)
    expect(nativeChatMarksNewMessages(settings)).toBe(true)
  })

  it('starts New messages off for profiles created before their first load', async () => {
    initializeNewOrcaProfileState('created', undefined, testState.dir)
    expect(
      readPersistedState(getOrcaProfileDataFile('created', testState.dir), 'created').settings
        .nativeChatMarkNewMessages
    ).toBe(false)

    updateAgentHookSettingsFromProfileState(
      {
        dataFile: dataFile(),
        databaseFile: profileStateDatabaseFile(testState.dir),
        profileId: 'persistence-test'
      },
      true
    )
    expect(nativeChatMarksNewMessages(createStore().getSettings())).toBe(false)
  })
})
