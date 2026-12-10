# Add a workspace and set it up

## What it is for

A **workspace** is a folder on your computer that holds your project: either one Git repository, or a folder with several repositories side by side. Adding a workspace to Aurox opens **Project Setup**, a short wizard that tells Aurox (and your AI agents) what is in the folder, which rules to follow and where the docs are.

Nothing is written to your folder while you answer the questions. Aurox writes everything at the end, when you press **Apply**.

## When to use it

- You open a project in Aurox for the first time.
- You want a folder of repositories to work as one workspace.

## Add the workspace

1. Click **+** (**Add workspace**) after the last workspace tab.
2. Choose the folder in the picker and confirm.
3. A new tab appears with the label **Setting up**, and the **Project Setup** wizard opens in the middle.

If you cancel the picker, nothing changes. If the folder is already a workspace, Aurox switches to it and tells you "<name> is already a workspace".

## One repo or many repos

Aurox looks at the folder and decides for you:

- **Single repo:** the folder itself is a Git repository and has no repositories inside it. The wizard has **8 steps**.
- **Multi-repo:** a plain folder, or a folder with repositories inside. The wizard has **10 steps**.

| #   | Multi-repo (10 steps)  | Single repo (8 steps)  |
| --- | ---------------------- | ---------------------- |
| 1   | **Choose AI**          | **Choose AI**          |
| 2   | **Start**              | **Repository**         |
| 3   | **Repositories**       | **Local files**        |
| 4   | **Workspace Git**      | **Knowledge**          |
| 5   | **Knowledge**          | **Rules**              |
| 6   | **Skills & subagents** | **Work Source**        |
| 7   | **Rules**              | **Agent Instructions** |
| 8   | **Work Source**        | **Review & Apply**     |
| 9   | **Agent Instructions** |                        |
| 10  | **Review & Apply**     |                        |

On the left you see the folder name, its path and the list of steps. Click a step you already passed to go back to it. Steps you have not reached yet show a lock. The small button next to the folder name hides the list so the form has more room; hover over a number to see the step name.

At the bottom of every step you have **Back** and **Continue**. **Continue** is never greyed out: if something is missing, a message at the top of the screen tells you what to do.

## The steps

### Choose AI

Pick the AI that will chat with you during setup. This only affects setup; your other Aurox agent settings stay as they are.

1. Look at **Detected on this computer**. Each card shows the agent name, version and whether you are signed in.
2. Click a card to choose it. The chosen card has a check mark. Aurox pre-selects your default agent when it can be used.
3. If a card says **Not signed in · Chat**, click **Sign in…** and finish signing in first.
4. No agent yet? Open **Not installed — install one**, pick an agent and click **Install**. Use **Refresh** (or **Check again**) afterwards.

What you see: **Continue** goes to the next step. If no agent is usable, a message at the top says "Install and sign in to at least one coding agent, then Check again."

Tip: a card marked **Terminal only — pasted by hand · untested** works, but you paste messages into its terminal yourself.

### Start (multi-repo only)

1. Choose the **Language**: **Prompt language** is the language you type in; **File language** is the language the agent writes into your files (default **English (recommended)**, or **Same as prompt**).
2. Read the scan result, for example "Found 5 Git repositories under the root."
3. Press **Continue** to use what was found, or press **Describe with <agent>** to tell the AI more (see [Setup chat](08-setup-chat.md)).
4. Press **Rescan** if you changed the folder.

If Aurox could not read the folder properly, a box appears under the scan line with a **Reason:** and, for real system errors, the raw error text you can select and copy. **Continue** stays available. See [When the scan cannot finish](#when-the-scan-cannot-finish).

If Aurox cannot tell the workspace type, pick it yourself under **Workspace type**: **Multi-repo: a folder of repositories** or **Single repo: this folder is the repository**.

In an empty folder you must describe the repositories to the chat, or ask the chat on the next step to add clone URLs.

#### When the scan cannot finish

An empty folder you just created is not a problem: the scan line simply says "Found 0 Git repositories under the root." with no warning. A warning box appears only when Aurox could not do its job:

- **Scan failed.** The line says "Scan failed." and a red box says "Aurox could not scan this folder for repositories." The **Reason:** tells you why, for example macOS blocked access (allow Aurox in **System Settings → Privacy & Security → Files and Folders**, then **Rescan**), the folder was moved or renamed, or the disk did not respond. The raw error is shown below it.
- **Partial scan.** A yellow box says "The scan could not look into every folder. Some repositories may be missing." The **Reason:** names the folders it could not read (up to five, then "and N more"), says if the scan took longer than its time limit, or says some folders are deeper than the depth limit. The repositories it did find are kept. Press **Rescan** (a rescan looks deeper than the first scan) or add the missing ones on **Repositories**.
- **More than 20 repositories.** The scan stops at 20 and the line says "Stopped after 20 Git repositories." The box says "This folder has more than 20 repositories." and shows only the first few, with "+N more". Press **Choose another folder…** to pick a different folder (Aurox removes this workspace, nothing was written yet, and opens the add dialog on the folder you pick; if you close the picker nothing changes), or **Keep this folder** to continue with the first 20 and add or remove repositories on the next step. The box is then hidden, also after a restart.

**Continue** is never locked by these boxes. If a failed scan found no repository at all, Continue still tells you that at least one repository is needed.

### Repositories (multi-repo) and Repository (single repo)

See [Repositories](02-repositories.md). For a single repo this step shows the repository, branch and remote, plus the **Language** section.

### Workspace Git (multi-repo only)

- If the root folder is **not** a Git repository, Apply runs `git init` there (local only, no remote) and creates a `.gitignore` with an Aurox block. You will see a preview and a reminder that nothing backs the workspace up yet. There is no switch to turn this off.
- If the root is already a Git repository, Aurox checks which child repositories are ignored and adds the rest to its own block. It never touches your own lines.

### Local files (single repo only)

Aurox keeps `.workspace/` and `.personal-docs/` out of your team's Git by listing them in a local exclude file that exists only on your computer. The repository's own `.gitignore` is not touched.

### Knowledge, Skills & subagents, Rules, Work Source, Agent Instructions

Each has its own page: [Knowledge](04-docs.md), [Skills & subagents](11-skills-and-subagents.md) (multi-repo only), [Rules](03-rules.md), [Work Source](05-work-source.md), [Agent Instructions](06-agent-instructions.md).

### Review & Apply

**Review** lists one line per step with a **Change** button that jumps back to that step. Under **What Apply does** you see every action: **Clone**, **Run**, **Create**, **Modify**, **Unchanged**. Some rows have a **Preview**.

Press **Apply**. Each row shows **Waiting**, **Running**, **Done** or **Failed**. Cloning shows its progress.

- In a multi-repo workspace, skills and subagents get one row per group (for example "Link 7 skills from …"); see [Skills & subagents](11-skills-and-subagents.md).
- **Run in background:** keep working elsewhere. The tab shows **Applying…** and you get a message when it finishes.
- If a row fails you can **Retry**, **Open terminal at root** (to sign in to Git, for example) or **Skip** it. Rows that finished are not run again.
- When everything is done, press **Done**. The tab loses its label and the workspace is ready.

Aurox never commits or pushes anything.

## Leave and come back

- **Finish later** (or Esc) pauses setup. Nothing is written, your answers are kept, the tab shows **Setup** and Overview shows a **Finish setup** banner.
- Going to another tab or workspace does the same.
- **Cancel setup** asks "Cancel setup?". **Discard answers** throws your answers away; **Keep setting up** goes back. Nothing was written to the folder, so there is nothing to undo.

## What Apply writes

| In                  | What                                                                          |
| ------------------- | ----------------------------------------------------------------------------- |
| `.workspace/`       | `instructions.md` (the settings and the instructions for agents) and `rules/` |
| `.personal-docs/`   | the place for your stories, plans and notes (with `stories/`)                 |
| `AGENTS.md`         | a short Aurox block at the top ([details](06-agent-instructions.md))          |
| `.gitignore`        | multi-repo only: an Aurox block                                               |
| `.claude/`          | multi-repo only: copies and `<prefix>-<name>` links of skills and subagents   |
| `.git/info/exclude` | single repo only: hides `.workspace/` and `.personal-docs/` locally           |
| Cloned folders      | repositories and team knowledge you asked to clone                            |

Applying a second time does not duplicate anything. Aurox never edits files inside your child repositories. The only exception is the Aurox block in `AGENTS.md` of a single repo, because that repository is the workspace.

## Common problems

- **"Add at least one repository…"** The folder is empty and nothing is planned. Describe the workspace to the setup chat, or ask the chat on **Repositories** to add repositories to clone.
- **"<agent> is signed out."** Sign in, or choose another AI.
- **A row failed during Apply.** Read the message on the row, fix it (for example sign in to Git with **Open terminal at root**), then **Retry**.
- **Banner "Needs attention".** A background Apply had a failed row. Click it to land on the failed row.
- **"Setup is applying; wait for it to finish…"** You tried to cancel while Apply was running.
- **"Applying setup on SSH hosts is not supported yet."** Apply cannot run for a workspace on an SSH host yet. On remote hosts that are too old, update Aurox there.

After setup, the **Project Setup** menu opens the settings page instead: see [Settings and updates](07-settings-and-update.md).
