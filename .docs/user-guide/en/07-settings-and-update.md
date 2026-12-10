# Settings page and Update with wizard

## What it is for

After the first setup, the **Project Setup** menu opens a **settings page** instead of the wizard. Use it to change anything you chose during setup, without going through every step again.

The subtitle says: "<name> is set up. Change any setting here, or update it step by step with the wizard; nothing is written until you apply."

## What is on the page

Under the page title is a row of **tabs**, one per topic. Click a tab to see that topic; only one shows at a time. The content is up to about 1040 px wide. On a wide window a topic with two parts puts them side by side (**Agent** next to **Language**, team knowledge next to docs per repository, and so on); on a narrow window they stack. On a very narrow window the row of tabs scrolls sideways.

- **Agent**: the Setup AI, the switch that makes it the workspace's default agent, and the **Language** settings.
- **Repositories** (or **Repository**): the same two halves as the wizard step: the lines Aurox will write for each repository (edit a description in place) and **Open Repositories chat** to change roles, leave one out or add one to clone. See [Repositories](02-repositories.md).
- **Workspace Git** (or **Local files**): the Git status, **Add remote…** (opens a terminal at the root with the command to run) and a preview of the Aurox block.
- **Knowledge**: **Personal docs** with **Open in Explorer**, and the same Team knowledge form as in the wizard ([Knowledge](04-docs.md)).
- **Skills & subagents** (multi-repo only): the copied and linked items per repository, the **Link prefix**, **Sync** for copies that replace a link, and **Open Skills chat**, which opens that step in the wizard. See [Skills & subagents](11-skills-and-subagents.md).
- **Rules**: the rule files with their "when" line, **Open**, ready prompts and **Open Rules chat**. The same two halves as the wizard, but the left half has no message box. See [Rules](03-rules.md).
- **Work Source**: the connected board, with **Open Tasks**, **Change board** and **Disconnect**, or **Connect board** when none is connected. See [Work Source](05-work-source.md).
- **Agent Instructions**: preview of `AGENTS.md` and `instructions.md`.

Every form still edits in place. Changing a form writes nothing yet.

### Tab dots, keyboard and memory

- A tab with unsaved changes shows a **blue dot**. A tab with a problem shows a **red dot** (after **Apply changes** was refused).
- Use the left and right arrow keys to move between tabs, and **Home** or **End** to jump to the first or last.
- Aurox remembers the open tab for each workspace while the app runs. Leave the page and come back, and you land on the same tab.
- Links from other places open the right tab. For example, **Change board** on the Overview opens **Work Source**.

## Apply changes or Discard

One bar at the bottom serves **all tabs**, so you can edit in several tabs and apply once.

1. Change what you want, in any tab. The bar shows the number of changes ("2 unsaved changes"), then "Changed in" with the name of each tab that has changes, then what **Apply changes** would write ("Apply changes writes …" or "Nothing on disk changes."). Click a tab name in the bar to jump to it.
2. Press **Apply changes** to write only what changed, across every tab. Aurox regenerates `.workspace/instructions.md`. You get the message **Settings applied**.
3. If Apply cannot continue because of a problem, Aurox opens the first tab with a problem and puts the cursor in the field to fix.
4. Press **Discard** to drop all your edits in every tab. The message "Discarded N changes" has an **Undo** button to bring them back.

If the settings file changed on disk while you were editing, a notice offers **Reload and keep my changes** or **Discard my changes**. Apply changes waits until you choose, so nothing is overwritten.

## Undo changes

Undo is available here and in **Update with wizard**. It comes in three sizes:

| Size              | Where                                                                                                 | What it does                             |
| ----------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| One block         | **Undo** on **Whole workspace** or on a repository row in **Repo knowledge**; **Undo** on a rule line | Puts that block back to the saved values |
| One step or group | **Undo changes** at the top of the step (wizard) or the group (settings page, inside its tab)         | Puts that whole step back                |
| Everything        | **Discard**                                                                                           | Drops every change                       |

How it works:

- A button shows only when that part is different from what is saved.
- Pressing it undoes immediately, with no question. A message such as "Knowledge: 2 changes undone" has a **Redo** button. **Redo** stops working once you edit again ("Redo is no longer available: the settings changed since.").
- Undoing a repository in **Repo knowledge** returns it exactly as saved: ticked just now becomes unticked, unticked just now becomes ticked with its old docs.
- Undoing a block or step also restores both **Repository URL** and **Local folder** choices, and forgets what the radio switch was remembering.
- Undoing keeps you on your tab. Undoing a step only restores that step's fields. If another step depends on it, you may see an error there; Aurox does not fix it for you.
- A step with a change has the **Changed** tag in its group on the settings page (its tab also has the blue dot), and a blue dot on its number in the wizard step list.

## Update with wizard

Press **Update with wizard** at the top of the page to go through the steps again.

- The steps look the same as the first setup, but they show your current values: your AI is already chosen, saved rules are in the right half, and so on.
- **Every step is open** with a check mark. A step skipped the first time still shows **Skipped**. Click any step to jump to it.
- If you skipped only Team knowledge, **Knowledge** keeps its check and shows a small ring with **1/2**: green half set up, yellow half skipped.
- Review & Apply works as before. Answers you did not change write nothing.
- Press **Close** to leave. If you changed something, Aurox asks "Discard these changes?" (**Discard answers** or keep going). If you came from the settings page, your unsaved edits there come back.
- There is no **Cancel setup** here, because the workspace is already set up.

## Ticking a repository opens a blank form

On **Repo knowledge**, ticking a repository always opens an empty form, even if you unticked it a moment ago. To bring the old docs back, use **Undo** on that row.

## Tips and limits

- Apply changes cannot run on some remote hosts (older Aurox, or SSH hosts): the page tells you at the top.
- If `.workspace/instructions.md` was damaged, the page shows **Unsaved settings on hold** and lets you repair the file or **Discard unsaved changes**.
- If a setting changed both on this page and in the file, choose **Keep mine** or **Use the file's**.

## Common problems

- **"Something on disk changed since this page read it."** Check the settings and the list in the bar, then **Apply changes** again.
- **Apply changes stopped on a row.** **Retry** it, or **Back to editing**; changes not applied yet are kept.
