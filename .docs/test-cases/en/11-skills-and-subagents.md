# Test cases: Skills & subagents

Drafted from the spec; the feature may not be built yet. Fixtures: `/Volumes/Data/itsme/study/ai/owk-test-cases`. Use `a1h-mcare21/` when it holds skills and subagents under `.claude/` in its repositories (check its README first); otherwise add a few by hand to `multi-repo/` (for example `api/.claude/skills/deploy/SKILL.md`, `sso/.claude/skills/deploy/SKILL.md`, `admin-web/.claude/agents/reviewer.md` with `name: reviewer`). Cases need a signed-in AI on **Choose AI**.

## Contents

TC-SKILL-01 Step order in a multi-repo workspace · TC-SKILL-02 No step in a single repo · TC-SKILL-03 List grouped by repo · TC-SKILL-04 Type for a group, Mixed · TC-SKILL-05 Same name in several repos · TC-SKILL-06 Link prefix proposed by rule · TC-SKILL-07 Link prefix limits · TC-SKILL-08 Subagent name clash · TC-SKILL-09 Collapse, expand and Needs you · TC-SKILL-10 Summary line and View details · TC-SKILL-11 Chat hint and ✦ · TC-SKILL-12 Questions and Accept recommendations · TC-SKILL-13 Secret warning on the row · TC-SKILL-14 Secret blocked on Apply · TC-SKILL-15 Nothing found · TC-SKILL-16 Skip step · TC-SKILL-17 Already in root and Other tools · TC-SKILL-18 Apply rows and ✓ n/n · TC-SKILL-19 Apply with a failed item and Retry · TC-SKILL-20 Apply again changes nothing · TC-SKILL-21 Repositories untouched · TC-SKILL-22 instructions.md section and .gitignore block · TC-SKILL-23 Settings tab: Sync, prefix, Open Skills chat · TC-SKILL-24 Repeated rules appear in Rules

---

### TC-SKILL-01 Step order in a multi-repo workspace

**Setup:** `multi-repo/` with skills in some repos, wizard from the start.
**Steps:** Read the step list on the left.
**Expected:** 10 steps; **Skills & subagents** is after **Knowledge** and before **Rules**.

### TC-SKILL-02 No step in a single repo

**Setup:** `one-repo/`.
**Expected:** 8 steps, no **Skills & subagents**.

### TC-SKILL-03 List grouped by repo

**Steps:** Open the step and let Claude scan.
**Expected:** right side **Found in your repositories**; each repo is a block with **Skills (n)** and **Subagents (n)**; each item has a one-line reason when you open the group.

### TC-SKILL-04 Type for a group, Mixed

**Steps:** Change the **Type** of one group; open it and change one item to a different type.
**Expected:** the group menu applies to all items; after a single change it reads **Mixed**. The summary line updates at once.

### TC-SKILL-05 Same name in several repos

**Setup:** the same skill name in two repos, with identical content.
**Steps:** Open both groups. Then change the content of one copy, rescan, and set the item to **Shared**.
**Expected:** there is no **In more than one repo** group and no **Duplicate** type; the item is **Repo-specific** by default and appears in each repo's group. Its reason says "Also in <other repo>" and, for identical content, "Same content in <repos>" (a note, no question). Apply creates one link per repo, such as `/api-deploy` and `/sso-deploy`. With different content and **Shared**, the row asks "The copies differ. Which repository's copy goes to the root? The newest commit is proposed." and marks the newest one "<repo> · newest commit"; Apply copies the chosen one.
**Notes:** with identical content and **Shared** there is no question.

### TC-SKILL-06 Link prefix proposed by rule

**Setup:** repos named like `MCare21.AutomationTest`, `MCare21.PrescriptionService`.
**Expected:** prefixes `autotest` and `prescription`; the example under the field shows `/autotest-<skill>`.

### TC-SKILL-07 Link prefix limits

**Steps:** Type `Auto Test`, then `ab`, then a 15-character name, then the prefix of another repo, then a skill name that already exists in the root.
**Expected:** each is refused with a message; only `a-z0-9`, 3 to 14 characters, unique. A valid prefix updates the example and the summary.

### TC-SKILL-08 Subagent name clash

**Setup:** two repos each with a subagent whose file says the same `name`.
**Expected:** warning on the group "Rename it in the repo or set it to Installed" and a **Needs you** label. Setting one to **Installed** clears it. No file in the repo changes.

### TC-SKILL-09 Collapse, expand and Needs you

**Steps:** Click a repo name; use **Collapse all / Expand all**.
**Expected:** a collapsed block shows one line such as "… · 13 items · 13 links as `autotest-*`". With only one repo to handle, it starts open. A repo with an open question starts open with **Needs you**, even when collapsed. **Collapse all / Expand all** shows only with two or more repos.

### TC-SKILL-10 Summary line and View details

**Steps:** Read the line under the description; press **View details**; close with ✕, **Close**, Esc, then click outside.
**Expected:** a line "Apply writes in the root · N links · N copies · …" (with "N left as is" when needed). The dialog "What Apply writes in the root" shows "Nothing changes in the repositories" and lists **Links**, **Copies**, **.gitignore · Aurox block**, **.workspace/instructions.md**; empty sections are hidden. Focus returns to the button.

### TC-SKILL-11 Chat hint and ✦

**Steps:** Read the hint above the message box; type "you missed the skill `lint` in api, link it".
**Expected:** no ready prompt buttons; the hint names your agent. The list updates and the changed row has ✦.

### TC-SKILL-12 Questions and Accept recommendations

**Setup:** an open question from Claude in the chat.
**Steps:** Press **Continue**; then **Accept recommendations**; then **Continue**.
**Expected:** the first **Continue** says why it cannot continue; after accepting, it moves on.

### TC-SKILL-13 Secret warning on the row

**Setup:** a Shared skill containing `token: abc123` or a `-----BEGIN PRIVATE KEY-----` block.
**Expected:** the row shows "Looks like a secret in <file>:<line>" without the value, and **Link instead** and **Skip**. **Link instead** makes it Repo-specific.

### TC-SKILL-14 Secret blocked on Apply

**Setup:** add a secret to a Shared skill after the step.
**Steps:** Apply.
**Expected:** that item stops with the secret message and is not copied; others carry on.

### TC-SKILL-15 Nothing found

**Setup:** a multi-repo workspace without any `.claude/skills` or `.claude/agents`.
**Expected:** "Nothing found"; **Continue** goes straight on.

### TC-SKILL-16 Skip step

**Steps:** Press **Skip step**, go to **Review**, Apply.
**Expected:** Review shows the step skipped; no copy, no link, no section in `instructions.md`.

### TC-SKILL-17 Already in root and Other tools

**Expected:** at the bottom, collapsed and without actions: **Already in the workspace root** and **Other tools · not touched** (for example `.github/skills`).

### TC-SKILL-18 Apply rows and ✓ n/n

**Steps:** Apply with 7 Repo-specific skills and 2 Shared skills.
**Expected:** **Review** shows the step line ("7 links as autotest-*", "2 copies in the root"). One row per group ("Link 7 skills from …", "Copy 2 skills to the root"); the 7/7 count opens the items, named `/autotest-<name>` for links, the skill name for copies, the file name for subagents; finished rows read ✓ 7/7. Linked skills run as `/<prefix>-<name>` from a session at the root.

### TC-SKILL-19 Apply with a failed item and Retry

**Setup:** create a folder `.claude/skills/autotest-onboard` yourself in the root before Apply.
**Expected:** the group reads for example "6/7 · 1 skipped"; the reason "autotest-onboard: a folder with this name already exists in the root". The list opens by itself. The folder is not overwritten. Apply ends with a note that something needs attention. After you remove it, **Retry** only redoes the missing item.

### TC-SKILL-20 Apply again changes nothing

**Steps:** Apply, then **Update with wizard**, change nothing, apply again.
**Expected:** correct links stay; nothing is duplicated. After you set an item to Installed and apply, its old link is removed but the target remains.

### TC-SKILL-21 Repositories untouched

**Steps:** After Apply, run `git status` in each repo.
**Expected:** clean; no file changed inside the repos.

### TC-SKILL-22 instructions.md section and .gitignore block

**Expected:** `instructions.md` has a **Skills and subagents** section (repo's own first, then the workspace's, then global); it is missing when nothing was copied or linked. The root `.gitignore` Aurox block lists `.claude/skills/<prefix>-*` and `.claude/agents/<prefix>-*.md` for each prefix.

### TC-SKILL-23 Settings tab: Sync, prefix, Open Skills chat

**Setup:** an applied multi-repo workspace.
**Steps:** **Project Setup** → tab **Skills & subagents**. Press **Open Skills chat**.
**Expected:** copied and linked items per repo, the **Link prefix**, **Sync** for copies. **Open Skills chat** opens the step in the wizard. Single repo: no tab.

### TC-SKILL-25 Settings tab shows saved choices and marks new items

**Setup:** an applied multi-repo workspace; then add a new skill folder to one repo.
**Steps:** open **Project Setup** → tab **Skills & subagents**. Without pressing anything, leave the page. Come back and press **Accept new**.
**Expected:** the new item is marked **New** with a proposed **Type**; the header reads "1 new · proposed Type"; its repo is open. Opening or leaving the tab creates no unsaved change. **Accept new** saves the proposals and removes the marks. Changing a **Type** by hand saves only that choice.

### TC-SKILL-24 Repeated rules appear in Rules

**Setup:** two repos with the same rule line in `AGENTS.md`.
**Expected:** this step does not handle it; on **Rules** it appears with ✦ and "repeated in <repo>, <repo>".

**Notes:** Windows (junction, subagent copy) and remote hosts are not covered here.
