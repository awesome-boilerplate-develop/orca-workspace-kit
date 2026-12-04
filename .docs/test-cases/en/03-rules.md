# Test cases: Rules

Fixtures: `/Volumes/Data/itsme/study/ai/owk-test-cases`. Most cases need a signed-in AI on **Choose AI**; cases marked (no chat) work without one.

## Contents

TC-RULES-01 Add a rule by hand (no chat) · TC-RULES-02 Edit a rule: Enter, Shift+Enter, Esc · TC-RULES-03 Empty text removes a rule · TC-RULES-04 Move a rule with file pills · TC-RULES-05 Custom file in rules/ · TC-RULES-06 Link to a doc · TC-RULES-07 Remove with × · TC-RULES-08 Undo per line · TC-RULES-09 Ask the agent for a rule · TC-RULES-10 Suggestions with ✦ · TC-RULES-11 Skip step · TC-RULES-12 Continue while the agent is working · TC-RULES-13 Saved rules in Update with wizard · TC-RULES-14 Rule file with no "when" · TC-RULES-15 Single repo keeps AGENTS.md untouched · TC-RULES-16 Unsent Rules chat text survives a restart · TC-RULES-17 Suggestions typed in chat go straight to the right side

---

### TC-RULES-01 Add a rule by hand (no chat)

**Setup:** `multi-repo/`, wizard at **Rules**.
**Steps:** Press **+ Add rule**, type `Use bun as the package manager`, press **Enter**.
**Expected:** a row appears under **Every task** with the text; the title counts "1 rule · 1 file" (**instructions.md**). Nothing is written yet.

### TC-RULES-02 Edit a rule: Enter, Shift+Enter, Esc

**Setup:** after TC-RULES-01.
**Steps:** Click the rule text, change it, press **Esc**. Click again, change it and press **Enter**. Click again, press **Shift+Enter**.
**Expected:** **Esc** restores the old text; **Enter** saves; **Shift+Enter** inserts a new line instead of saving. Hovering a rule shows a frame around the text.

### TC-RULES-03 Empty text removes a rule

**Steps:** Click a rule, delete all its text, press **Enter**.
**Expected:** the rule is gone and the count goes down.

### TC-RULES-04 Move a rule with file pills

**Setup:** at least one rule under **Every task**.
**Steps:** Click the file pill `rules/git.md` (or another existing file) under the rule.
**Expected:** the rule moves to the group of that file (named after what the agent does, with sub-line `rules/<file>.md · linked from instructions.md`). The title counts the new file.

### TC-RULES-05 Custom file in rules/

**Steps:** On a rule choose **Custom file in rules/…**, type `testing` as the file name, type a "when" such as `When running tests`, press **Move**. Then try a name over the limit.
**Expected:** a group for `rules/testing.md` appears. A too long name shows "A rule file name holds at most … characters." **Cancel** closes the form.

### TC-RULES-06 Link to a doc

**Setup:** `one-repo/` (it has a README at its root).
**Steps:** Choose **Link to a doc** on a rule, type `README.md`, press **Link**. Repeat with `nope.md`.
**Expected:** `README.md` appears under **Reference docs**. `nope.md` shows "No file at nope.md in this workspace." and is not linked.

### TC-RULES-07 Remove with ×

**Steps:** Press **×** at the end of a rule row.
**Expected:** the rule disappears at once.

### TC-RULES-08 Undo per line

**Steps:** Add a rule, edit it, move it, then press **Undo** three times.
**Expected:** each press reverses the last change in reverse order. **Undo** is greyed out when nothing is left. The change history also survives leaving and re-entering the wizard.

### TC-RULES-09 Ask the agent for a rule

**Setup:** a signed-in AI; wizard at **Rules**.
**Steps:** In the chat type `I want commits to always have the author luanlt15` and send.
**Expected:** the status shows "<agent> is updating rules…". The agent may ask for the email in the chat. When it finishes, a rule appears under a git group such as `rules/git.md`, written in a short imperative sentence in the **File language**. Your own edits made meanwhile are kept.

### TC-RULES-10 Suggestions with ✦

**Steps:** Press the prompt **Suggest rules for this repo**.
**Expected:** suggested rules are added to the right side with ✦ ("Suggested by <agent>"). Remove one with **×**; it stays removed.
**Notes:** ideas the agent thinks of without being asked stay in the chat. **Waiting for you** only holds a possible rewrite of a rule you edited, or suggestions from a turn Aurox sent itself.

### TC-RULES-11 Skip step

**Steps:** Press **Skip step**.
**Expected:** the step shows **Skipped** in the list; the screen says "Skipped: no rules are added." Review says "No rules — skipped". Apply writes no rule files.

### TC-RULES-12 Continue while the agent is working

**Steps:** Send a request and immediately press **Continue**.
**Expected:** a message "<agent> is still updating rules…" with **Continue with current table**. Choosing it continues with what the table shows.

### TC-RULES-13 Saved rules in Update with wizard

**Setup:** a workspace applied with 2 every-task rules and 1 rule file (after TC-WIZ-12 plus rules).
**Steps:** **Update with wizard**, open **Rules**. Edit one rule, delete another, move a third to a different file, then **Review & Apply** and **Apply**.
**Expected:** the right side starts with all saved rules. After Apply the edited line is replaced in place, the deleted one is gone from its file, the moved one is in the new file. A rule file with no rules left is deleted and its link removed from `instructions.md`. Text you wrote by hand in those files is kept. Apply without any change writes nothing.

### TC-RULES-14 Rule file with no "when"

**Setup:** in `.workspace/rules/` of an applied workspace remove the `when` line of a rule file, then **Update with wizard** → **Rules**.
**Expected:** the file is shown with the note "No "when" line in this rule file" (settings page) or Apply says "This rule file has no “when to apply” text, so Aurox didn't write it. Add it on the Rules step and try again."

### TC-RULES-15 Single repo keeps AGENTS.md untouched · TC-RULES-16 Unsent Rules chat text survives a restart · TC-RULES-17 Suggestions typed in chat go straight to the right side

**Setup:** `one-repo/`.
**Steps:** Add an every-task rule, finish setup, open `AGENTS.md` and `.workspace/instructions.md`.
**Expected:** the rule is in the **Always** part of `.workspace/instructions.md`. `AGENTS.md` only changed by the Aurox block.

### TC-RULES-16 Unsent Rules chat text survives a restart

**Setup:** a signed-in AI; wizard at **Rules**.
**Steps:**

1. Type `Commits must mention the ticket number` in the chat box. Do not send it.
2. Quit Aurox completely and open it again, then return to the same workspace and the **Rules** step.
3. Send the text, then restart again.
   **Expected:** after step 2 the text is still in the box. After sending, the box is empty and the old text does not come back after the restart.
   **Notes:** same behaviour for the **Describe** box on **Start**.

### TC-RULES-17 Suggestions typed in chat go straight to the right side

**Setup:** a signed-in AI; a folder with several repos (for example the multi-repo fixture); wizard at **Rules**.
**Steps:**

1. In the chat type (do not use the **Suggest rules for this repo** button): `Besides the rules already suggested, scan the sub-repos and suggest more rules we should have.`
2. Wait for the status to return to "Waiting for you".
3. Look at the right side without scrolling to the bottom.
4. Press **×** on one new rule, then press **Undo** on it.
5. Press **Continue** and finish with **Apply**.
6. Repeat steps 1-3 in the same language you do not normally use (for example in Vietnamese).
7. Finish setup, then open **Update with wizard**, and repeat steps 1-3.
   **Expected:** after step 2 the new rules are in the table with ✦ and "Suggested by <agent>", not hidden under **Waiting for you**. Step 4: **×** removes it, **Undo** brings it back. After step 5 the new rules are written to the rule files; the removed one is not. Steps 6 and 7 behave the same.
   **Notes:** **Waiting for you** must not contain these rules. It only holds a possible rewrite of a rule you edited, or suggestions from a turn Aurox sent itself. Restarting Aurox between sending and the reply must not change the result.
