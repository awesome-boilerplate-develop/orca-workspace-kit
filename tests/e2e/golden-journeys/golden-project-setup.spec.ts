import { execFileSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { ElectronApplication, Page } from '@stablyai/playwright-test'
import { expect } from '@stablyai/playwright-test'
import { test } from '../desktop/electron-fixtures/orca-app'
import { waitForSessionReady } from '../desktop/renderer-probes/store'
import { getGoldenStubAgentLaunchEnv } from './golden-stub-agent'

test.use({ launchEnv: getGoldenStubAgentLaunchEnv() })

const DOCS_REPO_URL = 'https://example.invalid/golden/docs.git'

function git(cwd: string, ...args: string[]): void {
  execFileSync('git', ['-c', 'user.name=Golden', '-c', 'user.email=golden@example.com', ...args], {
    cwd,
    stdio: 'ignore'
  })
}

// A remote URL that is never fetched: Knowledge matches it to the on-disk repo instead of cloning.
function createLocalRepo(dir: string, remoteUrl: string): void {
  mkdirSync(dir, { recursive: true })
  git(dir, 'init', '-q', '-b', 'main')
  writeFileSync(path.join(dir, 'README.md'), `# ${path.basename(dir)}\n`)
  git(dir, 'add', '.')
  git(dir, 'commit', '-q', '-m', 'init')
  git(dir, 'remote', 'add', 'origin', remoteUrl)
}

// The OS folder dialog is native and unreachable by CDP, so answer it from the main process.
async function answerFolderDialogWith(app: ElectronApplication, folder: string): Promise<void> {
  await app.evaluate(({ dialog }, picked) => {
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the stub only needs the picked-folder result shape the app reads.
    dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [picked] })) as never
  }, folder)
}

async function addWorkspace(page: Page, app: ElectronApplication, folder: string): Promise<void> {
  await answerFolderDialogWith(app, folder)
  await page.getByRole('button', { name: 'Add workspace' }).first().click()
  await expect(page.getByText(/Project Setup · step 1 of/)).toBeVisible({ timeout: 30_000 })
}

async function pressWizardPrimary(page: Page, stepTitle: string): Promise<void> {
  await expect(page.getByText(new RegExp(`^Project Setup · step \\d+ of \\d+$`))).toBeVisible()
  await page
    .getByRole('button', { name: /^(Continue|Skip step)$/ })
    .last()
    .click()
  await expect(page.getByRole('heading', { name: stepTitle })).toBeVisible()
}

test('adds a multi-repo workspace, applies Project Setup, edits settings, and keeps them across tabs @golden', async ({
  orcaPage,
  electronApp
}) => {
  // Why: one journey adds two workspaces and walks a 10-step wizard, so it needs more than the default budget.
  test.setTimeout(240_000)
  const fixtureRoot = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'owk-golden-setup-')))
  const multiRepo = path.join(fixtureRoot, 'multi-repo')
  const oneRepo = path.join(fixtureRoot, 'one-repo')
  for (const name of ['api', 'web', 'docs']) {
    createLocalRepo(
      path.join(multiRepo, name),
      name === 'docs' ? DOCS_REPO_URL : `https://example.invalid/golden/${name}.git`
    )
  }
  createLocalRepo(oneRepo, 'https://example.invalid/golden/one-repo.git')
  const instructions = path.join(multiRepo, '.workspace', 'instructions.md')

  try {
    await waitForSessionReady(orcaPage)
    await orcaPage.setViewportSize({ width: 1400, height: 900 })

    // 1-2. Add the folder: Project Setup opens as a guided wizard and nothing is written yet.
    await addWorkspace(orcaPage, electronApp, multiRepo)
    await expect(orcaPage.getByRole('tab', { name: /multi-repo/ })).toBeVisible()
    expect(existsSync(path.join(multiRepo, '.workspace'))).toBe(false)

    // 3. Walk the wizard with the stub Claude as the setup AI; Rules is skipped like a user can.
    await expect(orcaPage.getByText('Setting up').first()).toBeVisible()
    await orcaPage
      .getByRole('radio', { name: /Claude/ })
      .first()
      .click()
    await pressWizardPrimary(orcaPage, 'Start')
    await expect(orcaPage.getByText('Found 3 Git repositories under the root.')).toBeVisible()
    await pressWizardPrimary(orcaPage, 'Repositories')
    // Arriving sends the one automatic describe request; the stub never ends a turn, so Stop it like a member can.
    const describing = orcaPage.locator('[data-setup-repos-describing]')
    await expect(describing).toBeVisible()
    await describing.getByRole('button', { name: 'Stop' }).click()
    await expect(describing).toBeHidden()
    await pressWizardPrimary(orcaPage, 'Workspace Git')
    await pressWizardPrimary(orcaPage, 'Knowledge')
    await pressWizardPrimary(orcaPage, 'Skills & subagents')
    // Nothing to link in these repositories, so the step has no work and Continue passes.
    await pressWizardPrimary(orcaPage, 'Rules')
    await pressWizardPrimary(orcaPage, 'Work Source')
    // Work Source is optional: Skip step moves on without a board.
    await orcaPage.getByRole('button', { name: 'Skip step' }).click()
    await expect(orcaPage.getByRole('heading', { name: 'Agent Instructions' })).toBeVisible()
    await pressWizardPrimary(orcaPage, 'Review & Apply')
    await expect(orcaPage.getByText('3 repositories · 0 to clone')).toBeVisible()

    // 4. Apply and check the files a user relies on.
    await orcaPage.getByRole('button', { name: 'Apply', exact: true }).click()
    await expect(orcaPage.getByText('Setup applied. The workspace is ready.')).toBeVisible({
      timeout: 60_000
    })
    await orcaPage.getByRole('button', { name: 'Done' }).click()

    const instructionsText = readFileSync(instructions, 'utf8')
    expect(instructionsText).toContain('aurox:begin')
    expect(instructionsText).toContain('aurox:end')
    expect(instructionsText).toContain('kind: multi-repo')
    expect(instructionsText).toContain('- **api**')
    expect(instructionsText).toContain(
      '  - Path: [api/](../api) · Role: implementation · Remote: https://example.invalid/golden/api.git'
    )
    expect(instructionsText).toContain(
      'If a folder is missing, clone its Remote into that path from the workspace root.'
    )
    expect(instructionsText).not.toContain('Missing?')
    expect(readFileSync(path.join(multiRepo, 'AGENTS.md'), 'utf8')).toContain('aurox:begin')
    const gitignore = readFileSync(path.join(multiRepo, '.gitignore'), 'utf8')
    expect(gitignore).toContain('# aurox:begin')
    expect(gitignore).toContain('/api/')
    expect(existsSync(path.join(multiRepo, '.git'))).toBe(true)
    expect(existsSync(path.join(multiRepo, '.personal-docs', 'stories', '.gitkeep'))).toBe(true)

    // 5. Project Setup is now the settings page: edit, undo, edit again, apply.
    await expect(orcaPage.getByText(/multi-repo is set up\. Change any setting here/)).toBeVisible()
    await expect(orcaPage.getByRole('button', { name: 'Update with wizard' })).toBeVisible()
    const unsaved = orcaPage.getByText('1 unsaved change')
    const docsUrl = orcaPage.getByRole('textbox', { name: 'Repository URL' })
    await orcaPage.getByRole('tab', { name: /^Knowledge/ }).click()
    await docsUrl.fill(DOCS_REPO_URL)
    await expect(unsaved).toBeVisible()
    expect(readFileSync(instructions, 'utf8')).toBe(instructionsText)
    await orcaPage.getByRole('button', { name: 'Undo changes' }).first().click()
    await expect(unsaved).toBeHidden()
    await expect(docsUrl).toHaveValue('')

    await docsUrl.fill(DOCS_REPO_URL)
    await expect(unsaved).toBeVisible()
    // Why: Apply before the bar finishes checking what it writes is refused with a notice.
    await expect(orcaPage.getByText(/Apply changes writes .*instructions\.md/)).toBeVisible()
    await orcaPage.getByRole('button', { name: 'Apply changes' }).click()
    await expect(unsaved).toBeHidden({ timeout: 30_000 })
    expect(readFileSync(instructions, 'utf8')).toContain('Team knowledge: [docs](../docs)')
    expect(readFileSync(instructions, 'utf8')).toContain(DOCS_REPO_URL)

    // 6. Leave an unsaved edit, visit another workspace, and come back to the same page.
    await orcaPage.getByRole('tab', { name: /^Repositories/ }).click()
    await orcaPage.getByRole('button', { name: 'Edit what api is' }).click()
    await orcaPage.getByRole('textbox', { name: 'What api is' }).fill('Public API')
    await orcaPage.keyboard.press('Enter')
    await expect(unsaved).toBeVisible()
    await addWorkspace(orcaPage, electronApp, oneRepo)
    await expect(orcaPage.getByText(/^Project Setup · step 1 of 8$/)).toBeVisible()
    await orcaPage.getByRole('tab', { name: /multi-repo/ }).click()
    await expect(orcaPage.getByText(/multi-repo is set up\. Change any setting here/)).toBeVisible()
    await expect(unsaved).toBeVisible()
    await expect(orcaPage.getByRole('button', { name: 'Edit what api is' })).toHaveText(
      'Public API'
    )
  } finally {
    rmSync(fixtureRoot, { recursive: true, force: true })
  }
})
