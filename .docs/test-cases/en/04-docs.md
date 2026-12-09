# Test cases: Knowledge

Fixtures (`/Volumes/Data/itsme/study/ai/owk-test-cases`, README in that folder):

- `one-repo/` single repo; `one-repo-docs/` its docs, outside its root.
- `multi-repo/` with child repos api, sso, admin-web, mobile, multi-repo-docs (on `main`); `multi-repo-sso-docs/` outside the root.
- Org: `https://github.com/awesome-boilerplate-develop/`. Docs repos: `owk-test-one-repo-docs`, `owk-test-multi-repo-docs`, `owk-test-multi-repo-sso-docs`.
- Branches: `owk-test-multi-repo-docs` has `team/booking` (adds `teams/booking/sprint-notes.md`); `owk-test-multi-repo-sso-docs` has `draft/token-rotation`.

Unless stated, the workspace is **not** set up yet and the wizard is at **Knowledge**.

## Contents

**Basics:** TC-DOCS-01 Personal docs always on · TC-DOCS-02 Nothing filled = no team knowledge · TC-DOCS-03 Filling any field = team knowledge · TC-DOCS-04 Single repo shows only whole-workspace
**Repository URL:** TC-DOCS-05 Already in this workspace · TC-DOCS-06 Clone into · TC-DOCS-07 Single repo clone · TC-DOCS-08 Own repository URL in a single repo · TC-DOCS-09 Branch differs warning · TC-DOCS-10 Same branch no warning
**Branch-page links:** TC-DOCS-11 Link, repo in workspace · TC-DOCS-12 Link, repo not in workspace · TC-DOCS-13 Link, single repo · TC-DOCS-14 Typed link splits on leaving the field
**Local folder:** TC-DOCS-15 Inside the workspace · TC-DOCS-16 Outside the workspace · TC-DOCS-17 Choose folder…
**Radio switch:** TC-DOCS-18 Switching keeps typed text · TC-DOCS-19 Only the selected choice is saved
**Per repository:** TC-DOCS-20 Tick opens a blank form · TC-DOCS-21 sso by URL (clone) · TC-DOCS-22 sso Local folder outside · TC-DOCS-23 admin-web Local folder inside · TC-DOCS-24 Whole-workspace repo not listed again · TC-DOCS-25 instructions.md shows team knowledge links
**Other:** TC-DOCS-26 Summary line and step ring · TC-DOCS-27 Legacy file opens unchanged · TC-DOCS-28 Old "Team docs:" line is rewritten on the next save

---

### TC-DOCS-01 Personal docs always on

**Setup:** `multi-repo/`.
**Steps:** Open **Knowledge**.
**Expected:** **Personal docs** with the tag **Always on** and `.personal-docs/`; text "Stories, analysis, plans, NOW.md and evidence. Kept on this machine, out of the team’s Git." No switch to turn it off.

### TC-DOCS-02 Nothing filled = no team knowledge

**Steps:** Leave **Team knowledge** empty, press **Continue**.
**Expected:** no error. Summary: "No team knowledge: agents read only personal docs." The step list shows **1/2** on **Knowledge**. Review: "Personal docs · no team knowledge".

### TC-DOCS-03 Filling any field = team knowledge

**Steps:** Type only a **Branch (optional)** `main` under **Whole workspace (optional)**.
**Expected:** the summary changes to "Team knowledge: whole workspace." The ring **1/2** disappears. (Continue may ask for the missing URL: the error is under the field.)

### TC-DOCS-04 Single repo shows only whole-workspace

**Setup:** `one-repo/`.
**Steps:** Open **Knowledge**.
**Expected:** one form, no **Whole workspace (optional)** heading and no **Repo knowledge (optional)**.

### TC-DOCS-05 Already in this workspace

**Setup:** `multi-repo/`.
**Steps:** **Whole workspace**: **Repository URL** → `https://github.com/awesome-boilerplate-develop/owk-test-multi-repo-docs.git`.
**Expected:** green text "Already in this workspace: multi-repo-docs. Nothing to clone." No **Clone into** field.

### TC-DOCS-06 Clone into

**Setup:** `multi-repo/`.
**Steps:** **Repo knowledge** → tick `sso` → **Repository URL** `https://github.com/awesome-boilerplate-develop/owk-test-multi-repo-sso-docs.git`, **Folder inside the repository (optional)** `docs`. Continue to Review and Apply.
**Expected:** **Clone into** shows `owk-test-multi-repo-sso-docs` and the hint "Cloned on Apply into the folder below. Aurox adds it to this workspace’s repositories and to its block in .gitignore." After Apply the folder is cloned in the root, registered in Aurox and listed in the Aurox `.gitignore` block.

### TC-DOCS-07 Single repo clone

**Setup:** `one-repo/`.
**Steps:** **Repository URL** `https://github.com/awesome-boilerplate-develop/owk-test-one-repo-docs.git`. Review and Apply.
**Expected:** **Clone into** `owk-test-one-repo-docs`; hint mentions `.git/info/exclude`. Apply lists the folder in `.git/info/exclude` first, then clones. `git status` shows only `M AGENTS.md`.

### TC-DOCS-08 Own repository URL in a single repo

**Setup:** `one-repo/`.
**Steps:** Paste the URL of `owk-test-api` (the repo itself).
**Expected:** "Already in this workspace: this repository. Nothing to clone."

### TC-DOCS-09 Branch differs warning

**Setup:** `multi-repo/`; `multi-repo-docs` is checked out on `main`.
**Steps:** Use TC-DOCS-05's URL, **Branch (optional)** `team/booking`, **Folder** `teams/booking`.
**Expected:** a yellow warning: "multi-repo-docs is on main. Aurox does not switch branches; agents read what is checked out." Continue still works. After Apply the repository stays on `main`.

### TC-DOCS-10 Same branch no warning

**Steps:** Same as TC-DOCS-09 but **Branch (optional)** `main`.
**Expected:** no warning.

### TC-DOCS-11 Link, repo in workspace

**Setup:** `multi-repo/`.
**Steps:** Paste `https://github.com/awesome-boilerplate-develop/owk-test-multi-repo-docs/tree/team/booking/teams/booking` into **Repository URL** (whole workspace).
**Expected:** Branch `team/booking`, Folder `teams/booking`, URL without the `/tree/...` part. The branch is read from the local copy. "Already in this workspace: multi-repo-docs." and the branch warning show.

### TC-DOCS-12 Link, repo not in workspace

**Setup:** `multi-repo/`, tick `sso` in **Repo knowledge**.
**Steps:** Paste `https://github.com/awesome-boilerplate-develop/owk-test-multi-repo-sso-docs/tree/draft/token-rotation/docs/decisions`.
**Expected:** Branch `draft/token-rotation`, Folder `docs/decisions` (briefly it may show a simple split, then correct itself when the branch names are read from the server). Needs GitHub access to the private repo.

### TC-DOCS-13 Link, single repo

**Setup:** `one-repo/`.
**Steps:** Paste `https://github.com/awesome-boilerplate-develop/owk-test-one-repo-docs/tree/main/endpoints`.
**Expected:** Branch `main`, Folder `endpoints`.

### TC-DOCS-14 Typed link splits on leaving the field

**Steps:** Click in **Repository URL**, **type** (do not paste) the link of TC-DOCS-13 character by character.
**Expected:** while you type, the text stays as typed. When you click away, it splits into URL, **Branch** and **Folder**.

### TC-DOCS-15 Local folder inside the workspace

**Setup:** `multi-repo/`.
**Steps:** **Whole workspace** → **Local folder** → **Knowledge folder** `multi-repo-docs/teams/clinic-ops`.
**Expected:** no outside warning. Review shows the path relative. After Apply `instructions.md` has `folder: multi-repo-docs/teams/clinic-ops`.

### TC-DOCS-16 Local folder outside the workspace

**Setup:** `one-repo/`.
**Steps:** **Local folder** → type the absolute path of `one-repo-docs/`.
**Expected:** warning "This folder is outside the workspace. Agents may need permission to read it." After Apply `instructions.md` has `externalFolder: <absolute path>`, and the Agent Instructions preview says "outside the workspace".

### TC-DOCS-17 Choose folder…

**Steps:** **Local folder** → **Choose folder…**, pick `multi-repo-sso-docs/` (multi-repo, per repository `sso`).
**Expected:** the path fills **Knowledge folder**. Pick a folder inside the workspace: it is saved relative. On a remote host the picker shows folders of that host.

### TC-DOCS-18 Switching keeps typed text

**Steps:** **Whole workspace**: type a URL and a branch; switch to **Local folder**; type a folder; switch back to **Repository URL**; switch to **Local folder** again.
**Expected:** each time the text you typed there is back. The same works in a repository's form and in a single repo.

### TC-DOCS-19 Only the selected choice is saved

**Steps:** After TC-DOCS-18 end on **Local folder**, go to Review.
**Expected:** Review shows only the local folder. If you reopen **Knowledge**, the radio is on **Local folder**.

### TC-DOCS-20 Tick opens a blank form

**Setup:** `multi-repo/`.
**Steps:** Tick `api`, fill a URL, untick `api`, tick it again.
**Expected:** a blank form (**Repository URL** selected, all fields empty). A newly ticked repository without text is still "no docs".

### TC-DOCS-21 sso by URL (clone)

**Steps:** See TC-DOCS-06 and Apply.
**Expected:** `instructions.md` has `docs:` under `sso` with the url, branch/path if set; the clone exists; the Aurox `.gitignore` block lists it.

### TC-DOCS-22 sso Local folder outside

**Steps:** Tick `sso` → **Local folder** → type the absolute path of `multi-repo-sso-docs/docs` (or use **Choose folder…**). Apply.
**Expected:** outside warning; `externalFolder` stored. A branch is not requested for local folders.

### TC-DOCS-23 admin-web Local folder inside

**Steps:** Tick `admin-web` → **Local folder** `multi-repo-docs/teams/clinic-ops`.
**Expected:** saved relative; no warning.

### TC-DOCS-24 Whole-workspace repo not listed again

**Steps:** Set **Whole workspace** to the URL in TC-DOCS-05 and look at **Repo knowledge**.
**Expected:** `multi-repo-docs` is not in the list.

### TC-DOCS-25 instructions.md shows team knowledge links

**Steps:** After Apply with TC-DOCS-05 and TC-DOCS-23, open `.workspace/instructions.md` (or the **Agent Instructions** preview).
**Expected:** a **Team knowledge:** line under **Personal docs:**, and `· repo knowledge:` with a link on the `admin-web` repository line.

### TC-DOCS-26 Summary line and step ring

**Steps:** Set whole workspace only; then also one repository; then remove the whole-workspace form and keep one repository; then none.
**Expected:** "Team knowledge: whole workspace." / "Team knowledge: whole workspace + 1 repository." / "Repo knowledge: 1 repository." / "No team knowledge…" each followed by "Read-only; Aurox never changes or checks them out." (except the last). The step list shows **1/2** (green and yellow halves) only when no team knowledge.

### TC-DOCS-27 Legacy file opens unchanged

**Setup:** an applied workspace whose `instructions.md` has the old single `docs.team` (set up before the redesign).
**Steps:** Open the settings page, then **Update with wizard** → **Knowledge**, press **Continue** through to **Review & Apply**.
**Expected:** the old docs appear as **Whole workspace**. Apply without edits writes nothing.

### TC-DOCS-28 Old "Team docs:" line is rewritten on the next save

**Setup:** an applied workspace whose `.workspace/instructions.md` was written before the rename: it has a `Team docs:` line, and `· team docs:` on a repository line.
**Steps:**

1. Open the settings page and go to **Knowledge**. Look at the labels.
2. Change the branch of the whole-workspace form and press **Apply changes**.
3. Open `.workspace/instructions.md`.

**Expected:** step 1: the labels read **Team knowledge** and **Repo knowledge**, with no "docs" wording. Step 2: Apply succeeds and is not refused as a hand edit. Step 3: the line now starts with `Team knowledge:`, and the repository line says `· repo knowledge:`. Your other notes in the file are kept.
**Notes:** the same happens when you change a repository's knowledge. Nothing else in the file changes. **Personal docs:** keeps its name.
