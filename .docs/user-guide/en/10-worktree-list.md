# Worktree list

## What it is for

Under the **Workflow** menu in the left sidebar, the **Projects** section lists the worktrees of the workspace you have open: the main checkout of each repo and every extra worktree you or an agent created. Use it to see what is running in this workspace and to jump between branches without leaving the tab.

- It shows **only this workspace**. A one-repo workspace shows that repo. A multi-repo workspace shows the root and each child repo that belongs to it.
- Switch to another workspace tab and the list switches with it.
- Everything else works as in Orca: the cards, the options, the right-click menu, drag and drop, and creating a worktree.

With no workspace tab open, there is no **Workflow** menu and no list.

## What you see

1. Open a workspace tab. Under **Overview**, **Project Docs** and **Project Setup** you see the **Projects** header, then the cards.
2. Each repo has a group heading with its name. Below it is one card per worktree:
   - the branch name, with a **primary** badge on the main checkout
   - the agents running in that worktree, with their state
   - a **1 child** chip (or **N child**) when an agent or worker made worktrees from this one; press it to fold or unfold them
3. Worktrees stored outside the workspace folder are listed too, because the list goes by repo, not by folder. Worktrees that Aurox creates usually live in another folder, so this is normal.
4. The **Workflow** menu keeps its size. The list scrolls on its own below it.

## Open and manage worktrees

1. Click a card to open that worktree.
2. Right-click a card for its menu (for example open in Finder, copy the path, delete).
3. Drag cards or project groups to change the order.
4. Press **New workspace** (**+**) in the **Projects** header to create a new worktree. In this header, "workspace" is Orca's word for a worktree card; it does not add a workspace tab.
5. With several groups, the arrow next to **Projects** folds or unfolds all of them (**Collapse all projects** / **Expand all projects**).

## Options

The options button in the **Projects** header (**Workspace options**) has:

- **Group by**: **None**, **Status**, **PR** or **Project**.
- **Sort by**, **Project order**, **Card style**, **Card layout**, **Show properties**.
- **Filters**: **Hide sleeping**, **Hide default branch**, **Hide automation-created**, **Hide CLI-created**, **Hide detached HEAD**.

There is no project filter here, because the workspace already decides which repos you see. If you picked a project filter before, Aurox keeps it but ignores it while a workspace tab is open.

These options apply to the whole app, not to one workspace. Change **Group by** in one tab and every tab uses it.

## Find the worktree you are in

- **Reveal current** (the target icon at the bottom of the sidebar) scrolls the list to the worktree you are working in and highlights it.
- `Cmd+1` to `Cmd+9` open the first nine worktrees in the order the list shows them, counting only this workspace.

## Tips and limits

- The list only holds repos of this workspace. To add a repo to a workspace, use **Project Setup → Repositories**, or add a new workspace with **+** on the tab row.
- The **Add project** button (folder with +) in the **Projects** header is Orca's. It adds a repo to the app but does not create a workspace tab. If that repo is outside every workspace folder, you will not see it in any list.
- **Workspace board** (bottom of the sidebar), `Cmd+J` and search still cover every repo on this machine, as in Orca.
- **Hidden projects** under the list shows every hidden project, not only this workspace's.
- Remote (SSH) workspaces and paired Orca servers have not been tried yet.

## Common problems

**A child repo of my multi-repo workspace is missing.** Check that it is listed in **Project Setup → Repositories**. If the workspace folder was opened through a symbolic link (for example a shortcut folder that points elsewhere), child repos may not be matched. Open the workspace from its real folder.

**A worktree appears that is not inside my workspace folder.** That is expected: it belongs to one of this workspace's repos, even though its files live elsewhere.

**The list is empty or shows fewer cards than I expect.** Open **Workspace options** and turn off the **Filters** (**Hide sleeping**, **Hide default branch** and the others). They apply to every workspace.

**A repo is listed in another workspace, not this one.** A repo belongs to the deepest workspace folder that contains it. If you set up both a folder and one of its subfolders as workspaces, the repo is listed only in the subfolder's workspace.
