# Rules

## What it is for

Rules are short instructions your agents must follow in this workspace, for example "Use bun as the package manager" or "Commit as author …". This step is **optional**: you can **Skip step**.

## When to use it

- You have habits you do not want to repeat in every chat.
- You want agents to open the right guide at the right moment (git rules when committing, testing rules when testing).

## How the screen is laid out

The screen has two halves (stacked on a narrow window, with the result on top):

- **Left, Talk to <agent>:** a chat. Say a rule in your own words, or press a ready prompt such as **Suggest rules for this repo**. The agent puts each rule in the right file and asks you if it lacks information (for example an email address).
- **Right, Will be written on Apply:** exactly what Apply will write. The title counts rules and files, for example "5 rules · 2 files".

The right side has groups named after what the agent does:

- **Every task**: always followed; written in `instructions.md`.
- A group per topic, such as **When committing, branching or opening a PR**: stored in a file under `rules/` and linked from `instructions.md` with the moment to open it.
- **Reference docs**: links to docs that already exist (README, docs/…). Agents open them when needed.
- In a multi-repo workspace you may also see **Keep in AGENTS.md** and **Merge into skill**.

## Edit in place

Each rule is one row.

1. Click the rule text to edit it. **Enter** saves, **Shift+Enter** makes a new line, **Esc** cancels. Saving an empty text removes the rule.
2. Under the text are **file pills**. Click one to move the rule to another file: `instructions.md`, a `rules/<file>.md`, **Link to a doc**, **✦ Let <agent> choose the file**, or **Custom file in rules/…** (type a file name and when agents should open it, then **Move**). The rule moves to its new group.
3. For **Link to a doc**, type the path of the doc from the workspace root and press **Link**. Aurox only links a doc that exists; it does not copy its content.
4. Press **×** at the end of the row to remove a rule.
5. A ✦ means the agent suggested the rule. Agents only add suggestions when you ask for them, either with **Suggest rules for this repo** or by typing a request in the chat in any language. Those suggestions go straight into the table on the right with a ✦; press **×** to drop one. Other ideas the agent thinks of on its own appear in the chat only.

At the bottom of the right side:

- **Undo** reverses your last change on this side, one at a time. It is greyed out when there is nothing to undo.
- **+ Add rule** adds an empty row to **Every task** and puts the cursor in it.

Your own edits always win over the agent's later changes.

## Rules from your team knowledge

**Rules** comes after **Knowledge** (in a multi-repo workspace, after **Skills & subagents** too), so the agent on this step knows the team knowledge you set there.

At the top of the chat, the block **Team knowledge Claude can read** lists each team knowledge source with its status:

- **Readable now**: a local folder, or a repository URL that is already one of the workspace's repositories. The agent can read it.
- **After Apply**: a docs repository that Aurox clones only when you apply. The agent cannot read it yet, but it can link to the path the docs will have, with an **after Apply** label on the row.
- **Not found**: a folder that is not on the machine running the workspace. Check the path on **Knowledge**.
- **Checking…**: Aurox is still checking whether the folder is there. It changes in a moment.

Each line shows the path, then where the docs belong and what they are, for example "whole workspace · local folder", "repo knowledge of api · folder outside the workspace" or "whole workspace · github.com/acme/team-docs". A short note under the list says what the agent can read now. The block is hidden when the workspace has no team knowledge.

Personal docs are never shown to the agent: they belong to you only.

There is no separate button for team knowledge. When you ask for rule suggestions, with **Suggest rules for this repo** or in your own words, the agent scans the repositories as usual and, when at least one source is **Readable now**, also reads those sources. The note under the block says so: "When suggesting rules, Claude also reads the ones marked Readable now. Folders cloned on Apply can be linked but not read yet."

1. Press **Suggest rules for this repo**, or type a request such as "suggest some rules".
2. The agent reads the repositories and the readable sources (it never changes them). It adds rules from the code, rules taken from your docs, and **doc links** to the existing documents. It links to a document instead of copying its content into a rule.
3. Each suggestion lands on the right side with a ✦. A rule taken from your docs shows a small line **from <file>** under it, so you know where it came from. Rules taken from the code have no such line. The line is only for you; it is not written into the rule file.

If no source is **Readable now** (or the workspace has no team knowledge), suggestions come from the repositories only, as before.

### Changing team knowledge while the Rules chat runs

If you go back to **Knowledge** and change your team knowledge while the Rules chat is open, Aurox tells the agent about the new list once, when you come back to **Rules**:

- it waits until the agent has finished its turn and every source has been checked (no source left on **Checking…**);
- it sends one short turn that only gives the new list. The agent replies in a line and does not suggest anything or change the right side;
- each change is sent only once, and a workspace without team knowledge never gets this turn.

With an agent running in a terminal, Aurox does not send this turn; the next ready prompt you press carries the new list instead.

### Going back to Knowledge and removing a source

If you go back to **Knowledge** and remove a source after you made rules:

- each doc link that pointed into it turns yellow with the note "This doc is no longer in the workspace." and a **Remove link** button. Aurox never removes it for you;
- normal rules that came from that source stay as they are: they are your rules now;
- the top of **Rules** says how many links are broken ("1 doc link points to team knowledge you removed in Knowledge.") with a **Show** button that scrolls to the first one;
- **Review & Apply** will not apply while a broken link is left. It names the link ("… links to docs that are no longer in the workspace; remove the link on Rules.") and offers **Go to Rules**.

A link into a folder that is still one of your team knowledge, or into any other file of the workspace, is never marked.

## Continue or skip

- **Continue** writes exactly what the right side shows. If the agent is still working, you get **Continue with current table**.
- If the agent's rule plan has problems, a message offers **Ask <agent> to fix** or **Skip step**.
- **Skip step** means no rules are written. The step shows **Skipped** and a note: "Skipped: no rules are added."

## Update with wizard

When you reopen Rules from a workspace that is already set up, the right side shows **all saved rules**: every-task rules, each line of each `rules/*.md` file, and doc links. You can edit, move or delete them like new ones. On Apply:

- a deleted rule disappears from its file;
- an edited rule is replaced in place;
- a moved rule goes to the new file;
- a rule file with no rules left is deleted, with its link.

Team knowledge you already applied are all **Readable now** here, so the agent reads them whenever you ask for suggestions. The **Rules** tab of the workspace settings shows the same team knowledge block and broken-link notice.

Only the rule lines Aurox can read safely are touched; anything else you wrote in those files stays. If a file has content Aurox cannot edit safely, Review says "<file> has content Aurox can't edit safely - edit it by hand or undo the change". Such saved rules may be shown read-only; edit them by hand in `.workspace/`.

## Single repo

Every-task rules go in the **Always** part of `.workspace/instructions.md`. Aurox never edits your team's `AGENTS.md` for rules.

## Tips and limits

- Write each rule as one short, clear sentence.
- A rule file needs a "when" line (when agents should open it). Without it Aurox does not write the file; add it on this step.
- More than 500 saved rules are shown read-only, never cut.
- Nothing is written until **Apply**.

## Common problems

- **The right side did not change after chatting.** Wait until the agent says "Waiting for you". The table updates when it finishes its turn.
- **"Rule plan has problems".** Press **Ask <agent> to fix**.
- **No rule shows a from <file> line.** No source is **Readable now**, so suggestions came from the repositories only. Your team knowledge may be a repository that Aurox clones on Apply: point **Knowledge** at a local folder, or apply first and use **Update with wizard**. The agent may also simply have found nothing in the docs worth a rule.
- **Where is the Suggest rules from team knowledge button?** It was removed. **Suggest rules for this repo** (or asking in your own words) now reads the readable team knowledge too.
- **Apply is blocked by a broken doc link.** You removed its source in **Knowledge**. Press **Go to Rules**, then **Remove link** or pick another doc.
- **A rule is under "Waiting for you".** Aurox only holds a possible rewrite of a rule you changed, or a suggestion from a message Aurox sent for you (not one you typed). Press **Add “…”** to keep one. Suggestions you asked for in the chat do not wait here; they appear in the table with a ✦.
