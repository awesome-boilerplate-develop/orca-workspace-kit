# Test cases: Repositories

Fixtures: `/Volumes/Data/itsme/study/ai/owk-test-cases`. Org for URLs: `https://github.com/awesome-boilerplate-develop/`. These cases need a working setup agent (Claude or Codex) unless they say otherwise.

## Contents

TC-REPO-01 Two halves and the scan result · TC-REPO-02 Roles through the chat · TC-REPO-03 Leave a repository out · TC-REPO-04 Rescan · TC-REPO-05 Add a repository to clone · TC-REPO-06 Chat after skipping Start · TC-REPO-07 Chat continues from Start · TC-REPO-08 Suggest descriptions for the empty ones · TC-REPO-09 Edit a description in place · TC-REPO-10 Your description is kept (yours) · TC-REPO-11 Source and Rich Editor · TC-REPO-12 Single-repo Repository step · TC-REPO-13 Changed lines are highlighted · TC-REPO-14 What the agent knows, not shown · TC-REPO-15 Undo · TC-REPO-16 Narrow window · TC-REPO-17 Apply writes the lines · TC-REPO-18 Old instructions.md line is rewritten · TC-REPO-19 Settings tab · TC-REPO-20 Continue with no repository · TC-REPO-21 Empty descriptions do not block · TC-REPO-22 Stack is detected · TC-REPO-23 Change the stack in the chat · TC-REPO-24 What a description says · TC-REPO-25 The chip describes the repositories · TC-REPO-26 Nothing is sent on arrival · TC-REPO-27 Stop while describing · TC-REPO-28 Will clone badge · TC-REPO-29 The chip with a terminal agent · TC-REPO-30 Continue and typing while describing

---

### TC-REPO-01 Two halves and the scan result

**Setup:** `multi-repo/`, fresh, wizard at **Repositories**, Start skipped without chatting. Press **Stop** in the strip at the top as soon as it appears (see TC-REPO-25), so the screen stays as the scan left it.
**Steps:** Read the screen.
**Expected:** left: **Talk to <agent>** with the line "Ask <agent> to describe the repositories, change roles, leave one out, or add one to clone." a **✦ Suggest descriptions with AI** button with a coloured outline (emphasized because every description is empty) and a message box. Right: **Will be written on Apply** with a pencil and a `<>` toggle (pencil selected) and a **Repositories** heading. Five entries (admin-web, api, mobile, multi-repo-docs, sso), each a bold name followed by a colon and **(add what it is)**, with sub-lines **Path: [<path>/](../<path>) · Role: <role>**, usually a **Stack**, and **Remote: <url>** at the end of the **Path** sub-line. Under the **Repositories** heading, one sentence: "If a folder is missing, clone its Remote into that path from the workspace root." The paths in the sub-lines are links but clicking them does not leave the step. There are no role chips, **Include** switches, status tags or URL box. Footer: "Change it in the chat", **Rescan**, **Undo** (greyed out).

### TC-REPO-02 Roles through the chat

**Setup:** as TC-REPO-01.
**Steps:** In the chat type "Make multi-repo-docs a reference repository and give api the automation role too."
**Expected:** the chat shows the agent working, then done. the **Role** sub-line of `multi-repo-docs` reads `Role: reference`, that of `api` reads `Role: implementation, automation`. The changed entries have a light background. **Undo** is now available.

### TC-REPO-03 Leave a repository out

**Setup:** as TC-REPO-01.
**Steps:** Type "Leave mobile out of the workspace." Then press **Continue** and read the **Review & Apply** step.
**Expected:** the `mobile` entry disappears from the right half. Review counts 4 repositories. Asking the chat to add it back restores the entry.

### TC-REPO-04 Rescan

**Setup:** as TC-REPO-01.
**Steps:** In a terminal rename a child folder, then press **Rescan**.
**Expected:** the entries refresh. If the scan could not finish, the same notice as on **Start** appears above the lines (see TC-WIZ-17 to TC-WIZ-19). A **Choose another folder…** option shows only in the wizard.

### TC-REPO-05 Add a repository to clone

**Setup:** an empty folder, wizard at **Repositories** (Start skipped).
**Steps:**

1. In the chat type "Add https://github.com/awesome-boilerplate-develop/owk-test-api.git and https://github.com/awesome-boilerplate-develop/owk-test-sso.git, branch main."
2. Continue to **Apply** later.
   **Expected:** two lines for `owk-test-api` and `owk-test-sso`, each with a **Will clone** badge next to the name (see TC-REPO-28), **Remote: <url>** on the **Path** sub-line and the default role **implementation**. Nothing is cloned until **Apply**. After **Apply** both folders exist and are registered in Aurox.
   **Notes:** also try a branch page link, `https://github.com/awesome-boilerplate-develop/owk-test-api/tree/main`: the line uses the URL without `/tree/main`. A URL with a token in it is saved without the token.

### TC-REPO-06 Chat after skipping Start

**Setup:** `multi-repo/`, Start skipped without chatting.
**Steps:** Open **Repositories** and wait a few seconds. Then type "Make api the only implementation repository."
**Expected:** after opening, nothing is sent and no agent starts; the descriptions are empty. After you type, the chat starts ("Starting <agent>…", then working) and the change is made. Press **✦ Suggest descriptions with AI** later (TC-REPO-25) and it joins the same conversation. No other part of the app is blocked.

### TC-REPO-07 Chat continues from Start

**Setup:** `multi-repo/`. At **Start** chat: "These are the 5 repositories of the booking product." Wait for **Plan ready**, then **Continue** to **Repositories**.
**Steps:** Read the left half, then ask "Which repository is the API?".
**Expected:** the left half shows the same conversation as on **Start**, not an empty one. The agent answers with the context it already has.

### TC-REPO-08 Suggest descriptions for the empty ones

**Setup:** as TC-REPO-01 (every description is empty).
**Steps:**

1. Edit the description of `api` by hand (TC-REPO-09).
2. Press **✦ Suggest descriptions with AI**.
   **Expected:** the chat shows "Suggest descriptions with AI" as your message, with the setup instructions folded under it. The agent fills the four empty descriptions. `api` keeps your text and its **yours** badge. There is no "N repositories have no description." line anywhere, and no **Ask <agent>** button.
   **Notes:** Aurox does not copy the README into the descriptions.

### TC-REPO-09 Edit a description in place

**Setup:** after TC-REPO-08 step 3 (descriptions filled), **Rich Editor** selected.
**Steps:**

1. Click the description of `sso`. Type a new one and press **Enter**.
2. Click another description, type something and press **Esc**.
3. Click a description, type 110 characters.
4. Select all the text of a description, delete it and press **Enter**.
   **Expected:** step 1 saves the text and shows **yours**. Step 2 leaves the old text. In step 3 the box stops at 100 characters. In step 4 the entry shows **(add what it is)**. The description is plain text inside the line: a long one wraps with the line and the editing box is not centred or split off as a block. Repository name, **Path**, **Role**, **Stack**, **Remote** and **Read its `AGENTS.md` first.** cannot be edited. Each save can be taken back with **Undo**.

### TC-REPO-10 Your description is kept (yours)

**Setup:** after TC-REPO-09 step 1.
**Steps:** In the chat type "Rewrite all repository descriptions to be shorter."
**Expected:** the descriptions the agent wrote change; the one marked **yours** stays as you typed it. Then type "Replace the description of sso with 'Login service'": now it changes, because you asked for it.

### TC-REPO-11 Source and Rich Editor

**Setup:** as TC-REPO-10.
**Steps:** Press the `<>` toggle, then the pencil toggle. Try to type in **Source**.
**Expected:** **Source** shows `## Repositories` and the lines as markdown with line numbers, read-only. The text is the same as what **Apply** writes. **Rich Editor** shows the same entries formatted: the name in bold, the sub-lines in a smaller list, links underlined but not followable, commands in code style, only the descriptions editable. Edits made in one view show in the other.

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
**Expected:** `## Repositories` has one entry per repository: `- **<path>**: <what>` followed by `  - Path: [<path>/](../<path>) · Role: <roles> · Stack: <stack> · Remote: <remote>` and ``  - Read its `AGENTS.md` first.``. Once under the heading comes the sentence "If a folder is missing, clone its Remote into that path from the workspace root." The `: <what>` part is absent when the description is empty, **Stack** when none was found, **Remote** without a remote, the sentence when no repository has a remote, and the last line unless the repository has an `AGENTS.md`. There is no **Missing?** line and no **Will clone** text. There are no brackets around the description. The text equals what **Source** showed. The frontmatter has `what`, `stack` and `remote` for each repository (each only when it has a value). Applying again changes nothing.

### TC-REPO-18 Old instructions.md line is rewritten

**Setup:** a workspace applied before this change, with lines like ``- `api` — implementation`` (before the format change) the one-line form ``- `api` (Main REST API): ../api — implementation. Clone from … if missing.``, or the form with a ``  - Missing? From the workspace root: `git clone …` `` sub-line.
**Steps:** Open settings, change nothing in the file, make any small change and **Apply**.
**Expected:** the repository lines are rewritten once into the entry form (bold name, **Path**/**Role**/**Remote** sub-line, the clone sentence under the heading). A second **Apply** changes nothing. Aurox does not report a hand edit.

### TC-REPO-19 Settings tab

**Setup:** an applied multi-repo workspace, settings page.
**Steps:**

1. Open the **Repositories** tab.
2. Edit a description in place.
3. Press **Open Repositories chat**.
4. Look for the **✦ Suggest descriptions with AI** button (use a workspace with an empty description).
   **Expected:** the same two halves. The left half has **Talk to <agent>**, the hint line and **Open Repositories chat**, and no message box. Step 2 counts as an unsaved change (the tab gets a dot and the bar shows the count). Step 3 opens the **Repositories** step in the wizard, where the button is. Step 4 finds no button on the settings page. **Undo changes** at the top of the group brings the saved text back.

### TC-REPO-20 Continue with no repository

**Setup:** an empty folder, at **Start** press **Continue** without describing anything, then **Add clone URLs on Repositories**.
**Steps:** On **Repositories** read the right half, then press **Continue**.
**Expected:** "None yet." on the right. The top message says at least one repository is needed. Ask the chat to add a repository and **Continue** works.
**Notes:** the button is still named "Add clone URLs on Repositories", although this step has no URL box any more (see the report).

### TC-REPO-21 Empty descriptions do not block

**Setup:** as TC-REPO-01.
**Steps:** Press **Stop** while the agent describes (TC-REPO-27), then press **Continue** without any description.
**Expected:** you go to the next step. The entries are written without a description part (just the bold name).

### TC-REPO-22 Stack is detected

**Setup:** a folder with a few small repos (`git init` each): one with a `package.json` that depends on `@angular/core`, one on `react` and `next`, one on `expo` and `react-native`, one with only a `README.md`. Wizard at **Repositories**.
**Steps:** Read the **Path** sub-line of each entry.
**Expected:** the Angular repo shows `Stack: Angular`; the Next.js one shows `Stack: Next.js` (not React as well); the Expo one shows `Expo` (not React Native, not React). The README-only repo has no **Stack** part. No entry lists more than three frameworks.
**Notes:** Aurox reads the stack from `package.json` and similar files (Python, PHP, Ruby, Go, Rust, JVM, .NET, Flutter). Other languages follow the same idea; test one if you have a fixture.

### TC-REPO-23 Change the stack in the chat

**Setup:** as TC-REPO-22, agent working.
**Steps:**

1. Type "Set the stack of the Angular repo to Angular, Module Federation."
2. Press **Undo**.
   **Expected:** step 1 updates the **Stack** part of that entry's **Path** sub-line and the entry gets a light background. Step 2 brings back `Stack: Angular`. There is no box to edit the stack by hand.

### TC-REPO-24 What a description says

**Setup:** `multi-repo/`, Start skipped, some team knowledge already added on **Docs** if possible.
**Steps:** Type "Describe the repositories." and read the descriptions and the chat reply.
**Expected:** each description is one short sentence (about 12 words) in the File language saying what the repository does for the product and who uses it. It has no marketing words and does not list libraries. The chat reply is short and does not repeat every description, because they are already in the preview.
**Notes:** the wording is up to the agent; judge the style, not the exact words.

### TC-REPO-25 The chip describes the repositories

**Setup:** `multi-repo/`, fresh, Start skipped without chatting, agent running in the Aurox chat (not a terminal). No descriptions yet.
**Steps:**

1. Open **Repositories** and look at the page without typing.
2. Press **✦ Suggest descriptions with AI**.
3. Open the folded "setup instructions" under your message in the chat.
   **Expected:** step 1: the chat has no message, the five descriptions show **(add what it is)**, and the button has a coloured outline. Step 2: the chat starts if needed and shows "Suggest descriptions with AI" as your message. At once the five entries show **Path**, **Role**, **Stack** and **Remote**, with a soft moving bar where each description goes. A strip at the top of the right half says "<agent> is describing 5 repositories…" with **Stop**, and the button is greyed out. When the agent finishes, the strip and bars go, five descriptions show, the entries it wrote have a light background, the button loses its coloured outline, and the chat reply is two or three short sentences. Step 3: the instructions are about describing the repositories, not the whole workspace.
   **Notes:** the descriptions are about one sentence each. Their wording is up to the agent. Press the button again once all are written: the agent may only improve its own wording and leaves any **yours** description alone.

### TC-REPO-26 Nothing is sent on arrival

**Setup:** `multi-repo/`, agent in the Aurox chat, descriptions empty.
**Steps:**

1. Open **Repositories**, then press **Back** and **Continue** to return.
2. Close and reopen Aurox, open the same workspace setup and go to **Repositories**.
3. In **Settings**, change the AI agent and return to the step.
   **Expected:** each time, no message appears in the chat, no strip shows, the descriptions are empty and the button is emphasized and available.
   **Notes:** a workspace saved by an earlier build, which already sent the request by itself, opens normally and behaves the same way.

### TC-REPO-27 Stop while describing

**Setup:** as TC-REPO-25, step 2.
**Steps:** While the strip is showing, press **Stop**. Then press **✦ Suggest descriptions with AI**.
**Expected:** the agent's turn stops (the same as the stop button in the chat). The strip and bars go and no description is lost if some were already written. The button is available again, still with its coloured outline if some descriptions are empty. Pressing it sends the request again and the strip shows again.

### TC-REPO-28 Will clone badge

**Setup:** as TC-REPO-05 (a repository added by the chat).
**Steps:**

1. Read the entry of `owk-test-api` in **Rich Editor**.
2. Press the `<>` toggle and read the same text.
3. **Apply**, then open `.workspace/instructions.md`.
   **Expected:** step 1: the badge **Will clone** sits next to the name, before the colon, and there is no **Stack** yet. Step 2: **Source** has no badge. Step 3: the file has no badge either, and the entry has **Remote: <url>** on the **Path** line. After the clone the repository is a normal entry with a **Stack**.

### TC-REPO-29 The chip with a terminal agent

**Setup:** a workspace whose setup agent runs in a terminal (not the Aurox chat). Descriptions are empty.
**Steps:** Open **Repositories**, then press **✦ Suggest descriptions with AI**.
**Expected:** on opening, nothing is sent. After the press, the request goes to the terminal agent the way the **Rules** buttons do. There is no chat strip with **Stop**.

### TC-REPO-30 Continue and typing while describing

**Setup:** as TC-REPO-25, step 2.
**Steps:**

1. While the strip shows, type "Leave mobile out." and send it.
2. Press **Continue**.
   **Expected:** step 1: the message is not lost. It is sent after the agent's current turn and then the `mobile` entry disappears. Step 2 takes you to the next step at once; the strip does not block it. Coming back later shows the descriptions that were written.
