# Repositories

## What it is for

This step tells Aurox which repositories belong to the workspace and what each one is for. Agents use the **roles** to know where to change code, where to run checks and where to only read.

It is the **Repositories** step in a multi-repo workspace, and the **Repository** step in a single-repo workspace.

## When to use it

- You set up a multi-repo workspace and want to check what Aurox found.
- You need to add repositories that are not on disk yet (clone by URL).
- You want to give a repository a different role.

## Multi-repo: step by step

1. Open **Repositories**. Aurox has already scanned the folder, so every repository it found is listed, with its path and a short hint such as "package.json suggests …" or "Found on disk; no signature file suggests a role."
2. Read the status tag on each row:
   - **Rule match**: the role matches what Aurox expects from the files it found.
   - **Review**: check the role yourself.
   - **Will clone**: not on disk yet; Apply clones it.
   - **From chat**: it came from the setup chat.
   - **Left out**: you switched it off.
3. Set the roles. Click the role chips on a row. The default roles are **implementation**, **runtime-verification**, **automation** and **reference**. A repository can have several roles. If Aurox suggests a role, a link **Add <role>** appears.
4. Read the info line under each repository name: branch, **last commit** (for example "8 days ago"), **Public** or **Private**, and the remote. A repository that is **Will clone** shows "not cloned yet". If the last commit is more than a year old, the text turns to a warning colour; hover it to see "No commits in over a year. Keep it in this workspace?".
5. Fill in **What it is** for each repository: one line, up to 100 characters, saying what the repository is for. A small label on the right shows **From chat** (the setup chat suggested it) or **Edited** (you changed it). You can leave it empty and still press **Continue**.
6. To leave a scanned repository out, switch **Include** off. Rows you added yourself have a trash button instead.
7. Press **Rescan** after you add or remove folders outside Aurox. If the scan cannot finish, the same notice as on **Start** appears under the button (failed, partial, or more than 20 repositories).

What you see: when you press **Continue**, Aurox checks every row. A problem is shown under the row it belongs to, and a message at the top says "Fix the repositories marked below."

## What it is, and the preview

- If you skipped the setup chat, **What it is** starts empty. A line at the top says "N repositories have no description. <agent> can read them and suggest one line each." Press **Suggest with <agent>**: the agent fills only the empty boxes and never overwrites what you typed. When no box is empty, the line disappears. Aurox does not copy the README, because READMEs are usually generic.
- **Public / Private** is asked from the repository's host with the account Aurox is already signed in to. A repository with no remote shows **Local only**. If you are not signed in, the host is unknown or the network fails, nothing is shown and you can still continue. This label is only for the screen; it is not saved in any file. It is checked when you open the step and after **Rescan**, not on every keystroke.
- The **Preview** panel next to the list shows the `## Repositories` lines Aurox will write to `instructions.md`. It updates as you edit **What it is** or the roles. On a narrow window it sits under the list.

## Clone by URL

Use **Add by clone URL** to add repositories that are not on disk.

1. Paste one URL per line in the box. After the URL you can add a branch, separated by a space:

   ```text
   https://github.com/your-org/api.git
   https://github.com/your-org/web.git  develop
   ```

2. You can also paste a branch page link, such as `https://github.com/your-org/api/tree/main`. Aurox takes the repository and the branch from it.
3. Press **Add**. Each good line becomes a row tagged **Will clone**. Lines with a problem stay in the box with the reason (for example "web is already listed").
4. To change a row, press **Edit**. You can change **Clone URL**, **Folder in the workspace** and **Branch (optional)**, then **Save** or **Cancel**.

Good to know:

- Each repository is cloned into a folder named after the URL (without `.git`).
- If you press **Continue** with text still in the box, the valid lines are added for you.
- A password or token inside a URL is removed from what Aurox saves. Use your normal Git sign-in instead.
- Clone happens on **Apply**, not now. A clone that fails can be retried without cloning the finished ones again.
- Pasted text is kept if you leave setup and come back.

## Single repo

The **Repository** step shows the repository, its branch (or "no branch") and its remote. If there is no remote it says "No remote: this history exists only on this disk." Give the repository a role (default **implementation**).

If other repositories sit next to this one, Aurox suggests adding the parent folder as a multi-repo workspace with **+**.

## Tips and limits

- The same **What it is** and info line also appear on the **Repositories** tab of the settings page.

- Repositories are found at any depth, even when the root is a Git repository that ignores them.
- Repositories you add are registered in Aurox as normal projects, so you can use Source Control and pull requests per repository.
- Aurox never writes files into a child repository. Only the repositories you choose to clone are created.

- A scan lists at most 20 repositories; a folder with more is treated as "a folder of many projects" and Aurox asks what to do.

## Common problems

- **No repositories found.** Press **Rescan**, or add clone URLs.
- **"The scan could not look into every folder."** Read the **Reason:** in the box: unreadable folders, a time limit, or folders deeper than the limit. Fix the cause and **Rescan**, or add the missing ones by hand.
- **"Aurox could not scan this folder for repositories."** Follow the **Reason:** (for example allow Aurox in macOS **Files and Folders**), then **Rescan**.
- **"This folder has more than 20 repositories."** A workspace usually holds a few related repositories. On the wizard, choose **Choose another folder…** or **Keep this folder**. On the settings page there is no **Choose another folder…**, because the workspace is already set up.
- **A repository is on disk now but not a repository.** Rescan or remove it from the list.
- **A clone row says the folder is occupied.** Change **Folder in the workspace** with **Edit**.
