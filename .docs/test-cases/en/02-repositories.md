# Test cases: Repositories

Fixtures: `/Volumes/Data/itsme/study/ai/owk-test-cases`. Org for URLs: `https://github.com/awesome-boilerplate-develop/`. These cases need a working setup agent (Claude or Codex) unless they say otherwise.

## Contents

TC-REPO-01 Two halves and the scan result · TC-REPO-02 Roles through the chat · TC-REPO-03 Leave a repository out · TC-REPO-04 Rescan · TC-REPO-05 Add a repository to clone · TC-REPO-06 Chat after skipping Start · TC-REPO-07 Chat continues from Start · TC-REPO-08 Ask for missing descriptions · TC-REPO-09 Edit a description in place · TC-REPO-10 Your description is kept (yours) · TC-REPO-11 Source and Rich Editor · TC-REPO-12 Single-repo Repository step · TC-REPO-13 Changed lines are highlighted · TC-REPO-14 What the agent knows, not shown · TC-REPO-15 Undo · TC-REPO-16 Narrow window · TC-REPO-17 Apply writes the lines · TC-REPO-18 Old instructions.md line is rewritten · TC-REPO-19 Settings tab · TC-REPO-20 Continue with no repository · TC-REPO-21 Empty descriptions do not block

---

### TC-REPO-01 Two halves and the scan result

**Setup:** `multi-repo/`, fresh, wizard at **Repositories**, Start skipped without chatting.
**Steps:** Read the screen.
**Expected:** left: **Talk to <agent>** with the line "Ask <agent> to describe the repositories, change roles, leave one out, or add one to clone." and a message box. Right: **Will be written on Apply** with a pencil and a `<>` toggle (pencil selected) and a **Repositories** heading. Five lines (admin-web, api, mobile, multi-repo-docs, sso), each ``- `<path>` … : ../<path> — <role>. Clone from <url> if missing.``. The lines have no brackets yet and show **(add what it is)**. There are no role chips, **Include** switches, status tags or URL box. Footer: "Change it in the chat", **Rescan**, **Undo** (greyed out).

### TC-REPO-02 Roles through the chat

**Setup:** as TC-REPO-01.
**Steps:** In the chat type "Make multi-repo-docs a reference repository and give api the automation role too."
**Expected:** the chat shows the agent working, then done. `multi-repo-docs` reads `— reference`, `api` reads `— implementation, automation`. The changed lines have a light background. **Undo** is now available.

### TC-REPO-03 Leave a repository out

**Setup:** as TC-REPO-01.
**Steps:** Type "Leave mobile out of the workspace." Then press **Continue** and read the **Review & Apply** step.
**Expected:** the `mobile` line disappears from the right half. Review counts 4 repositories. Asking the chat to add it back restores the line.

### TC-REPO-04 Rescan

**Setup:** as TC-REPO-01.
**Steps:** In a terminal rename a child folder, then press **Rescan**.
**Expected:** the lines refresh. If the scan could not finish, the same notice as on **Start** appears above the lines (see TC-WIZ-17 to TC-WIZ-19). A **Choose another folder…** option shows only in the wizard.

### TC-REPO-05 Add a repository to clone

**Setup:** an empty folder, wizard at **Repositories** (Start skipped).
**Steps:**

1. In the chat type "Add https://github.com/awesome-boilerplate-develop/owk-test-api.git and https://github.com/awesome-boilerplate-develop/owk-test-sso.git, branch main."
2. Continue to **Apply** later.
   **Expected:** two lines for `owk-test-api` and `owk-test-sso`, each with "Clone from <url> if missing." and the default role **implementation**. Nothing is cloned until **Apply**. After **Apply** both folders exist and are registered in Aurox.
   **Notes:** also try a branch page link, `https://github.com/awesome-boilerplate-develop/owk-test-api/tree/main`: the line uses the URL without `/tree/main`. A URL with a token in it is saved without the token.

### TC-REPO-06 Chat after skipping Start

**Setup:** `multi-repo/`, Start skipped without chatting.
**Steps:** Type "Describe the repositories." and press **Enter**.
**Expected:** the chat starts ("Starting <agent>…", then working) and then fills the descriptions in brackets. No other part of the app is blocked.

### TC-REPO-07 Chat continues from Start

**Setup:** `multi-repo/`. At **Start** chat: "These are the 5 repositories of the booking product." Wait for **Plan ready**, then **Continue** to **Repositories**.
**Steps:** Read the left half, then ask "Which repository is the API?".
**Expected:** the left half shows the same conversation as on **Start**, not an empty one. The agent answers with the context it already has.

### TC-REPO-08 Ask for missing descriptions

**Setup:** as TC-REPO-01.
**Steps:**

1. Read the top of the right half.
2. Edit the description of `api` by hand (TC-REPO-09).
3. Press **Ask <agent>**.
   **Expected:** a line "5 repositories have no description." with **Ask <agent>** (4 after step 2). After step 3 the chat shows "Write a one-sentence description for each repository that is missing one.", and the agent fills only the empty descriptions. `api` keeps your text. When none is empty the line goes away.
   **Notes:** Aurox does not copy the README into the descriptions.

### TC-REPO-09 Edit a description in place

**Setup:** after TC-REPO-08 step 3 (descriptions filled), **Rich Editor** selected.
**Steps:**

1. Click the description of `sso`. Type a new one and press **Enter**.
2. Click another description, type something and press **Esc**.
3. Click a description, type 110 characters.
4. Select all the text of a description, delete it and press **Enter**.
   **Expected:** step 1 saves the text and shows **yours**. Step 2 leaves the old text. In step 3 the box stops at 100 characters. In step 4 the line shows **(add what it is)** and the brackets disappear. Repository name, path, roles, "Clone from" and "Read its AGENTS.md first." cannot be edited. Each save can be taken back with **Undo**.

### TC-REPO-10 Your description is kept (yours)

**Setup:** after TC-REPO-09 step 1.
**Steps:** In the chat type "Rewrite all repository descriptions to be shorter."
**Expected:** the descriptions the agent wrote change; the one marked **yours** stays as you typed it. Then type "Replace the description of sso with 'Login service'": now it changes, because you asked for it.

### TC-REPO-11 Source and Rich Editor

**Setup:** as TC-REPO-10.
**Steps:** Press the `<>` toggle, then the pencil toggle. Try to type in **Source**.
**Expected:** **Source** shows `## Repositories` and the lines as markdown with line numbers, read-only. The text is the same as what **Apply** writes. **Rich Editor** shows the same lines formatted: the folder in code style, the descriptions editable. Edits made in one view show in the other.

### TC-REPO-12 Single-repo Repository step

**Setup:** `one-repo/`, wizard at **Repository**.
**Steps:** Read the step.
**Expected:** **Language** is on top; below it, the repository with branch, remote, tag **Git** and role **implementation**. The parent folder `owk-test-cases/` holds sibling repos, so "N other repositories sit next to this one…" may show. There is no chat and no clone box.

### TC-REPO-13 Changed lines are highlighted

**Setup:** as TC-REPO-01.
**Steps:** Ask the chat to change one role. Look at the lines. Then send another message.
**Expected:** only the lines the agent changed have a light background. The highlight goes away when the agent starts its next reply.

### TC-REPO-14 What the agent knows, not shown

**Setup:** `multi-repo/` with one repository whose last commit is over 12 months old (make a copy and set a commit date) and one private repository on GitHub, signed in to GitHub in Aurox.
**Steps:**

1. Ask "Describe the repositories."
2. Read both halves.
3. Sign out of GitHub, **Rescan**, ask again.
   **Expected:** the screen never shows last commit dates, **Public** or **Private**, or a branch. The agent's reply may point out the quiet repository and the private one. Neither fact is in the lines or in `instructions.md`. After signing out nothing about public or private is said and no error appears; **Continue** works.
   **Notes:** this cannot be checked with a stub agent.

### TC-REPO-15 Undo

**Setup:** as TC-REPO-01.
**Steps:** Make three changes: ask the chat to change a role, edit one description by hand, ask the chat to leave `mobile` out. Press **Undo** three times, then once more.
**Expected:** each press reverses the latest change, whoever made it, in reverse order. After the third press the list is as at the start. The fourth press does nothing because **Undo** is greyed out.

### TC-REPO-16 Narrow window

**Setup:** as TC-REPO-08.
**Steps:** Make the window narrow.
**Expected:** the right half is above the chat. Both halves still work.

### TC-REPO-17 Apply writes the lines

**Setup:** as TC-REPO-09.
**Steps:** Finish setup, **Apply**, open `.workspace/instructions.md`.
**Expected:** `## Repositories` has one line per repository, ``- `<path>` (<what>): ../<path> — <roles>. Clone from <remote> if missing.``, and ending in "Read its AGENTS.md first." only for a repository with an `AGENTS.md`. No brackets when the description is empty, no "Clone from" without a remote. The text equals what **Source** showed. The frontmatter has `what` and `remote` for each repository. Applying again changes nothing.

### TC-REPO-18 Old instructions.md line is rewritten

**Setup:** a workspace applied before this change, with lines like ``- `api` — implementation``.
**Steps:** Open settings, change nothing in the file, make any small change and **Apply**.
**Expected:** the repository lines are rewritten once in the new form. Aurox does not report a hand edit.

### TC-REPO-19 Settings tab

**Setup:** an applied multi-repo workspace, settings page.
**Steps:**

1. Open the **Repositories** tab.
2. Edit a description in place.
3. Press **Open Repositories chat**.
4. Press **Ask <agent>** (use a workspace with an empty description).
   **Expected:** the same two halves. The left half has **Talk to <agent>**, the hint line and **Open Repositories chat**, and no message box. Step 2 counts as an unsaved change (the tab gets a dot and the bar shows the count). Steps 3 and 4 open the **Repositories** step in the wizard. **Undo changes** at the top of the group brings the saved text back.

### TC-REPO-20 Continue with no repository

**Setup:** an empty folder, at **Start** press **Continue** without describing anything, then **Add clone URLs on Repositories**.
**Steps:** On **Repositories** read the right half, then press **Continue**.
**Expected:** "None yet." on the right. The top message says at least one repository is needed. Ask the chat to add a repository and **Continue** works.
**Notes:** the button is still named "Add clone URLs on Repositories", although this step has no URL box any more (see the report).

### TC-REPO-21 Empty descriptions do not block

**Setup:** as TC-REPO-01.
**Steps:** Press **Continue** without any description.
**Expected:** you go to the next step. The lines are written without brackets.
