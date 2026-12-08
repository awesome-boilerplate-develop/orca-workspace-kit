import { removeWorktreeViaStore } from '../terminal/input/dead-terminal'
import { dismissSetupScriptPrompts } from '../workspaces/sidebar/sidebar-setup-prompt'
import type { Page } from '@stablyai/playwright-test'
import { test } from '../desktop/electron-fixtures/orca-app'
import { expect } from '@stablyai/playwright-test'
import {
  ensureTerminalVisible,
  getActiveWorktreeId,
  switchToWorktree,
  waitForActiveWorktree,
  waitForSessionReady
} from '../desktop/renderer-probes/store'
import { createTerminalTabFromMenu } from '../terminal/layout/terminal-tab-menu'
import { waitForActivePanePtyId } from '../terminal/input/terminal'
import {
  execInTerminal,
  waitForActiveTerminalManager,
  waitForTerminalOutput
} from '../terminal/layout/terminal-pane-operations'
import { splitMarkerEchoCommand } from '../terminal/input/terminal-marker-echo-command'
import { waitForPtyShellEcho } from '../terminal/lifecycle/terminal-pty-readiness'

// The sidebar lists worktrees only under a workspace tab, so open the composer the way its other entry points do.
async function createWorkspace(page: Page, name: string): Promise<void> {
  await page.evaluate(() =>
    window.__store!.getState().openModal('new-workspace-composer', { telemetrySource: 'sidebar' })
  )
  const dialog = page.getByRole('dialog', { name: /Create (Workspace|Worktree)/i })
  await expect(dialog).toBeVisible()
  await dialog.getByPlaceholder(/Type a name/i).fill(name)
  await dialog.getByRole('button', { name: /Create (Workspace|Worktree)/i }).click()
  await expect(dialog).toBeHidden({ timeout: 20_000 })
}

test('creates a worktree, keeps its terminal isolated, and switches back @golden', async ({
  orcaPage
}) => {
  test.setTimeout(180_000)
  await waitForSessionReady(orcaPage)
  await dismissSetupScriptPrompts(orcaPage)
  const originalWorktreeId = await waitForActiveWorktree(orcaPage)
  await waitForActiveTerminalManager(orcaPage, 30_000)
  const parentPtyId = await waitForActivePanePtyId(orcaPage)
  const workspaceName = `golden-switch-${Date.now()}`
  let childWorktreeId: string | null = null

  try {
    await createWorkspace(orcaPage, workspaceName)
    await expect
      .poll(() => getActiveWorktreeId(orcaPage), {
        timeout: 30_000,
        message: 'store did not activate the new worktree'
      })
      .not.toBe(originalWorktreeId)
    childWorktreeId = await waitForActiveWorktree(orcaPage)
    // Why: the cleanup force-removes childWorktreeId, so it must never resolve to the original.
    expect(childWorktreeId).not.toBe(originalWorktreeId)

    await createTerminalTabFromMenu(orcaPage)
    await waitForActiveTerminalManager(orcaPage, 30_000)
    const childPtyId = await waitForActivePanePtyId(orcaPage)
    expect(childPtyId).not.toBe(parentPtyId)
    await waitForPtyShellEcho(orcaPage, childPtyId, 15_000)
    await execInTerminal(orcaPage, childPtyId, splitMarkerEchoCommand('worktree', '-b'))
    await waitForTerminalOutput(orcaPage, 'worktree-b')

    await switchToWorktree(orcaPage, originalWorktreeId)
    await expect
      .poll(() => getActiveWorktreeId(orcaPage), {
        timeout: 20_000,
        message: 'store did not activate the original worktree'
      })
      .toBe(originalWorktreeId)
    await ensureTerminalVisible(orcaPage)
    await waitForActiveTerminalManager(orcaPage, 30_000)
    expect(await waitForActivePanePtyId(orcaPage, 30_000)).toBe(parentPtyId)
  } finally {
    if (childWorktreeId) {
      if ((await getActiveWorktreeId(orcaPage).catch(() => null)) !== originalWorktreeId) {
        await switchToWorktree(orcaPage, originalWorktreeId).catch(() => undefined)
      }
      await removeWorktreeViaStore(orcaPage, childWorktreeId)
    }
  }
})
