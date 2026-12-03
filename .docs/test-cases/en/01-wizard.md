# Test cases: Add workspace and wizard

Fixtures: `/Volumes/Data/itsme/study/ai/owk-test-cases` (its README lists folders, URLs and branches). Run `./reset-test-cases.sh` there before a new build. "Fresh" means the folder was never added to Aurox.

## Contents

TC-WIZ-01 Add a single-repo folder · TC-WIZ-02 Add a multi-repo folder · TC-WIZ-03 Cancel the folder picker · TC-WIZ-04 Add a folder that is already a workspace · TC-WIZ-05 Continue is never locked · TC-WIZ-06 Choose AI: install and sign-in states · TC-WIZ-07 Step list: back, locked steps, collapse · TC-WIZ-08 Finish later · TC-WIZ-09 Cancel setup · TC-WIZ-10 Review: Change buttons · TC-WIZ-11 Apply on a single repo · TC-WIZ-12 Apply on a multi-repo folder · TC-WIZ-13 Run in background · TC-WIZ-14 Apply failure: Retry, Skip · TC-WIZ-15 Apply twice adds nothing · TC-WIZ-16 Empty folder

---

### TC-WIZ-01 Add a single-repo folder

**Setup:** `one-repo/` (clone of owk-test-api), fresh.
**Steps:**

1. Click **+** (**Add workspace**) after the last tab.
2. Pick `one-repo` and confirm.
3. Look at the new tab and the step list.
   **Expected:** a tab named `one-repo` with the label **Setting up** appears; **Project Setup** opens. The step list is **Choose AI, Repository, Local files, Rules, Docs, Agent Instructions, Review & Apply** (7 steps, no **Start**). The folder was not changed (`git status` is clean).

### TC-WIZ-02 Add a multi-repo folder

**Setup:** `multi-repo/` (5 child repos), fresh.
**Steps:** Click **+**, pick `multi-repo`, confirm.
**Expected:** the step list is **Choose AI, Start, Repositories, Workspace Git, Rules, Docs, Agent Instructions, Review & Apply** (8 steps). The tab shows **Setting up**. Nothing is written.

### TC-WIZ-03 Cancel the folder picker

**Setup:** any state.
**Steps:** Click **+**, then cancel the folder picker.
**Expected:** no new tab, the current workspace stays as it was.

### TC-WIZ-04 Add a folder that is already a workspace

**Setup:** `one-repo/` already added.
**Steps:** Click **+** and pick `one-repo` again.
**Expected:** Aurox switches to the existing tab and says "one-repo is already a workspace". No second tab.

### TC-WIZ-05 Continue is never locked

**Setup:** a new empty folder you create, fresh.
**Steps:**

1. Add the empty folder. At **Start**, press **Continue** without describing anything.
   **Expected:** **Continue** is clickable. A message at the top says "At least one repository is needed. Describe the workspace with the setup chat, or add clone URLs on Repositories." with the button **Add clone URLs on Repositories**. Pressing it opens **Repositories**.
   **Notes:** every step with missing data behaves the same: reason on top, field errors under the field.

### TC-WIZ-06 Choose AI: install and sign-in states

**Setup:** any workspace in setup; at least one agent installed.
**Steps:**

1. On **Choose AI**, read **Detected on this computer**.
2. Click another card, then click **Refresh**.
3. If an agent shows **Not signed in · Chat**, try to choose it.
4. Open **Not installed — install one**.
   **Expected:** the chosen card has a check mark; your default agent is pre-selected if usable. A signed-out agent cannot be chosen and offers **Sign in…**. The install list shows agents with an **Install** button. **Continue** with a signed-out agent shows "<agent> is signed out. Sign in, or choose another AI."
   **Notes:** if no agent is usable the install list is open and **Continue** says "Install and sign in to at least one coding agent, then Check again."

### TC-WIZ-07 Step list: back, locked steps, collapse

**Setup:** `multi-repo/`, wizard at **Repositories** (step 3).
**Steps:**

1. Try to click **Docs** (not reached yet).
2. Click **Choose AI**.
3. Click the small button next to the folder name to collapse the list.
4. Hover a number.
   **Expected:** later steps are locked and cannot be opened. **Choose AI** opens and your answers are still there. Collapsed, the list shows only numbers / check marks; hovering shows the step name. Clicking a number still switches steps.

### TC-WIZ-08 Finish later

**Setup:** `multi-repo/`, wizard at **Rules**, some answers given.
**Steps:**

1. Press **Finish later**.
2. Look at the tab and Overview.
3. Reopen **Project Setup**.
   **Expected:** Overview shows a **Finish setup** banner and the tab says **Setup**. Nothing was written (no `.workspace/`). Reopening returns you to the step with all answers kept. Switching to another tab or workspace behaves the same.

### TC-WIZ-09 Cancel setup

**Setup:** as TC-WIZ-08.
**Steps:**

1. Press **Cancel setup**.
2. Press **Keep setting up**. Press **Cancel setup** again.
3. Press **Discard answers**.
   **Expected:** the dialog "Cancel setup?" says nothing was written. **Keep setting up** returns to the wizard. **Discard answers** drops the answers; no files were created.

### TC-WIZ-10 Review: Change buttons

**Setup:** `multi-repo/`, wizard at **Review & Apply**.
**Steps:** Press **Change** on the **Docs** row, change something, then **Continue** through to **Review & Apply**.
**Expected:** **Change** opens exactly the **Docs** step. The Review row shows the new value. Rows are: **Choose AI, Repositories, Workspace Git, Rules, Docs, Agent Instructions** (single repo: **Local files** instead of **Workspace Git**).

### TC-WIZ-11 Apply on a single repo

**Setup:** `one-repo/`, wizard finished up to **Review & Apply**, defaults.
**Steps:**

1. Read **What Apply does**.
2. Press **Apply**.
3. When finished press **Done**.
4. In a terminal at `one-repo/` run `git status` and `cat .git/info/exclude`.
   **Expected:** rows show **Waiting**, **Running**, then **Done**. `git status` shows only `M AGENTS.md`. `.workspace/` and `.personal-docs/` are in `.git/info/exclude`. The tab loses its label. **Project Setup** now opens the settings page.

### TC-WIZ-12 Apply on a multi-repo folder

**Setup:** `multi-repo/`, give `multi-repo-docs` the role **reference**, otherwise defaults.
**Steps:** Press **Apply**, then **Done**.
**Expected:** `git init` ran at the root; `.gitignore` has a block between Aurox markers; `.workspace/instructions.md`, `.workspace/rules/` (with `.gitkeep` if empty), `.personal-docs/stories/.gitkeep` and `AGENTS.md` (Aurox block at the top) exist. Child repositories have no new or changed files. Aurox never commits or pushes.

### TC-WIZ-13 Run in background

**Setup:** a workspace with at least one repository to clone (see TC-REPO-06).
**Steps:** Press **Apply**, then **Run in background** while it runs. Open another screen.
**Expected:** the tab shows **Applying…**; Overview shows **View progress**. When finished you get a message "Workspace set up". If a row failed, a **Needs attention** banner leads to the failed row.

### TC-WIZ-14 Apply failure: Retry and Skip

**Setup:** add a clone URL of a repository you cannot access (or a wrong URL) on **Repositories**.
**Steps:** **Apply**. When a row fails, try **Open terminal at root**, **Retry** and **Skip**.
**Expected:** the failed row shows the message plus **Retry**, **Open terminal at root**, **Skip**. Rows already **Done** do not run again. A row that others depend on says "Required: the rest of setup depends on it." and has no **Skip**. After **Skip**, the result says setup is not complete and **Retry skipped steps** is offered.

### TC-WIZ-15 Apply twice adds nothing

**Setup:** a workspace already applied (TC-WIZ-12).
**Steps:** **Update with wizard**, go to **Review & Apply**, **Apply** without changes.
**Expected:** rows are **Unchanged** or nothing is written. `AGENTS.md` still has exactly one Aurox block; `.gitignore` has no repeated lines.

### TC-WIZ-16 Empty folder

**Setup:** create a new empty folder.
**Steps:** Add it with **+**.
**Expected:** it is treated as multi-repo (8 steps). **Start** says no repositories were found and offers **Describe with <agent>**. Continue shows the reason (see TC-WIZ-05).
