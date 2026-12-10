# Test cases: Setup chat

All cases need a signed-in AI agent on **Choose AI**. Fixtures: `/Volumes/Data/itsme/study/ai/owk-test-cases`. The empty-folder case: create a new empty folder.

## Contents

TC-CHAT-01 Chat does not open by itself · TC-CHAT-02 Describe an empty folder · TC-CHAT-03 Plan ready and Review plan · TC-CHAT-04 Open questions and Send answers · TC-CHAT-05 Continue uses the latest plan · TC-CHAT-06 Plan with problems · TC-CHAT-07 Plan notes: Accept · TC-CHAT-08 Chat survives going back to Start · TC-CHAT-09 Change AI · TC-CHAT-10 Agent not signed in · TC-CHAT-11 Terminal-only agent · TC-CHAT-12 Cancel setup stops the agent · TC-CHAT-13 Unreadable plan file: Retry and Ask to fix

---

### TC-CHAT-01 Chat does not open by itself

**Setup:** `multi-repo/`, at **Start**.
**Expected:** you see the scan result, a line about describing the workspace and **Describe with <agent>**. No agent has started. The main button is **Continue**.

### TC-CHAT-02 Describe an empty folder

**Setup:** new empty folder.
**Steps:**

1. At **Start** press **Describe with <agent>** (or type in the box).
2. Type: `Clone https://github.com/awesome-boilerplate-develop/owk-test-api.git and https://github.com/awesome-boilerplate-develop/owk-test-sso.git. api is implementation, sso is reference.` Press **Enter**.
   **Expected:** "Starting <agent>…", then "<agent> is working…", then "Waiting for you." Shift+Enter adds a line and does not send. The box offers attach, model and reasoning choices.

### TC-CHAT-03 Plan ready and Review plan

**Steps:** After TC-CHAT-02, read the bar.
**Expected:** **Plan ready** with "2 repositories" and "2 to clone". Press **Review plan →**: **Repositories** shows two lines on the right, each with a **Will clone** badge and **Remote: <url>** on its **Path** sub-line, with the roles you gave (api **implementation**, sso **reference**). The bar changes to **Plan reviewed** with **Review again**.

### TC-CHAT-04 Open questions and Send answers

**Steps:** Ask for something vague, for example "add the docs repo", so the agent asks. Type answers in the list and press **Send answers**.
**Expected:** the bar says "N questions open"; pressing **Send answers** with empty boxes shows "Type at least one answer first." After sending: "Sent. <agent> updates the plan; review it when it is ready."

### TC-CHAT-05 Continue uses the latest plan

**Steps:** After the plan is ready, press **Continue** without **Review plan →**.
**Expected:** you land on **Repositories** with the plan applied.

### TC-CHAT-06 Plan with problems

**Setup:** make the agent return a bad plan (for example ask for a folder name with `..`).
**Expected:** "<agent>’s setup plan has problems, so it isn’t used." with **Ask <agent> to fix** and **Continue without it**. Continue does not skip silently.

### TC-CHAT-07 Plan notes: Accept

**Setup:** `multi-repo/` where `api` exists; ask the agent to clone `api` from the URL of owk-test-sso.
**Expected:** a list "From the setup plan · check these" with a note (for example the folder has another remote, so it is not cloned over). **Accept** applies a suggestion; unaccepted ones leave your settings as they were.

### TC-CHAT-08 Chat survives going back to Start

**Steps:** Chat, go to **Repositories**, press **Back** to **Start**.
**Expected:** the transcript is still there.

### TC-CHAT-09 Change AI

**Steps:** Press **Change AI** in the chat, pick another agent, **Continue** to **Start** and **Rules**.
**Expected:** the chats on **Start** and **Rules** use the new agent.

### TC-CHAT-10 Agent not signed in

**Setup:** sign out of the chosen agent.
**Expected:** "<agent> is not signed in." with "Sign in, then Retry. Or Change AI."

### TC-CHAT-11 Terminal-only agent

**Setup:** choose an agent whose card says "Terminal only — pasted by hand · untested".
**Steps:** Describe the workspace.
**Expected:** a terminal appears below; Aurox shows **Copy message**; paste in the terminal, press Enter, then **I've pasted it**. Aurox reads the plan file when it changes.

### TC-CHAT-12 Cancel setup stops the agent

**Steps:** While the agent works, **Cancel setup** → **Discard answers**.
**Expected:** the agent stops and its draft files are removed from `.workspace/setup/`. If a draft file changed after the agent last wrote it, a note says it was kept.

### TC-CHAT-13 Unreadable plan file: Retry and Ask to fix

**Setup:** in a setup chat, after the agent wrote a plan in `.workspace/setup/`, replace the plan file with invalid content (or one larger than the limit, for the too-large case).
**Steps:** Read the plan area, press **Retry**, then fix the file and press **Retry** again. Repeat with the too-large file.
**Expected:** a red box says "Aurox could not read the plan file: …" with **Retry** and **Ask <agent> to fix**. **Retry** shows a spinner and reads again; once the file is valid the box is replaced by the plan. For a too-large file the box says "The plan file is too large for Aurox to read." and shows only **Ask <agent> to fix**. Both buttons are disabled while one runs. The same box appears in the rule plan on **Rules**.
