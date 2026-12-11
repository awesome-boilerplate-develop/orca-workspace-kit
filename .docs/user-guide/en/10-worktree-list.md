# Worktree list

## What it is for

Under the **Workflow** menu in the left sidebar, the **Worktrees** section lists the worktrees of the workspace you have open: the main checkout and every extra worktree you or an agent created. Use it to see what is running in this workspace and to jump between branches without leaving the tab.

- A workspace shows up as **one project**, the way Orca shows a folder you added. For a one-repo workspace that is the repo. For a multi-repo workspace it is the workspace root folder.
- Child repos of a multi-repo workspace do **not** get cards of their own. A worktree of a child repo appears only when an agent or worker made it from a card that is already listed, and then it sits under that card.
- Switch to another workspace tab and the list switches with it.
- The cards work as in Orca: click to open, agent state, right-click menu, drag and drop.

With no workspace tab open, there is no **Workflow** menu and no list.

## What you see

1. Open a workspace tab. Under **Overview**, **Personal docs** and **Project Setup** you see the header **Worktrees · N** (N is the number of cards), then the cards.
2. The main checkout comes first, with its home mark (⌂). The other worktrees follow. There are no group headings and no **Projects** header.
3. Each card shows:
   - an avatar, the branch name (or the folder name for the main checkout) and the time of the last activity
   - a line such as **2 agents** with a small arrow. Press it to open the list of agents in that worktree, with their state. Press an agent to open its tab.
   - a **1 child** chip (or **N child**) when an agent or worker made worktrees from this one; press it to fold or unfold them
4. Worktrees stored outside the workspace folder are listed too, because the list goes by repo, not by folder. Worktrees that Aurox creates usually live in another folder, so this is normal.
5. The **Workflow** menu keeps its size. The list scrolls on its own below it.

## Open and manage worktrees

1. Click a card to open that worktree.
2. Right-click a card for its menu (for example open in Finder, copy the path, delete).
3. Press **New worktree** (**+**) in the **Worktrees** header to create a worktree of the workspace's root repo. It does not add a workspace tab. In a multi-repo workspace, the new worktree is for the root repo, not for a child repo.
4. Press the arrow at the left of **Worktrees** to fold the list, and again to unfold it. The scroll position is kept.

## Find the worktree you are in

- **Reveal current** (the target icon at the bottom of the sidebar) scrolls the list to the worktree you are working in and highlights it. It also unfolds a folded list.
- `Cmd+1` to `Cmd+9` open the first nine worktrees in the order the list shows them, counting only this workspace.

## Tips and limits

- The list never groups and has no options button. **Group by**, **Sort by**, **Card style**, **Filters** and the project filter are not shown here. Your saved choices are not deleted; they stay for Orca's other views.
- The list always uses Orca's new card style. The **Card style** setting is hidden, because it would have no effect here.
- The sidebar has no **Add project** button, no card notices and no **Hidden projects** or **Moved projects** sections under this list. To add a repo to a workspace, use **Project Setup → Repositories**. To add a new workspace, use **+** on the tab row.
- **Workspace board** (bottom of the sidebar), `Cmd+J` and search still cover every repo on this machine, as in Orca.
- Remote (SSH) workspaces and paired Orca servers have not been tried yet.

## Common problems

**A child repo of my multi-repo workspace has no card.** That is by design. Only the root is listed. A child repo's worktree shows only as a child of a root card.

**A worktree appears that is not inside my workspace folder.** That is expected: it belongs to this workspace's root repo, even though its files live elsewhere.

**The list is empty, or has fewer cards than I expect.** The list shows only the root repo's worktrees. Check that the workspace's root is the repo you expect in **Project Setup → Repositories**. If the workspace folder was opened through a symbolic link, open it from its real folder.

**A repo is listed in another workspace, not this one.** A repo belongs to the deepest workspace folder that contains it. If you set up both a folder and one of its subfolders as workspaces, the repo is listed only in the subfolder's workspace.

**I cannot change the grouping or the sort order.** The list shows one project, so there is nothing to group. The options menu is not part of this list.
