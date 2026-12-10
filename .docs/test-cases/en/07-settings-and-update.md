# Test cases: Settings page and Update with wizard

Fixtures: `/Volumes/Data/itsme/study/ai/owk-test-cases`. All cases need a workspace that already finished setup. Prepare `multi-repo/` with: 6 repos listed (5 + docs), 2 every-task rules, 1 rule file, whole-workspace team knowledge set to `multi-repo-docs` (`https://github.com/awesome-boilerplate-develop/owk-test-multi-repo-docs.git`), `sso` docs by Local folder. Prepare `one-repo/` with default values.

## Contents

TC-SET-01 Project Setup opens the settings page · TC-SET-02 Edit a form writes nothing · TC-SET-03 Apply changes writes only the changes · TC-SET-04 Discard and its Undo · TC-SET-05 Undo changes for a step · TC-SET-06 Undo for a Knowledge block · TC-SET-07 Undo for one repository in Repo knowledge · TC-SET-08 Redo · TC-SET-09 Redo expires after another edit · TC-SET-10 Changed tag and blue dot · TC-SET-11 Undo restores both radio choices · TC-SET-12 Update with wizard: every step open · TC-SET-13 Update with wizard: Skipped and 1/2 ring · TC-SET-14 Update with wizard: Close and Discard these changes? · TC-SET-15 Update with wizard from settings with unsaved edits · TC-SET-16 Ticking a repository opens a blank form · TC-SET-17 File changed on disk · TC-SET-18 Single repo settings page · TC-SET-19 Undo for a single repo Knowledge · TC-SET-20 Add, change and remove whole-workspace Team knowledge after setup · TC-SET-21 Settings page splits into topic tabs · TC-SET-22 Tab dots · TC-SET-23 One bar and one Apply for all tabs · TC-SET-24 A refused Apply opens the first tab with a problem · TC-SET-25 Tab keyboard · TC-SET-26 The open tab is remembered per workspace · TC-SET-27 Change board opens the Work Source tab · TC-SET-28 Undo stays in the tab

---

### TC-SET-01 Project Setup opens the settings page

**Steps:** Click **Project Setup** in the menu.
**Expected:** a page with the text "multi-repo is set up. Change any setting here, or update it step by step with the wizard; nothing is written until you apply.", a **Update with wizard** button, and tabs **Agent, Repositories, Workspace Git, Knowledge, Rules, Work Source, Agent Instructions**. No wizard.

### TC-SET-02 Edit a form writes nothing

**Steps:** In **Knowledge**, change the whole-workspace **Branch (optional)**. Look at the disk (`git status` in the root, or the file's date).
**Expected:** nothing changes on disk. The bottom bar shows "1 unsaved change" and "Apply changes writes …".

### TC-SET-03 Apply changes writes only the changes

**Steps:** After TC-SET-02 press **Apply changes**.
**Expected:** a toast "Settings applied"; only `.workspace/instructions.md` changed (docs branch) and was regenerated. Rules, `AGENTS.md` untouched. The bar goes away.

### TC-SET-04 Discard and its Undo

**Steps:** Make two changes (a repository description and a docs field). Press **Discard**. Then press **Undo** in the message.
**Expected:** "Discarded 2 changes"; forms show saved values; no write. **Undo** brings the two changes back. After another edit **Undo** says "Undo is no longer available: the settings changed since."

### TC-SET-05 Undo changes for a step

**Steps:** Edit a description in **Repositories** and a field in **Knowledge**. Find **Undo changes** at the top of the **Knowledge** group; press it.
**Expected:** only **Knowledge** returns to saved values; the description change stays. A message "Knowledge: N changes undone" with **Redo** shows. The button disappears when the group matches the saved values.

### TC-SET-06 Undo for a Knowledge block

**Steps:** Edit **Whole workspace** and the `sso` form. Press **Undo** on the **Whole workspace** line.
**Expected:** only the whole-workspace form is restored (message "Whole workspace: …"); the `sso` edit remains.

### TC-SET-07 Undo for one repository in Repo knowledge

**Steps:** Tick `api` (new). Untick the saved `sso`. Press **Undo** on the `api` row, then on `sso`.
**Expected:** `api` becomes unticked; `sso` becomes ticked again with its old Local folder. The **Undo** button sits on each repository row.

### TC-SET-08 Redo

**Steps:** After an Undo press **Redo** in the message.
**Expected:** your change returns.

### TC-SET-09 Redo expires after another edit

**Steps:** Undo, edit another field, then press the old **Redo** (if the message is still shown).
**Expected:** "Redo is no longer available: the settings changed since."

### TC-SET-10 Changed tag and blue dot

**Steps:** Change a field in **Knowledge** on the settings page. Then **Update with wizard** and look at the step list.
**Expected:** the **Knowledge** group shows **Changed**. In the wizard the **Knowledge** step has a blue dot (also when collapsed: name shows "· Changed"). Undo removes both.

### TC-SET-11 Undo restores both radio choices

**Steps:** In whole-workspace docs, type a URL, switch to **Local folder**, type a folder. Press **Undo** on the block, then switch radios.
**Expected:** both the choice and fields return to the saved values; the text you typed before Undo is not restored by switching.

### TC-SET-12 Update with wizard: every step open

**Steps:** Press **Update with wizard**.
**Expected:** the step list has every step open with a check mark; click any step. Your agent is selected on **Choose AI**; saved rules are in **Rules**; saved docs are in **Knowledge**. No **Cancel setup** button, **Close** instead. **Start** shows the saved language and repositories.

### TC-SET-13 Update with wizard: Skipped and 1/2 ring

**Setup:** a workspace whose **Rules** was skipped and **Team knowledge** left empty.
**Steps:** **Update with wizard**; look at the list; hover **Knowledge**.
**Expected:** **Rules** shows **Skipped**. **Knowledge** has a check and a small ring "1/2" (green and yellow halves); tooltip "Knowledge · 1 of 2 set up" with "Personal docs · set up" and "Team knowledge · skipped". After you set team knowledge, the ring is gone.

### TC-SET-14 Update with wizard: Close and "Discard these changes?"

**Steps:** **Update with wizard**, change nothing, press **Close**. Repeat, but change a field first.
**Expected:** with no change, it closes silently and you are back at the settings page. With a change, "Discard these changes?" appears ("The answers you changed are discarded. The saved settings stay as they are."); **Discard answers** closes, the other choice keeps you in the wizard. Nothing is written either way.

### TC-SET-15 Update with wizard from settings with unsaved edits

**Steps:** On the settings page make an unsaved edit. **Update with wizard**, change something else, **Close**, **Discard answers**.
**Expected:** you return to the settings page with your earlier unsaved edit still there ("The unsaved changes from the settings page come back there.").

### TC-SET-16 Ticking a repository opens a blank form

**Steps:** Settings page → **Repo knowledge** → tick `mobile`.
**Expected:** a blank form with **Repository URL** selected, nothing preset. Untick and tick again: blank again.

### TC-SET-17 File changed on disk

**Steps:** Make an unsaved edit on the page. In a terminal change a line in `.workspace/instructions.md` and save. Return to Aurox.
**Expected:** a notice "…changed on disk while you were editing. Apply changes waits so that change is not overwritten." with **Reload and keep my changes** / **Discard my changes**. **Apply changes** waits until you choose. If the same setting changed in both, **Keep mine** / **Use the file’s**.

### TC-SET-18 Single repo settings page

**Setup:** `one-repo/` applied.
**Expected:** tabs **Agent, Repository, Local files, Knowledge, Rules, Work Source, Agent Instructions**; Knowledge has no **Whole workspace** heading nor **Repo knowledge**. **Local files** lists `.workspace/` and `.personal-docs/`.

### TC-SET-19 Undo for a single repo Knowledge

**Steps:** On the single-repo settings page edit docs; press **Undo changes** on **Knowledge**.
**Expected:** the group returns to saved values. There is no block-level Undo (only the step's).

### TC-SET-20 Add, change and remove whole-workspace Team knowledge after setup

**Setup:** `multi-repo/` applied with **Team knowledge** left empty.
**Steps:**

1. Open the settings page, go to **Knowledge**, fill the whole-workspace **Team knowledge** form (repo `multi-repo-docs`, URL `https://github.com/awesome-boilerplate-develop/owk-test-multi-repo-docs.git`). Press **Apply changes**.
2. Open the settings page again, change the branch of the Team knowledge to `main`. Press **Apply changes**.
3. Clear the Team knowledge form. Press **Apply changes**.

**Expected:** each apply succeeds; none is refused. After step 1, `.workspace/instructions.md` lists a Team knowledge line for the docs repository. After step 3 the line is gone and **Knowledge** shows the "1/2" ring again.
**Notes:** this used to be refused on already saved instructions. Add a note of your own in the Docs part of `instructions.md` first and repeat step 1: the note stays. Edit the generated Team knowledge line by hand in the file: Aurox still treats it as a conflict (TC-SET-17) and does not overwrite it silently.

### TC-SET-21 Settings page splits into topic tabs

**Setup:** `multi-repo/` applied.
**Steps:**

1. Open **Project Setup** and look under the page title.
2. Click each tab in turn.
3. Widen the window, then narrow it.

**Expected:** a row of tabs **Agent, Repositories, Workspace Git, Knowledge, Rules, Work Source, Agent Instructions**, with one topic shown at a time (**Agent** first on a fresh workspace). Content is at most about 1040 px wide. On a wide window **Agent** shows the Setup AI card next to **Language**, and **Knowledge** shows whole-workspace team knowledge next to **Repo knowledge**; on a narrow window each pair stacks in one column. On a very narrow window the tab row scrolls sideways.
**Notes:** with `one-repo/` the tabs are **Agent, Repository, Local files, …** and Knowledge has a single part.

### TC-SET-22 Tab dots

**Steps:**

1. In **Knowledge**, change a branch. Look at the tab row, then switch to **Rules**.
2. Clear a required field so Apply is refused (for example set an invalid repository URL in the whole-workspace **Team knowledge** form in **Knowledge**), press **Apply changes**.
3. Fix the field.

**Expected:** after step 1 the **Knowledge** tab has a blue dot (label "Unsaved changes"), even when you are on another tab. After step 2 the tab with the problem has a red dot (label "Needs attention"). After step 3 the red dot is gone and the blue one stays until you apply or discard.

### TC-SET-23 One bar and one Apply for all tabs

**Steps:**

1. Edit a description in **Repositories**, a branch in **Knowledge**, and the **Prompt language** in **Agent**.
2. Read the bottom bar. Click **Knowledge** in the bar's "Changed in" line.
3. Press **Apply changes**.

**Expected:** the bar says "3 unsaved changes" with "Changed in" followed by **Agent**, **Repositories**, **Knowledge** as links. Clicking **Knowledge** opens that tab. One **Apply changes** writes all three; the message is **Settings applied** and the bar goes away. **Discard** instead of apply would drop the changes of all tabs.

### TC-SET-24 A refused Apply opens the first tab with a problem

**Setup:** an unsaved problem in two tabs, for example an invalid URL in **Knowledge** and an invalid value in another tab with a form field (**Repositories** can no longer hold an invalid value, because it only edits descriptions of up to 100 characters).
**Steps:** Stay on **Rules**. Press **Apply changes**.
**Expected:** Aurox opens the first tab with a problem, in tab order, and the cursor goes to the first invalid field. Both tabs show red dots. Nothing is written.

### TC-SET-25 Tab keyboard

**Steps:** Click a tab, then press the right arrow, left arrow, **End** and **Home**.
**Expected:** focus and the shown topic move to the next, previous, last and first tab. Pressing left on the first tab or right on the last behaves like a normal tab list (wraps or stays); nothing breaks.

### TC-SET-26 The open tab is remembered per workspace

**Steps:** On `multi-repo/` open **Knowledge**. Go to Tasks or another page, then back to **Project Setup**. Switch to another workspace (`one-repo/`) and open **Project Setup**; come back to `multi-repo/`.
**Expected:** `multi-repo/` returns to **Knowledge**. `one-repo/` has its own open tab (**Agent** if you never changed it). Closing the app forgets the choice.

### TC-SET-27 Change board opens the Work Source tab

**Setup:** `multi-repo/` with a board connected.
**Steps:** On the Overview press **Change board**.
**Expected:** **Project Setup** opens on the **Work Source** tab.

### TC-SET-28 Undo stays in the tab

**Steps:** Change a field in **Knowledge** and one in **Agent**. On **Knowledge**, press **Undo changes** on the group, then switch to **Agent**.
**Expected:** you stay on **Knowledge** after Undo, and the **Knowledge** tab loses its blue dot; **Agent** keeps its dot and its change. The group's **Changed** tag disappears with the Undo.
