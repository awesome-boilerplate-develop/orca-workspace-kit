# Docs

## What it is for

The **Docs** step tells agents where documents live:

- **Personal docs**: always on. Stories, analysis, plans, NOW.md and evidence, kept on your machine in `.personal-docs/` and out of your team's Git.
- **Team docs**: optional. Docs your team shares. Agents only **read** them. Aurox never changes them or switches their branch.

## When to use it

Set Team docs when your team keeps specs, decisions or guides in a repository or a folder that agents should read.

At the top of the step a line reads "Where agents read your team’s documentation. Rules come next, and Claude can read these docs to suggest rules from them." (with the name of your agent). **Docs** comes before **Rules**. On the next step the agent can read your team docs and suggest rules from them (see [Rules](03-rules.md)). Personal docs are never shown to it.

## What you see

Under **Team docs** (tag **Optional**) there is one block and a summary line: "No team docs: agents read only personal docs." or "Team docs: whole workspace + 2 repositories. Read-only; Aurox never changes or checks them out."

There is **no switch and no required field**. Fill any field and you have team docs. Leave everything blank and you have none (the step shows **1/2** in the step list: Personal docs set up, Team docs not).

A multi-repo workspace has two parts:

- **Whole workspace (optional)**: docs shared by all repositories.
- **Docs per repository (optional)**: a list of your repositories with check boxes. Agents read these docs only when working in that repository, on top of the whole-workspace docs. The repository that holds the whole-workspace docs is not listed again.

A single-repo workspace has only the whole-workspace form.

## One form, two ways to point at docs

Every place uses the same form with a choice: **Repository URL** or **Local folder**.

### Repository URL

1. Choose **Repository URL**.
2. Type or paste the **Repository URL**.
3. Optionally fill **Branch (optional)** and **Folder inside the repository (optional)**.

What Aurox tells you:

- **Already in this workspace: <repo>. Nothing to clone.** The URL matches a repository you already have. Aurox uses it.
- **Cloned on Apply into the folder below…** The repository is new. Use **Clone into** to choose the folder name (default: the repository name). In multi-repo, Aurox adds it to your repositories and to its `.gitignore` block. In a single repo, the folder goes in the local exclude file so your Git never sees it.
- **<repo> is on <branch>. Aurox does not switch branches; agents read what is checked out.** You typed a branch different from the one checked out. Aurox does not run a checkout.
- **Aurox does not check out this branch; agents read what is checked out.** Shown when the current branch is not known.

In a single repo, pasting the URL of the repository itself means the docs live inside it ("Already in this workspace: this repository.").

### Paste a branch-page link

Copy the link from your browser while you look at a branch or a folder (for example `https://github.com/your-org/team-docs/tree/team/booking/teams/booking`) and paste it into **Repository URL**.

- **Repository URL** becomes the repository address, **Branch (optional)** becomes `team/booking` and **Folder inside the repository (optional)** becomes `teams/booking`.
- Branch names that contain a slash are told apart using the repository's real branch names, from your local copy or from the server.
- If you **type** a link by hand, Aurox leaves it as you typed until you leave the field, then splits it.

### Local folder

1. Choose **Local folder**.
2. Type a path in **Docs folder**, or press **Choose folder…** and pick one.
3. A folder inside the workspace is saved relative to it.
4. A folder outside the workspace is saved as an absolute path and shows: "This folder is outside the workspace. Agents may need permission to read it."

On a remote host, **Choose folder…** opens a folder picker for that host.

## Switching between Repository URL and Local folder

Switching keeps what you typed in the other choice. Switch back and your text is there. Only the choice that is selected is saved.

## Docs per repository

1. Tick a repository. Its form opens right below.
2. Fill it in the same way as above.
3. Untick it to remove its docs. (Tick it again after unticking in the same visit and you get a blank form.)

Each ticked repository shows as "· team docs:" on its line in `instructions.md`.

## Tips and limits

- Team docs are read-only at this stage.
- If you open a workspace saved before this form existed, it appears as "whole workspace" docs and nothing is rewritten unless you change it.
- Apply lists a cloned docs folder in the ignore rules first, then clones it.
- A docs repository is cloned only on Apply, so during setup the Rules agent can link to it but cannot read it. A local folder can be read right away.
- Removing a source here after you made rules marks the doc links that pointed into it on **Rules**; Apply waits until you fix them.

## Common problems

- **Warning about a different branch.** It is only a warning. Check out the branch yourself if you need it.
- **Outside-the-workspace warning.** Make sure your agent is allowed to read that folder.
- **A field shows an error.** The message is under the field: fix it and press **Continue** again.
