# Test cases: Rules

Fixtures: `/Volumes/Data/itsme/study/ai/owk-test-cases`. Most cases need a signed-in AI on **Choose AI**; cases marked (no chat) work without one.

## Contents

TC-RULES-01 Add a rule by hand (no chat) · TC-RULES-02 Edit a rule: Enter, Shift+Enter, Esc · TC-RULES-03 Empty text removes a rule · TC-RULES-04 Move a rule with file pills · TC-RULES-05 Custom file in rules/ · TC-RULES-06 Link to a doc · TC-RULES-07 Remove with × · TC-RULES-08 Undo per line · TC-RULES-09 Ask the agent for a rule · TC-RULES-10 Suggestions with ✦ · TC-RULES-11 Skip step · TC-RULES-12 Continue while the agent is working · TC-RULES-13 Saved rules in Update with wizard · TC-RULES-14 Rule file with no "when" · TC-RULES-15 Single repo keeps AGENTS.md untouched · TC-RULES-16 Unsent Rules chat text survives a restart · TC-RULES-17 Suggestions typed in chat go straight to the right side · TC-RULES-18 Knowledge comes before Rules · TC-RULES-19 Team knowledge Claude can read: Readable now and After Apply · TC-RULES-20 Suggest rules for this repo also reads team knowledge · TC-RULES-21 Only After Apply sources: suggestions from the repositories, link with after Apply · TC-RULES-22 Removing a source in Knowledge marks its doc links · TC-RULES-23 Apply blocked by a broken doc link · TC-RULES-24 Update with wizard: applied team knowledge are Readable now · TC-RULES-25 A setup left half-way reopens at the right step · TC-RULES-26 Not found for a missing local folder · TC-RULES-27 Team knowledge tools in the settings Rules tab · TC-RULES-28 Ready prompts follow the chat language, with no team knowledge prompt · TC-RULES-29 A typed request reads team knowledge too · TC-RULES-30 Changing team knowledge while the Rules chat runs · TC-RULES-31 No team knowledge: no extra turn · TC-RULES-32 Terminal agent: the next ready prompt carries the new team knowledge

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

### TC-RULES-15 Single repo keeps AGENTS.md untouched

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

## Rules after Knowledge: team knowledge

These cases follow the spec decision of 2026-12-07 (Knowledge before Rules; the Rules agent reads team knowledge). Fixtures as in [Knowledge](04-docs.md): `multi-repo-docs` is a repository inside `multi-repo/`; `owk-test-multi-repo-sso-docs` is not, so Aurox clones it on Apply.

### TC-RULES-18 Knowledge comes before Rules

**Setup:** `multi-repo/`, fresh. Then `one-repo/`, fresh.
**Steps:**

1. Go through the wizard up to **Knowledge**. Read the step list and the header.
2. Press **Continue**.
3. Repeat with `one-repo/`.
4. Finish setup of `multi-repo/` and open its settings page.
   **Expected:** step 1: **Knowledge** is step 5 of 10, and its text says the agent can read these docs. Step 2: **Rules** opens as step 7 of 10, after **Skills & subagents**. Step 3: **Knowledge** is step 4 of 8 and **Rules** step 5 of 8. Step 4: the tabs read **Agent, Repositories, Workspace Git, Knowledge, Skills & subagents, Rules, Work Source, Agent Instructions**.
   **Notes:** the totals are 10 and 8 steps. The tabs apply to `multi-repo/`; a single repo has no **Skills & subagents** tab.

### TC-RULES-19 Team knowledge Claude can read: Readable now and After Apply

**Setup:** a signed-in AI; `multi-repo/`, fresh. On **Knowledge**: **Whole workspace** → **Repository URL** `https://github.com/awesome-boilerplate-develop/owk-test-multi-repo-docs.git` (already in this workspace); tick `sso` → **Repository URL** `https://github.com/awesome-boilerplate-develop/owk-test-multi-repo-sso-docs.git`; tick `admin-web` → **Local folder** `multi-repo-docs/teams/clinic-ops`.
**Steps:**

1. Press **Continue** to reach **Rules**.
2. Read the block **Team knowledge Claude can read** at the top of the chat.
   **Expected:** the whole-workspace docs and the `admin-web` folder show **Readable now**. The `sso` docs show **After Apply**. Each line shows its path and a hint: "whole workspace · github.com/awesome-boilerplate-develop/owk-test-multi-repo-docs", "repo knowledge of sso · github.com/…/owk-test-multi-repo-sso-docs", "repo knowledge of admin-web · local folder". Under the list: "When suggesting rules, Claude also reads the ones marked Readable now. Folders cloned on Apply can be linked but not read yet." Personal docs are not listed. There is no **Suggest rules from team knowledge** button; the ready prompts are the usual ones, starting with **Suggest rules for this repo**. Nothing has been cloned: `owk-test-multi-repo-sso-docs` does not exist in the root yet.
   **Notes:** right after opening the step a source may show **Checking…** for a moment.

### TC-RULES-20 Suggest rules for this repo also reads team knowledge

**Setup:** as TC-RULES-19, at **Rules**.
**Steps:**

1. Press **Suggest rules for this repo** and wait for "Waiting for you".
2. Look at the new rows on the right.
3. Run `git status` in `multi-repo-docs/`.
4. Press **Continue**, finish with **Apply**, and open the files in `.workspace/rules/` and `.workspace/instructions.md`.
   **Expected:** step 2: new rules and doc links with ✦. Rules drawn from the code have no **from** line. Rules drawn from the docs show a line **from <file>** naming a file in a **Readable now** source. Doc links point to existing documents; the rules do not copy whole passages. Nothing comes from the `sso` docs content. Step 3: clean, the agent changed nothing. Step 4: the rules and links are written; no **from <file>** text appears in any file.
   **Notes:** expect both kinds in one answer (a real run with Claude gave 7 rules from code, 5 from team knowledge and 2 doc links). Only code rules and no **from** line at all is a failure worth reporting.

### TC-RULES-21 Only After Apply sources: suggestions from the repositories, link with after Apply

**Setup:** a signed-in AI; `one-repo/`, fresh. On **Knowledge**: **Repository URL** `https://github.com/awesome-boilerplate-develop/owk-test-one-repo-docs.git`.
**Steps:**

1. Continue to **Rules** and read the team knowledge block.
2. Press **Suggest rules for this repo** and wait for "Waiting for you".
3. In the chat ask: `Link our release guide from the team knowledge.`
4. Finish with **Apply** and open the linked path.
   **Expected:** step 1: the source shows **After Apply** and the note reads "<path> is cloned when you apply, so Claude can link to it but can’t read it yet. Suggestions come from the repositories only." Step 2: suggestions come from the repository; none has a **from <file>** line. Step 3: the agent may add a doc link whose row carries **after Apply**; it does not claim to have read the docs. Step 4: after the clone the linked path exists.
   **Notes:** with no team knowledge at all, the block is hidden and suggestions come from the repositories only.

### TC-RULES-22 Removing a source in Knowledge marks its doc links

**Setup:** finish TC-RULES-20 up to step 2 (do not apply), with at least one doc link into `multi-repo-docs/teams/clinic-ops`.
**Steps:**

1. Press **Back** to **Knowledge**, untick `admin-web`, press **Continue**.
2. Look at the top of **Rules** and at the doc links.
   **Expected:** the top of the step shows a yellow line "N doc links point to team knowledge you removed in Knowledge." ("1 doc link points…" for one) with **Show**; **Show** scrolls to the first broken link. Each link into the removed folder is yellow with "This doc is no longer in the workspace." and a **Remove link** button; Aurox did not remove it. Normal rules that came from that folder, and links to other files (for example a repository README), are not marked.

### TC-RULES-23 Apply blocked by a broken doc link

**Setup:** TC-RULES-22 done.
**Steps:**

1. Go to **Review & Apply** and try to apply.
2. Press **Go to Rules**, press **Remove link** on each broken link, then return to **Review & Apply** and apply.
   **Expected:** step 1: Apply is refused; the problem reads "“<link>” links to docs that are no longer in the workspace; remove the link on Rules." with **Go to Rules**. Step 2: **Go to Rules** opens **Rules**; after every link is removed the count disappears and Apply succeeds.

### TC-RULES-24 Update with wizard: applied team knowledge are Readable now

**Setup:** a signed-in AI; `multi-repo/` applied with the docs of TC-RULES-19 (so `owk-test-multi-repo-sso-docs` was cloned).
**Steps:** **Update with wizard** → **Rules**; read the team knowledge block, then press **Suggest rules for this repo**.
**Expected:** every source, the `sso` docs included, shows **Readable now**. Suggestions may come from the `sso` docs too, each with **from <file>**.

### TC-RULES-25 A setup left half-way reopens at the right step

**Setup:** a setup of `multi-repo/` left on **Rules** with **Finish later**, saved by a build from before Knowledge moved ahead of Rules. Then the same with one left on **Knowledge**.
**Steps:** open the new build and open the workspace.
**Expected:** the wizard reopens on the same step it was left on (**Rules** or **Knowledge**), with its answers kept, and the step list shows the new order. Steps already reached keep their ✓.
**Notes:** needs an older build to make the saved setup; skip if none is available.

### TC-RULES-26 A local folder that is not there shows Not found

**Setup:** `multi-repo/`, fresh. On **Knowledge**: **Whole workspace** → **Local folder** `no-such-docs` (a folder that does not exist; ignore the path warning if Knowledge shows one).
**Steps:** Continue to **Rules** and read the team knowledge block.
**Expected:** the source shows **Not found**. The note reads "These folders are not on this host, so Claude can’t read them. Check the paths on Knowledge." **Suggest rules for this repo** gives suggestions from the repositories only, with no **from <file>** line.
**Notes:** if **Knowledge** refuses to continue with a missing folder, record that and skip this case.

### TC-RULES-27 The same team knowledge tools in the settings Rules tab

**Setup:** a signed-in AI; `multi-repo/` applied with the docs of TC-RULES-19.
**Steps:**

1. Open the workspace settings page and the **Rules** tab.
2. Read the area above **Talk to Claude**.
3. Press **Suggest rules for this repo** and wait for "Waiting for you".
   **Expected:** step 2: the block **Team knowledge Claude can read** is shown with every source **Readable now**, and the note starts "When suggesting rules, Claude also reads…". The ready prompts have no **Suggest rules from team knowledge**. Step 3: suggestions include rules from the code and rules with **from <file>** from the team knowledge.
   **Notes:** a workspace with no team knowledge shows no block.

### TC-RULES-28 Ready prompts follow the chat language, with no team knowledge prompt

**Setup:** as TC-RULES-19, with the workspace language set to Vietnamese on **Agent**.
**Steps:** at **Rules**, read the ready prompts.
**Expected:** the first prompt reads **Gợi ý rule cho repo này**; there is no **Gợi ý rule từ team knowledge**. The block title, statuses and note stay in English.

### TC-RULES-29 A typed request reads team knowledge too

**Setup:** as TC-RULES-19, at **Rules**.
**Steps:** in the chat type `Suggest a few rules for this workspace.` and wait for "Waiting for you".
**Expected:** like TC-RULES-20: rules from the code with no **from** line, and rules from the readable docs with **from <file>**, all with ✦ on the right.

### TC-RULES-30 Changing team knowledge while the Rules chat runs

**Setup:** a signed-in AI with a native chat (not a terminal agent); `multi-repo/`, fresh. On **Knowledge**: only **Whole workspace** → **Repository URL** `https://github.com/awesome-boilerplate-develop/owk-test-multi-repo-docs.git`.
**Steps:**

1. Continue to **Rules**, press **Suggest rules for this repo** and wait for "Waiting for you". Note the rows on the right.
2. Press **Back** to **Knowledge**, tick `admin-web` → **Local folder** `multi-repo-docs/teams/clinic-ops`, press **Continue**.
3. Watch the chat until the agent is idle again.
4. Press **Back**, then **Continue** without changing anything.
5. Type `Suggest more rules.` and wait for "Waiting for you".
   **Expected:** step 2: the block now lists the `admin-web` folder, maybe **Checking…** first. Step 3: once every source is checked and the agent is idle, Aurox sends one short message with the new team knowledge list; the agent answers in one line and suggests nothing; the right side does not change. Step 4: no new message is sent. Step 5: new suggestions may carry **from <file>** naming a file in `multi-repo-docs/teams/clinic-ops`.
   **Notes:** if the agent is still busy when you come back, the message waits until its turn ends. It is never sent while a source shows **Checking…**.

### TC-RULES-31 No team knowledge: no extra turn

**Setup:** a signed-in AI with a native chat; `one-repo/`, fresh, no team knowledge on **Knowledge**.
**Steps:**

1. Continue to **Rules**, press **Suggest rules for this repo** and wait for "Waiting for you".
2. Press **Back** to **Knowledge**, then **Continue** without adding team knowledge.
   **Expected:** step 1: no team knowledge block. Step 2: Aurox sends no message to the agent; the chat stays as it was.

### TC-RULES-32 Terminal agent: the next ready prompt carries the new team knowledge

**Setup:** an AI agent running in a terminal (Aurox shows **Copy message** instead of sending); `multi-repo/` as in TC-RULES-30 step 1.
**Steps:**

1. Do TC-RULES-30 step 2.
2. Back on **Rules**, press **Suggest rules for this repo** and copy the message.
   **Expected:** step 1: Aurox sends nothing by itself. Step 2: the copied message starts with the new team knowledge list (including the `admin-web` folder), followed by the prompt's words.
   **Notes:** skip if no terminal agent is set up.
