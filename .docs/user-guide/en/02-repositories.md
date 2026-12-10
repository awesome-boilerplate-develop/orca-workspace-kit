# Repositories

## What it is for

This step tells Aurox which repositories belong to the workspace and what each one is for. Agents use the **roles** to know where to change code, where to run checks and where to only read.

It is the **Repositories** step in a multi-repo workspace, and the **Repository** step in a single-repo workspace.

## When to use it

- You set up a multi-repo workspace and want to check what Aurox found.
- You need to add repositories that are not on disk yet (clone by URL).
- You want to give a repository a different role, or leave one out.
- You want each repository described in one line, so agents know what it is. Press **✦ Suggest descriptions with AI** and the agent writes them.

## Multi-repo: how the step looks

The step has two halves, like **Rules**. On a narrow window the right half moves above the left one.

- **Left, Talk to <agent>:** the chat. If you talked to the agent on **Start**, this is the same conversation, so it already knows the plan. If you skipped the chat there, it starts when you type your first message or press **✦ Suggest descriptions with AI**. Under the message box you find that one button and a line that says: "Ask <agent> to describe the repositories, change roles, leave one out, or add one to clone."
- **Right, Will be written on Apply:** the `## Repositories` part of `.workspace/instructions.md`, exactly as Apply will write it. One entry per repository.

Aurox has already scanned the folder, so every repository it found is on the right with a first guess of its role. The roles you can use are **implementation**, **runtime-verification**, **automation** and **reference**. A repository can have several.

## The agent describes the repositories for you

Aurox does not send anything by itself when you open **Repositories**. Under the chat's message box is one button, **✦ Suggest descriptions with AI** (its label follows your Prompt language; in Vietnamese it reads "Gợi ý mô tả bằng AI"). While a repository still has no description, the button has a coloured outline and the empty descriptions show **(add what it is)**.

Press the button:

- The chat shows the button's label as your message. A separate set of instructions for describing is attached to it, folded under "setup instructions ›". You can open it to read it.
- The agent reads your team knowledge first, then looks at each repository that is included (its README, its `package.json` and similar files, its main folders). A repository with no description gets one sentence. When every repository already has one, the agent only rewrites its own descriptions where it can say it better. It never changes a description marked **yours**, and it does not change roles, **Stack** or the list of repositories unless you ask.
- It answers in two or three short sentences in your Prompt language. It does not repeat the descriptions, which are already on the right. It may point out a repository that is private or has had no commit in over a year.

While the agent works on that turn:

- What Aurox already knows (**Path**, **Role**, **Stack**, **Remote**) shows at once. Where a description will go, a soft moving bar shows.
- A strip at the top of the right half says "<agent> is describing N repositories…" with a **Stop** button. **Stop** stops the agent's turn, like the stop button in the chat.
- The button is greyed out until the turn ends.
- You do not have to wait. **Continue** works at any time. A message you type meanwhile is sent after the agent finishes this turn.

When the agent is done, the descriptions appear and the entries it wrote get a light background. You can press the button again whenever you like, for example after you added a repository.

If the agent runs in a terminal, there is no chat here. The button still works and sends the request to the terminal, like the **Rules** buttons do.

## Multi-repo: step by step

1. Open **Repositories**. Read the entries on the right. Each one looks like this:

   ```text
   If a folder is missing, clone its Remote into that path from the workspace root.

   - **api**: Main REST API that serves the booking apps
     - Path: [api/](../api) · Role: implementation · Stack: NestJS, Express · Remote: https://github.com/your-org/api.git
     - Read its `AGENTS.md` first.
   ```

   The sentence at the top is written once, under the **Repositories** heading, when at least one repository has a remote. It tells agents what to do when a folder is missing. Then each repository has an entry. Its first line is the name in bold and, after a colon, a one-sentence description of what it does. Under it are short lines for agents:
   - **Path** links to the folder and lists the **Role**, the **Stack**, the repository knowledge and the **Remote** (the URL to clone from), if there are any.
   - **Read its `AGENTS.md` first.** only shows for a repository that has an `AGENTS.md`.
   - **Stack** is the two or three main frameworks (for example "Angular, Module Federation"). Aurox reads it from the repository's `package.json` and similar config files. It is left out when Aurox finds nothing, and for repositories that only hold documents. You can ask the chat to change it.

2. Change anything except the description **in the chat**. Type it in your own words, for example:
   - "Make `docs` a reference repository."
   - "Leave `mobile` out."
   - "Add https://github.com/your-org/web.git, branch develop."
   - "Describe the repositories."

   While the agent works, the chat says it is updating. When it is done, the entries it changed get a light background until your next message. A repository you asked the chat to add shows a **Will clone** badge next to its name (see [Add a repository that is not on disk yet](#add-a-repository-that-is-not-on-disk-yet)).

3. Fix a description yourself, right in the entry. See [Edit a description](#edit-a-description).
4. Switch the right half between **Rich Editor** (the pencil button, the default) and **Source** (the `<>` button). **Source** shows the raw markdown with line numbers and is read-only.
5. Press **Undo** at the bottom right to take back the last change, whether you or the agent made it. Press it again to go further back. It is greyed out when there is nothing to undo.
6. Press **Rescan** after you add or remove folders outside Aurox. If the scan cannot finish, the same notice as on **Start** appears above the lines (failed, partial, or more than 20 repositories).
7. Press **Continue**. If something is wrong, the problem is shown under the lines.

## Edit a description

The description after the bold name is the only part you edit by hand. It is plain text inside the line, so it wraps with it.

1. In **Rich Editor**, click the description (it has a dotted underline) or focus it and press **Enter**. A repository without one shows **(add what it is)**.
2. Type one line, up to 100 characters.
3. Press **Enter** to save or **Esc** to cancel.

A description you typed gets a small **yours** label. The agent never changes it, unless you tell it to in the chat. The agent may rewrite the descriptions it wrote itself.

### What a good description says

When the agent writes a description, it aims for one sentence of about 12 words, in the File language, saying what the repository does for the product and who uses it. For example: "Admin console where clinic staff manage bookings, pets and schedules". No marketing words and no list of libraries (that is what **Stack** is for). The agent reads your team knowledge first, so it uses your product's own names. If a description is not what you want, edit it or tell the chat.

## Repositories with no description

You can leave descriptions empty and still press **Continue**. Aurox does not copy the README, because READMEs are usually generic. If you pressed **Stop**, or the agent left some out, press **✦ Suggest descriptions with AI** again; the agent fills only the empty ones.

## What the agent knows that you do not see

Aurox tells the agent, for each repository, when its last commit was, whether it is public or private (asked from GitHub, GitLab or Azure DevOps with the account Aurox is already signed in to), and whether it has an `AGENTS.md`. None of this is shown on screen. The agent may mention in its reply a repository with no commit in over a year or a private one, so you can decide whether to keep it. Public or private is never written in any file. If Aurox cannot ask (not signed in, unknown host, no network), nothing is said and you can carry on.

## Add a repository that is not on disk yet

Ask the chat: "Add https://github.com/your-org/web.git" (add a branch after the URL if you want one, or paste a branch page link). The agent adds an entry for it. Nothing is cloned now: **Apply** clones it into a folder named after the URL (without `.git`). An entry for a repository still to clone has a **Will clone** badge next to its name and **Remote** on its **Path** line, like the others. The badge only shows in **Rich Editor**; it is not written to the file. Its **Stack** stays empty until the clone is done.

Good to know:

- A password or token inside a URL is removed from what Aurox saves. Use your normal Git sign-in.
- A clone that fails can be retried on **Apply** without cloning the finished ones again.
- There is no box to paste URLs on this step any more; use the chat.

## Single repo

The **Repository** step shows the repository, its branch (or "no branch") and its remote. If there is no remote it says "No remote: this history exists only on this disk." Give the repository a role (default **implementation**).

If other repositories sit next to this one, Aurox suggests adding the parent folder as a multi-repo workspace with **+**.

## Tips and limits

- The **Repositories** tab of the settings page shows the same two halves. The chat itself lives in the wizard, so the left half has **Open Repositories chat**, which takes you to this step. Editing a description on the settings page counts as a change to apply.

- Repositories are found at any depth, even when the root is a Git repository that ignores them.
- Repositories you add are registered in Aurox as normal projects, so you can use Source Control and pull requests per repository.
- Aurox never writes files into a child repository. Only the repositories you choose to clone are created.

- A scan lists at most 20 repositories; a folder with more is treated as "a folder of many projects" and Aurox asks what to do.

## Common problems

- **No repositories found.** Press **Rescan**, or ask the chat to add repositories to clone.
- **"The scan could not look into every folder."** Read the **Reason:** in the box: unreadable folders, a time limit, or folders deeper than the limit. Fix the cause and **Rescan**, or add the missing ones by hand.
- **"Aurox could not scan this folder for repositories."** Follow the **Reason:** (for example allow Aurox in macOS **Files and Folders**), then **Rescan**.
- **"This folder has more than 20 repositories."** A workspace usually holds a few related repositories. On the wizard, choose **Choose another folder…** or **Keep this folder**. On the settings page there is no **Choose another folder…**, because the workspace is already set up.
- **A repository is on disk now but not a repository.** Rescan or remove it from the list.
- **A repository to clone says its folder is occupied.** Ask the chat to use another folder name.
- **The agent is not answering.** Read the status in the chat (for example signed out or stopped). Sign in, then send your message again.
- **I changed my mind about a change.** Press **Undo**.
