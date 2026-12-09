# Skills & subagents

## What it is for

Your repositories may hold skills (`.claude/skills/`) and subagents (`.claude/agents/`). An agent that starts at the workspace root does not see them at first: a skill in a child folder is only loaded after the agent has read or edited a file in that folder, and a subagent in a child folder is not loaded at all.

This step lets Claude look through your repositories, suggest where each skill and subagent should live, and lets you check the result before anything is written. This step is **optional**: you can **Skip step**. It only exists in a multi-repo workspace; in a single repo the skills already sit at the root.

## When to use it

- Your repositories have their own skills or subagents and you want them available from the workspace root from the first message.
- The same skill exists in several repositories and you want each one reachable under its own prefix, or one shared copy.

## How the screen is laid out

**Skills & subagents** comes after **Knowledge** and before **Rules**. It looks like the **Rules** step:

- **Left:** the chat with your agent. There are no ready prompts. A faint hint above the message box says: "Tell Claude what to add or change, for example a skill it missed or a different type. The list on the right updates." (the name follows the agent you chose).
- **Right, Found in your repositories:** the list of what Claude found. A ✦ marks a row Claude changed after you talked to it.

Under the step description a one-line summary says what Apply will do, for example "Apply writes in the root · 13 links · 0 copies · .gitignore · instructions.md" (with "N left as is" when some items stay). It updates as soon as you change a **Type** or a prefix. Press **View details** to open "What Apply writes in the root", which lists every path under **Links**, **Copies**, **.gitignore · Aurox block** and **.workspace/instructions.md**. Empty sections are hidden. It states "Nothing changes in the repositories". Close it with ✕, **Close**, Esc or a click outside.

## The three types

Each item has a **Type**. Apply never deletes or edits anything inside your repositories.

| Type          | What Apply does                                                                                                                                   |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repo-specific | The default for every item. Leaves it in its repository and creates a link `<prefix>-<name>` in the root.                                         |
| Shared        | Copies it into the root (`.claude/skills/<name>/` or `.claude/agents/<name>.md`). You can commit the copy. Only you choose it; Claude never does. |
| Installed     | Leaves it alone: a skill installed from a marketplace or plugin, or one you choose not to bring to the root.                                      |

A skill can depend on its repository (relative paths, packages, test commands, its `AGENTS.md`). That is why Aurox links by default, and the prefix tells the agent which repository the skill is for. If the same name is in two repositories you get two links, for example `/api-deploy` and `/web-deploy`, even when the content is identical.

## Read and edit the list

1. Look at the groups. Each repository is one block with **Skills (n)** and **Subagents (n)**. The group line shows the item names and one **Type** menu for the whole group (**Mixed** when the items have different types).
2. Open a group to change one item. Each item has a one-line reason from Claude.
3. An item with the same name in several repositories appears in each of those repositories. Its reason line says "Also in <other repositories>". When the content is identical it adds "Same content in <repositories>"; this is only a note and nothing is asked. You may set it to **Shared** if the copy does not use anything from its repository.
4. At the bottom, collapsed and with no actions: **Already in the workspace root** and **Other tools · not touched** (for example Copilot's `.github/skills`).
5. Click a repository name to collapse or expand it. A collapsed block shows one summary line such as "MCare21.AutomationTest · 13 items · 13 links as `autotest-*`". With two or more repositories you also get **Collapse all / Expand all**.

By default a workspace with one repository to handle opens it. A repository that needs your decision (an unanswered question, a subagent with a clashing name) stays open and carries a **Needs you** label, even when collapsed. The others start collapsed.

## Link prefix

Every repository with Repo-specific items has a **Link prefix** bar under its name. It is an editable field with a live example, such as "Repo-specific items are linked as `/autotest-capture-locators`".

Aurox proposes the prefix by itself, short and readable: it drops the project name shared by most repositories and words like `api`, `service` or `ui`, keeps at most two words and shortens a fixed list of long words (automation → auto, performance → perf). For example `MCare21.AutomationTest` becomes `autotest` and `MCare21.PrescriptionService` becomes `prescription`.

Rules when you edit it: only `a-z` and `0-9`, 3 to 14 characters, not the same as another repository's prefix, and not the same as a skill or subagent name already in the root. Aurox tells you when it does not fit so you can fix it.

## Names when you call them

A skill is called by its folder name, so the link `<prefix>-<name>` always works (for example `/autotest-generate-test`) and never replaces a skill of the root. A subagent is recognised by the `name` written inside its file; the file name does not matter, and when two subagents share a `name` Claude loads only one. A Repo-specific subagent whose `name` clashes with the root or another repository shows a warning on its group: "Rename it in the repo or set it to Installed". Aurox does not edit files in the repository.

## Choosing which copy is shared

If you set an item to **Shared** and its copies differ between repositories, the row shows "The copies differ. Which repository's copy goes to the root? The newest commit is proposed." with a menu of repositories; the proposed one is marked "<repo> · newest commit". With identical copies there is no question.

## Questions from Claude

When Claude needs your choice, it asks a numbered list. Each question has a suggested answer. Press **Accept recommendations** to take them all. If questions are still open when you press **Continue**, a message tells you why it cannot continue.

## Secrets

Claude is told not to read or copy `.env` files, keys or tokens. If a skill looks like it holds a secret, Claude says so in the chat and suggests Repo-specific instead of a copy.

Aurox also checks the files of every Shared item before copying, for things like `password=`, `token:`, private key blocks and keys that start with `ghp_`, `github_pat_`, `AKIA` or `xox`. If something matches, the item stops with "Looks like a secret in <file>:<line>" (the value is never shown) and two buttons:

- **Link instead**: the item becomes Repo-specific; the file stays in the repository and in the root `.gitignore`.
- **Skip**: the item is not brought to the root.

Links need no check. The check runs here as an early warning on the row, and again on Apply, where it really blocks the copy.

## Nothing found, or skip

- If the repositories hold no skill or subagent, the step says "Nothing found" and **Continue** moves on.
- **Skip step** copies and links nothing.

## What Apply does with it

On **Review & Apply** the step has its own line on **Review**, with **Change** to come back. The line reads for example "7 links as autotest-*", "2 copies in the root" and "1 left as is", or "No skills or subagents linked or copied — skipped" when there is nothing to do. When you apply, each group has one row, for example "Link 7 skills from MCare21.AutomationTest" or "Copy 2 skills to the root". Under each row a count such as 7/7 opens the list of items, named the way you use them: a linked skill by the name you type (`/autotest-onboard`), a copied skill by its own name, a subagent by its file name. When all is done the row shows ✓ 7/7. If some items cannot be done it shows for example "6/7 · 1 skipped" and the list opens by itself with the reason of each, such as "autotest-onboard: a folder with this name already exists in the root". A skipped item also makes Apply finish with a note that something needs your attention. **Retry** and **Skip** apply to the whole group; **Retry** only redoes the items not yet done.

Aurox never overwrites something it did not create: a file, folder or link already in the place gives a failed row with **Retry** and **Skip**. Applying again keeps correct links, creates missing ones and removes links Aurox made that you no longer want (only the link, never the target).

On macOS and Linux a link is a relative symbolic link, so moving the whole root keeps it working. On Windows a skill uses a junction (no admin rights needed; Aurox recreates it when you open a moved workspace) and a subagent is copied instead, with a **Sync** button on the settings page to copy it again when the repository changes.

`instructions.md` gets a **Skills and subagents** section telling agents to use a repository's own skills and subagents first, then the workspace's, then your global ones. Aurox adds the link and copy paths to the `.gitignore` block, so linked items do not show up as changes in the root.

## After setup

The settings page has a **Skills & subagents** tab (multi-repo only) with the copied and linked items per repository, the **Link prefix**, **Sync** for copies and **Open Skills chat**, which opens this step in the wizard. See [Settings and updates](07-settings-and-update.md).

Opening this tab changes nothing by itself: it shows what you saved. If you added a skill or subagent to a repository since then, it appears marked **New** with a proposed **Type**, the header reads "N new · proposed Type", and its repository opens by itself. Press **Accept new** to take the proposals into your saved choices, or change the **Type** of an item yourself. Until you do, the new items are not saved.

## Tips and limits

- Your own global skills (`~/.claude/skills`) are not scanned or copied: they belong to you in every workspace.
- Skills installed from a marketplace or plugin are left alone.
- Repeated rules found in the `AGENTS.md` files of your repositories are not handled here: they appear in the **Rules** step.
- If a repository gets a new skill after you applied, Aurox does not warn you yet; open the step again.

## Common problems

- **A skill is missing at the root.** Check its **Type**. Installed and left-as-is items are not brought to the root.
- **"Looks like a secret in …".** Choose **Link instead** or **Skip**.
- **A row failed on Apply with "a folder with this name already exists in the root".** Rename or remove that folder, or change the item's prefix, then **Retry**.
- **Two subagents with the same name.** Rename one in its repository, or set one to Installed.
