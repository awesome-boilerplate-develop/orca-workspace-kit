# Settings page and Update with wizard

## What it is for

After the first setup, the **Project Setup** menu opens a **settings page** instead of the wizard. Use it to change anything you chose during setup, without going through every step again.

The subtitle says: "<name> is set up. Change any setting here, or update it step by step with the wizard; nothing is written until you apply."

## What is on the page

Each part is a block you edit in place:

- **Agent**: the Setup AI, the switch that makes it the workspace's default agent, and the **Language** settings.
- **Repositories** (or **Repository**): roles of each repository and adding repositories (paste clone URLs).
- **Workspace Git** (or **Local files**): the Git status, **Add remote…** (opens a terminal at the root with the command to run) and a preview of the Aurox block.
- **Rules**: the rule files with their "when" line, **Open**, ready prompts and **Open Rules chat**. The same two halves as the wizard, but the left half has no message box. See [Rules](03-rules.md).
- **Docs**: **Personal docs** with **Open in Explorer**, and the same Team docs form as in the wizard ([Docs](04-docs.md)).
- **Work Source**: the connected board, with **Open Tasks**, **Change board** and **Disconnect**, or **Connect board** when none is connected. See [Work Source](05-work-source.md).
- **Agent Instructions**: preview of `AGENTS.md` and `instructions.md`.

Changing a form writes nothing yet.

## Apply changes or Discard

1. Change what you want. The bar at the bottom shows the number of changes ("2 unsaved changes") and what **Apply changes** would write ("Apply changes writes …" or "Nothing on disk changes.").
2. Press **Apply changes** to write only what changed. Aurox regenerates `.workspace/instructions.md`. You get the message **Settings applied**.
3. Press **Discard** to drop all your edits. The message "Discarded N changes" has an **Undo** button to bring them back.

If the settings file changed on disk while you were editing, a notice offers **Reload and keep my changes** or **Discard my changes**. Apply changes waits until you choose, so nothing is overwritten.

## Undo changes

Undo is available here and in **Update with wizard**. It comes in three sizes:

| Size              | Where                                                                                                      | What it does                             |
| ----------------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| One block         | **Undo** on **Whole workspace** or on a repository row in **Docs per repository**; **Undo** on a rule line | Puts that block back to the saved values |
| One step or group | **Undo changes** at the top of the step (wizard) or the group (settings page)                              | Puts that whole step back                |
| Everything        | **Discard**                                                                                                | Drops every change                       |

How it works:

- A button shows only when that part is different from what is saved.
- Pressing it undoes immediately, with no question. A message such as "Docs: 2 changes undone" has a **Redo** button. **Redo** stops working once you edit again ("Redo is no longer available: the settings changed since.").
- Undoing a repository in **Docs per repository** returns it exactly as saved: ticked just now becomes unticked, unticked just now becomes ticked with its old docs.
- Undoing a block or step also restores both **Repository URL** and **Local folder** choices, and forgets what the radio switch was remembering.
- Undoing a step only restores that step's fields. If another step depends on it, you may see an error there; Aurox does not fix it for you.
- A step with a change has the **Changed** tag in its group on the settings page, and a blue dot on its number in the wizard step list.

## Update with wizard

Press **Update with wizard** at the top of the page to go through the steps again.

- The steps look the same as the first setup, but they show your current values: your AI is already chosen, saved rules are in the right half, and so on.
- **Every step is open** with a check mark. A step skipped the first time still shows **Skipped**. Click any step to jump to it.
- If you skipped only Team docs, **Docs** keeps its check and shows a small ring with **1/2**: green half set up, yellow half skipped.
- Review & Apply works as before. Answers you did not change write nothing.
- Press **Close** to leave. If you changed something, Aurox asks "Discard these changes?" (**Discard answers** or keep going). If you came from the settings page, your unsaved edits there come back.
- There is no **Cancel setup** here, because the workspace is already set up.

## Ticking a repository opens a blank form

On **Docs per repository**, ticking a repository always opens an empty form, even if you unticked it a moment ago. To bring the old docs back, use **Undo** on that row.

## Tips and limits

- Apply changes cannot run on some remote hosts (older Aurox, or SSH hosts): the page tells you at the top.
- If `.workspace/instructions.md` was damaged, the page shows **Unsaved settings on hold** and lets you repair the file or **Discard unsaved changes**.
- If a setting changed both on this page and in the file, choose **Keep mine** or **Use the file's**.

## Common problems

- **"Something on disk changed since this page read it."** Check the settings and the list in the bar, then **Apply changes** again.
- **Apply changes stopped on a row.** **Retry** it, or **Back to editing**; changes not applied yet are kept.
