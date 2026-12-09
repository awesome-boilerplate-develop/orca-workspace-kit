# Setup chat

## What it is for

The setup chat lets you tell an AI agent what the workspace looks like in plain words. The agent proposes a plan; **you** review it and Aurox does the work after you press **Apply**. The AI never writes your files itself.

You chose the AI on **Choose AI**. The chat runs in the workspace folder and uses your **Prompt language** for replies.

## Where it appears

- **Start** (multi-repo): a button **Describe with <agent>**.
- **Rules**: the left half, **Talk to <agent>**.

The chat never opens by itself. It starts when you press the button or type your first message. It is optional when Aurox already found repositories; in an empty folder it is the main way to get a first repository.

## On Start: describe the workspace

1. Press **Describe with <agent>**, or just type in the box.
2. Tell the agent which repositories to clone, their roles and where team knowledge live. For example: "Clone https://github.com/your-org/api.git and web (branch develop). api is implementation, web is runtime-verification."
3. Press **Enter** to send. **Shift+Enter** adds a line. The box is the normal Aurox chat box: you can attach files, and choose the model and reasoning of the agent you picked.
4. Wait. The status says "<agent> is working…", then "Waiting for you."
5. When the plan is ready, a bar says **Plan ready** and how many repositories, clones and open questions it has. Press **Review plan →** to see it on **Repositories**.
6. If the agent asks questions, they appear in a list with answer boxes. Type your answers and press **Send answers**.

**Continue** uses the newest valid plan; you do not have to press **Review plan**. If the plan has problems, a message offers **Ask <agent> to fix** or **Continue without it**.

Notes from the plan (for example "the folder on disk has another remote, so it is not cloned over") appear under **From the setup plan · check these**. Press **Accept** on those you agree with. Your own settings are always kept when the plan disagrees with them.

## On Rules: talk about rules

Say a rule in your own words, or use a ready prompt: **Suggest rules for this repo**, **Organize my AGENTS.md** (multi-repo with an AGENTS.md), or **Add: …**. The table on the right updates when the agent finishes. See [Rules](03-rules.md).

## Changing the AI

**Change AI** in the chat goes back to **Choose AI**. The chats on Start and Rules then use the new agent.

## Terminal-only agents

Some agents have no chat panel. They run in a terminal below, and Aurox does not type into it. When Aurox has a message for the agent it shows **Copy message**: paste it in the terminal, press Enter, then press **I've pasted it**. The card on **Choose AI** says "Terminal only — pasted by hand · untested" before you choose.

## Tips and limits

- Switching to another tab or workspace stops the chat; your answers are kept. When you cancel setup, Aurox stops the agent and removes its draft files.
- Text you typed in the chat box but did not send, on **Start** or **Rules**, is kept if you quit and reopen Aurox. It is cleared once you send it.
- A message you queue (a rule from the settings page, for example) is sent when the chat is ready.
- The chat does not work for a workspace on a paired Aurox server yet.
- Setup works without the chat: add repositories and sort rules by hand.

## Common problems

- **"Aurox could not read the plan file: …"** A red box with **Retry** and **Ask <agent> to fix**. **Retry** reads the file again, which helps when the agent was still writing it. **Ask <agent> to fix** sends the problem to the agent. If the file is "too large for Aurox to read", only **Ask <agent> to fix** is offered, since reading again would not help.
- **"<agent> is not signed in."** Sign in, then **Retry**, or **Change AI**.
- **"<agent> could not start."** Retry, or **Change AI**.
- **"The message did not reach <agent>."** Try the action again once the chat is running.
- **"The setup chat stopped."** Press **Start again**; Aurox restarts it with your answers so far.
