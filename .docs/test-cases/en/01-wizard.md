# Test cases: Add workspace and wizard

Fixtures: `/Volumes/Data/itsme/study/ai/owk-test-cases` (its README lists folders, URLs and branches). Run `./reset-test-cases.sh` there before a new build. "Fresh" means the folder was never added to Aurox.

## Contents

TC-WIZ-01 Add a single-repo folder · TC-WIZ-02 Add a multi-repo folder · TC-WIZ-03 Cancel the folder picker · TC-WIZ-04 Add a folder that is already a workspace · TC-WIZ-05 Continue is never locked · TC-WIZ-06 Choose AI: install and sign-in states · TC-WIZ-07 Step list: back, locked steps, collapse · TC-WIZ-08 Finish later · TC-WIZ-09 Cancel setup · TC-WIZ-10 Review: Change buttons · TC-WIZ-11 Apply on a single repo · TC-WIZ-12 Apply on a multi-repo folder · TC-WIZ-13 Run in background · TC-WIZ-14 Apply failure: Retry, Skip · TC-WIZ-15 Apply twice adds nothing · TC-WIZ-16 Empty folder · TC-WIZ-17 Scan fails · TC-WIZ-18 Partial scan · TC-WIZ-19 More than 20 repositories · TC-WIZ-20 Choose another folder · TC-WIZ-21 Step announcement

---

### TC-WIZ-01 Add a single-repo folder

**Setup:** `one-repo/` (clone of owk-test-api), fresh.
**Steps:**

1. Click **+** (**Add workspace**) after the last tab.
2. Pick `one-repo` and confirm.
3. Look at the new tab and the step list.
   **Expected:** a tab named `one-repo` with the label **Setting up** appears; **Project Setup** opens. The step list is **Choose AI, Repository, Local files, Knowledge, Rules, Work Source, Agent Instructions, Review & Apply** (8 steps, no **Start**). The folder was not changed (`git status` is clean).

### TC-WIZ-02 Add a multi-repo folder

**Setup:** `multi-repo/` (5 child repos), fresh.
**Steps:** Click **+**, pick `multi-repo`, confirm.
**Expected:** the step list is **Choose AI, Start, Repositories, Workspace Git, Knowledge, Skills & subagents, Rules, Work Source, Agent Instructions, Review & Apply** (10 steps). The tab shows **Setting up**. Nothing is written.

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
   **Expected:** **Continue** is clickable. A message at the top says "At least one repository is needed. Describe the workspace with the setup chat, or add clone URLs on Repositories." with the button **Add clone URLs on Repositories**. Pressing it opens **Repositories**, where you ask the chat to add the repository (the step has no URL box).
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

1. Try to click **Knowledge** (not reached yet).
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
**Steps:** Press **Change** on the **Knowledge** row, change something, then **Continue** through to **Review & Apply**.
**Expected:** **Change** opens exactly the **Knowledge** step. The Review row shows the new value. Rows are: **Choose AI, Repositories, Workspace Git, Knowledge, Rules, Board, Agent Instructions** (single repo: **Local files** instead of **Workspace Git**).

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

**Setup:** a workspace with at least one repository to clone (see TC-REPO-05).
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
**Expected:** it is treated as multi-repo (10 steps). **Start** says no repositories were found and offers **Describe with <agent>**. The scan line says "Found 0 Git repositories under the root." with **no** warning box (a new empty folder is not an error). Continue shows the reason (see TC-WIZ-05).

### TC-WIZ-17 Scan fails

**Setup:** copy `multi-repo/` to a scratch folder and add it with **+**, then **Finish later**. In a terminal run `chmod 000` on the copy. (Alternative: a folder in Desktop, Documents or an external disk where macOS has denied access to Aurox.) Reopen setup.
**Steps:** Read the **Start** step, then press **Rescan**.
**Expected:** the scan line says "Scan failed." A red box says "Aurox could not scan this folder for repositories." with a **Reason:** line (permission: "macOS blocked access to this folder. Allow Aurox in System Settings → Privacy & Security → Files and Folders, then Rescan.") and the raw system error under it, selectable. The lead text says Aurox does not know which repositories are in the folder and suggests **Rescan** or continuing. **Continue** is enabled; with no repository, pressing it says "At least one repository is needed". Restore permissions (`chmod 755`) and press **Rescan**: the box goes away and the repositories are listed.
**Notes:** a folder that was moved or deleted gives "The folder no longer exists at this path…"; an unplugged disk gives "The disk holding this folder did not respond…".

### TC-WIZ-18 Partial scan

**Setup:** copy `multi-repo/` to a scratch folder, then `chmod 000` one non-repo subfolder (for example `mkdir multi-repo/locked && chmod 000 multi-repo/locked`). Add the folder with **+**.
**Steps:** Read **Start**, then press **Rescan**.
**Expected:** the repositories found are listed. A yellow box says "The scan could not look into every folder. Some repositories may be missing." with **Reason:** "1 folder could not be read: …/locked. Rescan, or add it on the Repositories step." and the raw error. With 6 or more unreadable folders the list shows five names then "and N more". A folder nested deeper than 3 levels gives "Some folders are deeper than 3 levels and were not scanned."; **Rescan** looks deeper (up to 8 levels) and the box goes away when everything is read. **Continue** stays enabled.
**Notes:** if the lead text on **Start** has no repositories, it says "Aurox found no repositories in the folders it could read…".

### TC-WIZ-19 More than 20 repositories

**Setup:** an empty scratch folder with 21 or more child folders each created with `git init` (for example `for i in $(seq 1 25); do git init proj$i; done`).
**Steps:** Add the folder with **+**, read **Start**, then press **Rescan**.
**Expected:** the scan line says "Stopped after 20 Git repositories." Only the first 4 repositories are shown as chips, followed by "+16 more". The box says "This folder has more than 20 repositories." with the text about picking the folder of one project, plus **Choose another folder…** and **Keep this folder**. **Rescan** shows the same result. **Keep this folder** hides the box; quit and reopen Aurox: it stays hidden. On **Repositories** at most 20 rows exist, and Rescan there shows the same box.

### TC-WIZ-20 Choose another folder

**Setup:** as TC-WIZ-19.
**Steps:**

1. Press **Choose another folder…** and close the folder picker without choosing.
2. Press it again and pick `one-repo/`.

**Expected:** after step 1 nothing changes. After step 2 the workspace with 25 repositories leaves Aurox (nothing was written to disk) and the add dialog opens on `one-repo/`. If Aurox cannot close the workspace, a toast "Aurox could not close this workspace" appears.
**Notes:** on the settings page, Rescan shows the same box without **Choose another folder…**.

### TC-WIZ-21 Step announcement for screen readers

**Setup:** any multi-repo folder, a screen reader on (VoiceOver).
**Steps:** Press **Continue** from **Start**.
**Expected:** VoiceOver reads "Step 3 of 8, Repositories" (index, total and the step title). Nothing is read when the wizard first opens. Focus stays on the main button.
