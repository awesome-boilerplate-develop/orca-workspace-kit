# Board

## What it is for

**Board** is a tab inside your workspace that lists the work items (stories, bugs, tasks) of the board you connected in [Work Source](05-work-source.md). Use it to see what your team is working on without leaving Aurox.

- It is **read only**. You cannot create or change work items here.
- Each workspace has its own Board. Switch workspace and you see that workspace's board.
- The same list works for Azure DevOps, Jira, GitHub, GitLab and Linear.

> The Board tab comes with the next build. Until then, **Open Tasks** opens the general Tasks page.

## Open it

1. In the **Workflow** menu, choose **Board**. It sits between **Overview** and **Personal docs**.
2. A tab named **Board** opens in the workspace. Choosing **Board** again brings you back to the same tab.

You can also open it with **Open Tasks** in **Project Setup → Work Source**, or from the **Board** line on the **Overview**.

If the workspace has no board (you chose **Skip · connect later**), the **Board** menu item is not shown. Connect a board in **Project Setup → Work Source** and it appears.

## What you see

The first line says where the list comes from, for example "GitHub · @account · Owk multi-repo · read only". **Change board** on the same line opens **Work Source** in Project Setup.

Below it are the filters, then the list. A workspace reads one board, so there are no scope chips. If a filter finds nothing, you see "Try All states, or clear the search."

### Filters

- **Open / Done / All**: **Open** is selected by default.
- **Mine** (the person icon): only items assigned to the account you connected with. Its tooltip says "Assigned to me".
- **Search**: finds words in the title, the number and the repository. Press `/` to jump to it.

### Group

- **Status** (default): one group per board column, such as In Progress, Todo, Done. **Done** is folded.
- **Feature**: one group per parent item. GitHub sub-issues, Azure Feature → User Story, Jira Epic, Linear parent issue and GitLab epic or parent are supported. Children sit indented under their parent. Items with no parent go to **No feature**.
- A third choice that depends on the provider: **Repository** (GitHub, GitLab), **Area path** or **Team** (Azure DevOps), **Project** (Jira), **Team** (Linear).

### Each row

ID, Title, **Status**, Repository, Assignee and Updated, plus an **Open** button that opens the item on the provider's website. The title can carry a label such as story, bug or task and the parent feature. A feature row shows its progress, for example "2/4 done". **Status** shows the board column with a coloured dot. For a source with no board columns (GitLab issues) it shows **Open** or **Closed**.

In a medium-width pane Updated is hidden first, so you still see Assignee. In a narrow window only ID, Title, **Status** and **Open** stay.

## Steps

1. Open **Board** from the **Workflow** menu. You see skeleton rows while it loads, then the items.
2. Choose **Done** to see finished work, or **All** for everything.
3. Choose **Group → Feature** to see how far each feature is. Each feature shows "n/m done".
4. Type in **Search**, or press `/` first. The list narrows as you type.
5. Press ↑ and ↓ to move between rows and Enter to open the selected item on the provider.
6. Press **Refresh** to read the board again.

## Tips and limits

- The first 50 items of the board load. Press **Load more** for the rest.
- There is no **Start** or **Analyze & Plan** button yet. Turning a story into a plan comes in a later phase.
- Dragging cards, a Kanban view, "My work" and an offline cache come later.
- The general Tasks page of Orca is still in the command palette. It is not tied to a workspace.

## Common problems

- **The tab says "Choose a GitHub Project in Project Setup".** The workspace was saved earlier with a repository only. A GitHub workspace now reads one GitHub Project. Press **Choose a project**, pick one and apply.
- **The tab says "This workspace was saved with N boards; showing the first."** An older workspace had several boards. The tab reads the first one. Press **Open Project Setup** and choose the board to keep in **Work Source**.
- **The list failed to load.** Aurox keeps the last list, says when it was updated and shows **Retry**. A banner says "<provider> could not read this board."
- **Sign-in expired.** Press **Reconnect**. It opens **Work Source** in Project Setup.
- **"Connect board".** The board was disconnected while the tab was open. Press **Connect board** to set it up again.
- **No Board in the menu.** The workspace has no board connected, or the setup was not applied yet.
