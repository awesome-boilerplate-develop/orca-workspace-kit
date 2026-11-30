// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it } from 'vitest'
import { useAppStore } from '@/store/index'
import { TOGGLE_WORKSPACE_BOARD_EVENT } from '@/components/sidebar/workspace-board/surface/useWorkspaceBoardPanel'
import { getDefaultSettings } from '../../../../shared/orca-profiles/constants'
import { createAppCommandHandlers, type AppShortcutState } from './app-command-handlers'

// Invariant: away from rail pages the list commands act directly. The rail-page case is gone with the fork's rail.

const initial = useAppStore.getState()

function handlers(): Map<string, () => boolean> {
  const s = useAppStore.getState()
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the two list commands under test read only activeView/workspaceChromeActive and call actions.toggleSidebar, which is the store's own; the rest of the shortcut actions are never reached.
  const state = {
    activeView: s.activeView,
    activeWorktreeId: s.activeWorktreeId,
    actions: { toggleSidebar: () => useAppStore.getState().toggleSidebar() },
    creationLayoutActive: false,
    floatingWorkspaceShortcutsActive: false,
    floatingTerminalOpen: false,
    floatingVisibleTabCount: 0,
    keybindings: s.keybindings,
    openFloatingWorkspaceMaximized: () => {},
    pluginCommands: [],
    setFloatingTerminalOpen: () => {},
    terminalShortcutPolicy: undefined,
    workspaceChromeActive: false
  } as unknown as AppShortcutState
  return createAppCommandHandlers(state, undefined, 'app', true)
}

function setUp(railOn: boolean, sidebarOpen: boolean): void {
  useAppStore.setState({
    settings: {
      ...(initial.settings ?? getDefaultSettings('/fixture-home')),
      experimentalAppRail: railOn
    },
    activeView: 'terminal',
    sidebarOpen,
    sidebarWidth: 312,
    sidebarBody: 'workspaces'
  })
}

beforeEach(() => {
  useAppStore.setState(initial, true)
})
afterEach(() => {
  useAppStore.setState(initial, true)
})

it('elsewhere the list commands keep their behavior', () => {
  // Workspaces with the rail on, and a page with the rail off: Cmd+B toggles in place.
  setUp(true, true)
  handlers().get('sidebar.left.toggle')?.()
  expect(useAppStore.getState()).toMatchObject({ activeView: 'terminal', sidebarOpen: false })

  setUp(false, true)
  useAppStore.getState().openTaskPage()
  handlers().get('sidebar.left.toggle')?.()
  expect(useAppStore.getState()).toMatchObject({ activeView: 'tasks', sidebarOpen: false })

  // Settings: the board command is not claimed and fires nothing.
  setUp(true, true)
  useAppStore.setState({ activeView: 'settings' })
  let fired = 0
  const listener = (): void => {
    fired += 1
  }
  window.addEventListener(TOGGLE_WORKSPACE_BOARD_EVENT, listener)
  try {
    expect(handlers().get('workspace.openBoard')?.()).toBe(false)
  } finally {
    window.removeEventListener(TOGGLE_WORKSPACE_BOARD_EVENT, listener)
  }
  expect(fired).toBe(0)
})
