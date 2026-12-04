# Test cases: Settings page and Update with wizard

Fixtures: `/Volumes/Data/itsme/study/ai/owk-test-cases`. All cases need a workspace that already finished setup. Prepare `multi-repo/` with: 6 repos listed (5 + docs), 2 every-task rules, 1 rule file, whole-workspace team docs set to `multi-repo-docs` (`https://github.com/awesome-boilerplate-develop/owk-test-multi-repo-docs.git`), `sso` docs by Local folder. Prepare `one-repo/` with default values.

## Contents

TC-SET-01 Project Setup opens the settings page · TC-SET-02 Edit a form writes nothing · TC-SET-03 Apply changes writes only the changes · TC-SET-04 Discard and its Undo · TC-SET-05 Undo changes for a step · TC-SET-06 Undo for a Docs block · TC-SET-07 Undo for one repository in Docs per repository · TC-SET-08 Redo · TC-SET-09 Redo expires after another edit · TC-SET-10 Changed tag and blue dot · TC-SET-11 Undo restores both radio choices · TC-SET-12 Update with wizard: every step open · TC-SET-13 Update with wizard: Skipped and 1/2 ring · TC-SET-14 Update with wizard: Close and Discard these changes? · TC-SET-15 Update with wizard from settings with unsaved edits · TC-SET-16 Ticking a repository opens a blank form · TC-SET-17 File changed on disk · TC-SET-18 Single repo settings page · TC-SET-19 Undo for a single repo Docs

---

### TC-SET-01 Project Setup opens the settings page

**Steps:** Click **Project Setup** in the menu.
**Expected:** a page with the text "multi-repo is set up. Change any setting here, or update it step by step with the wizard; nothing is written until you apply.", a **Update with wizard** button, and groups **Agent, Repositories, Workspace Git, Rules, Docs, Work Source, Agent Instructions**. No wizard.

### TC-SET-02 Edit a form writes nothing

**Steps:** In **Docs**, change the whole-workspace **Branch (optional)**. Look at the disk (`git status` in the root, or the file's date).
**Expected:** nothing changes on disk. The bottom bar shows "1 unsaved change" and "Apply changes writes …".

### TC-SET-03 Apply changes writes only the changes

**Steps:** After TC-SET-02 press **Apply changes**.
**Expected:** a toast "Settings applied"; only `.workspace/instructions.md` changed (docs branch) and was regenerated. Rules, `AGENTS.md` untouched. The bar goes away.

### TC-SET-04 Discard and its Undo

**Steps:** Make two changes (a role and a docs field). Press **Discard**. Then press **Undo** in the message.
**Expected:** "Discarded 2 changes"; forms show saved values; no write. **Undo** brings the two changes back. After another edit **Undo** says "Undo is no longer available: the settings changed since."

### TC-SET-05 Undo changes for a step

**Steps:** Change a role in **Repositories** and a field in **Docs**. Find **Undo changes** at the top of the **Docs** group; press it.
**Expected:** only **Docs** returns to saved values; the roles change stays. A message "Docs: N changes undone" with **Redo** shows. The button disappears when the group matches the saved values.

### TC-SET-06 Undo for a Docs block

**Steps:** Edit **Whole workspace** and the `sso` form. Press **Undo** on the **Whole workspace** line.
**Expected:** only the whole-workspace form is restored (message "Whole workspace: …"); the `sso` edit remains.

### TC-SET-07 Undo for one repository in Docs per repository

**Steps:** Tick `api` (new). Untick the saved `sso`. Press **Undo** on the `api` row, then on `sso`.
**Expected:** `api` becomes unticked; `sso` becomes ticked again with its old Local folder. The **Undo** button sits on each repository row.

### TC-SET-08 Redo

**Steps:** After an Undo press **Redo** in the message.
**Expected:** your change returns.

### TC-SET-09 Redo expires after another edit

**Steps:** Undo, edit another field, then press the old **Redo** (if the message is still shown).
**Expected:** "Redo is no longer available: the settings changed since."

### TC-SET-10 Changed tag and blue dot

**Steps:** Change a field in **Docs** on the settings page. Then **Update with wizard** and look at the step list.
**Expected:** the **Docs** group shows **Changed**. In the wizard the **Docs** step has a blue dot (also when collapsed: name shows "· Changed"). Undo removes both.

### TC-SET-11 Undo restores both radio choices

**Steps:** In whole-workspace docs, type a URL, switch to **Local folder**, type a folder. Press **Undo** on the block, then switch radios.
**Expected:** both the choice and fields return to the saved values; the text you typed before Undo is not restored by switching.

### TC-SET-12 Update with wizard: every step open

**Steps:** Press **Update with wizard**.
**Expected:** the step list has every step open with a check mark; click any step. Your agent is selected on **Choose AI**; saved rules are in **Rules**; saved docs are in **Docs**. No **Cancel setup** button, **Close** instead. **Start** shows the saved language and repositories.

### TC-SET-13 Update with wizard: Skipped and 1/2 ring

**Setup:** a workspace whose **Rules** was skipped and **Team docs** left empty.
**Steps:** **Update with wizard**; look at the list; hover **Docs**.
**Expected:** **Rules** shows **Skipped**. **Docs** has a check and a small ring "1/2" (green and yellow halves); tooltip "Docs · 1 of 2 set up" with "Personal docs · set up" and "Team docs · skipped". After you set team docs, the ring is gone.

### TC-SET-14 Update with wizard: Close and "Discard these changes?"

**Steps:** **Update with wizard**, change nothing, press **Close**. Repeat, but change a field first.
**Expected:** with no change, it closes silently and you are back at the settings page. With a change, "Discard these changes?" appears ("The answers you changed are discarded. The saved settings stay as they are."); **Discard answers** closes, the other choice keeps you in the wizard. Nothing is written either way.

### TC-SET-15 Update with wizard from settings with unsaved edits

**Steps:** On the settings page make an unsaved edit. **Update with wizard**, change something else, **Close**, **Discard answers**.
**Expected:** you return to the settings page with your earlier unsaved edit still there ("The unsaved changes from the settings page come back there.").

### TC-SET-16 Ticking a repository opens a blank form

**Steps:** Settings page → **Docs per repository** → tick `mobile`.
**Expected:** a blank form with **Repository URL** selected, nothing preset. Untick and tick again: blank again.

### TC-SET-17 File changed on disk

**Steps:** Make an unsaved edit on the page. In a terminal change a line in `.workspace/instructions.md` and save. Return to Aurox.
**Expected:** a notice "…changed on disk while you were editing. Apply changes waits so that change is not overwritten." with **Reload and keep my changes** / **Discard my changes**. **Apply changes** waits until you choose. If the same setting changed in both, **Keep mine** / **Use the file’s**.

### TC-SET-18 Single repo settings page

**Setup:** `one-repo/` applied.
**Expected:** groups **Agent, Repository, Local files, Rules, Docs, Work Source, Agent Instructions**; Docs has no **Whole workspace** heading nor **Docs per repository**. **Local files** lists `.workspace/` and `.personal-docs/`.

### TC-SET-19 Undo for a single repo Docs

**Steps:** On the single-repo settings page edit docs; press **Undo changes** on **Docs**.
**Expected:** the group returns to saved values. There is no block-level Undo (only the step's).

### TC-SET-20 Add, change and remove whole-workspace Team docs after setup

**Setup:** `multi-repo/` applied with **Team docs** left empty.
**Steps:**

1. Open the settings page, go to **Docs**, fill the whole-workspace **Team docs** form (repo `multi-repo-docs`, URL `https://github.com/awesome-boilerplate-develop/owk-test-multi-repo-docs.git`). Press **Apply changes**.
2. Open the settings page again, change the branch of the Team docs to `main`. Press **Apply changes**.
3. Clear the Team docs form. Press **Apply changes**.

**Expected:** each apply succeeds; none is refused. After step 1, `.workspace/instructions.md` lists a Team docs line for the docs repository. After step 3 the line is gone and **Docs** shows the "1/2" ring again.
**Notes:** this used to be refused on already saved instructions. Add a note of your own in the Docs part of `instructions.md` first and repeat step 1: the note stays. Edit the generated Team docs line by hand in the file: Aurox still treats it as a conflict (TC-SET-17) and does not overwrite it silently.
