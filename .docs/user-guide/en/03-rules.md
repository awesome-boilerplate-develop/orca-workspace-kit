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
- **A rule is under "Waiting for you".** Aurox only holds a possible rewrite of a rule you changed, or a suggestion from a message Aurox sent for you (not one you typed). Press **Add “…”** to keep one. Suggestions you asked for in the chat do not wait here; they appear in the table with a ✦.
