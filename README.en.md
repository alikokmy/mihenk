# mihenk

**Write down your idea, let an AI turn it into software, and let mihenk check that the work was really done.**
(Turkish: [README.md](README.md).)

mihenk is a window that gets an AI coding tool on your computer (for example Claude Code) to do the work. You describe what you
want in your own words. mihenk splits it into small jobs, hands them to the AI one by one, and confirms each job with its own check.
A job is not done just because the AI says so.

You don't need to know how to code, use the command line or get admin rights. Windows only for now.

## Getting started

### 1. Download mihenk

mihenk does not do the work itself; it has an AI coding tool do it. Which download you need depends on that:

- **No subscription (recommended):**
  **[Download mihenk + OpenCode (Windows, zip, about 177 MB)](https://github.com/alikokmy/mihenk/releases/latest/download/mihenk-opencode-windows.zip)**.
  It includes the free AI tool [OpenCode](https://opencode.ai). No account, subscription or installation; it works right away with
  OpenCode's free models.
- **Claude Code, Codex or OpenCode already installed:**
  **[Download mihenk only (Windows, zip, about 45 MB)](https://github.com/alikokmy/mihenk/releases/latest/download/mihenk-windows.zip)**.
  If no tool is found, the mihenk window offers to install the free OpenCode with one button.

Then:

1. Right-click the downloaded zip and choose **Extract All**.
2. Put the extracted folder somewhere permanent, for example **Documents**, and don't move it afterwards.

From then on it is automatic: when a new version comes out, mihenk downloads it, tries it, and installs it when you close the window (since
version 0.16). You can turn this off, or go back to the previous version, at the bottom of the window. It only asks for version information;
nothing from your project is sent.

You need internet: the AI works through a model running online. OpenCode's free models change over time; some may use your data to
improve the model while free (see [OpenCode Zen](https://opencode.ai/docs/zen)). For stronger or private work, choose a paid tool or a model
on your own computer (see "Offline use with a local model" below).

### 2. (Optional) a paid tool

The most tested tool is **Claude Code**; it needs a paid subscription or an API account:

- Install: [Claude Code setup page](https://code.claude.com/docs/en/setup). Paste the one-line command from the Windows section into
  PowerShell; no admin rights needed.
- After installing, type `claude` once and sign in with your Anthropic account.

Other options: Codex CLI, Kilo Code CLI. If several tools are installed, mihenk measures which is better at which job and recommends it.
How much each tool has been tested is in "Details" below.

### 3. Open it

1. Double-click **`Mihenk-Ac.cmd`** in the folder. A black window opens, then the mihenk page appears in your browser.
2. Because it came from the internet, Windows may show a security warning. Press **Run**; if there is no such button, press **More
   info**, then **Run anyway**.
3. The window starts in Turkish. To switch: **Ayarlar** (Settings) tab, **Dil** (Language), choose `en`.
4. Open a **New project** or choose the folder you want to work on. mihenk asks before installing itself into that folder.
5. To open it easily next time, press **Put a shortcut on the desktop** on the page.

### 4. Write your idea

1. On the **Job list** tab, type what you want into **Describe your idea**. Example: "I want a simple app to store and search my recipes."
2. Press **Split into jobs**. mihenk first does the research: what a program like this contains, what similar ones do, how "easy" or
   "fun" can be measured. It shows everything it found by importance and asks whether there is anything to add or remove. Untick what
   you do not want, write what comes to mind, press **I approve, split into jobs**. There is no limit on the number of jobs; a long
   list takes long.
3. Press **Start the list**. The jobs run one by one; nothing else is asked of you. The page shows each job's state: waiting,
   running, done, failed.
4. If your idea is a page that opens in a browser, mihenk opens it for you and presses its buttons (with the Edge or Chrome on your
   computer). If an error appears the job is not done. An AI session separate from the one that did the work also tries each job; if it
   shows a gap with a failing test, the job is completed first. At the end the plan you approved is tried from the start and whatever
   is missing is added as new jobs. The checker can be wrong too, and cannot tell whether a game is fun: the last look is yours.
   When something breaks, mihenk first looks for the cause: did the last job break it, or was it there before and only now became
   visible? An old problem is not blamed on the last job; a separate job is opened to fix it.
5. A job counts as **done** only when mihenk's check passes. If the AI changed its own check, the job still finishes and the list goes
   on, but it gets an **Attention** note. On the **Ledger** tab you can press **I accept** if it looks right, or **Undo its changes** if
   not. If you never look, the list keeps running anyway.

You can leave a long list running overnight; "keep the computer awake while the list runs" in **Settings** stops the computer from
sleeping.
If the computer shuts down or restarts, mihenk resumes by itself when you sign in to Windows; finished jobs are not repeated. You can
turn this off in **Settings**.

When you close the browser tab, mihenk closes by itself within a few minutes; if a list is running, it waits for it to finish.

### Common questions

- **Something went wrong.** The **Health** section on the **Project** tab says OK or PROBLEM on each line and what to do. If it says no AI tool
  was found, press **Install OpenCode (free)** on the same card.
- **I want to undo a change the AI made.** **Ledger** tab, **Undo its changes** next to that job. It shows what will happen first.
- **How much did I spend, which tool is better?** The **Recommendation and cost** tab.
- **I want to report a bug.** **Project** tab, **Create a problem report**. It opens one file with the status, settings and recent logs;
  your home folder path and key-like text are removed. Attach it to a [new GitHub issue](https://github.com/alikokmy/mihenk/issues).
- **I want to remove mihenk.** From a project: **Remove** on the **Project** tab; the project returns to how it was before mihenk. From
  the computer: delete the folder you downloaded.
- **No internet / I want to use my own model.** See "Offline use with a local model" below.

---

## Details (for the curious and for developers)

What follows is technical; you don't need it to use mihenk.

mihenk is a thin layer that AI coding agents connect to. It records every job before work starts, checks the evidence itself, runs
a job list without you watching, and measures which agent to give which kind of job. The name: *mihenk taşı* is the touchstone used
to test gold. The project tests two things: whether the work is actually correct, and how good each agent is at each kind of job
(correctness, time, cost).

**Status: version 0.16.** History and open items are in [docs/IS_PLANI.md](docs/IS_PLANI.md) and [docs/SONUCLAR.md](docs/SONUCLAR.md)
(Turkish).

Messages are in Turkish by default. From the command line: `mihenk ayar dil en` (or `sistem` to follow the computer's language).
Texts sent to the agent (skills, ledger and gate messages) are in English or Turkish regardless of this setting.

## Install into a project

```
node <mihenk folder>/dist/src/cli.js kur --hedef <project folder>
```

No admin rights are needed. This writes the ledger connection for the supported tools (Claude Code, Codex CLI, OpenCode, Kilo
Code; Gemini CLI, Antigravity, Cline and Qwen Code untested or partly tested) and adds double-click files to the project:

| File | What it does |
|---|---|
| `mihenk-baslat.cmd` | runs the job list (`mihenk-isler.json`) |
| `mihenk-ayarlar.cmd` | numbered menu to turn every feature on or off, with a note under each setting |
| `mihenk-rapor.cmd` | opens a one-page plain-language report of what was done |
| `mihenk-kaldir.cmd` | removes everything mihenk added; your files return byte for byte to how they were |

## Offline use with a local model (OpenCode)

For a machine with no internet, a self-hosted model (Qwen, DeepSeek...) behind an OpenAI-compatible API, and OpenCode.

**Build the package.** On a machine with internet, run `npm run paketle`. It produces `cikti/mihenk-<version>-win32-x64.zip`
(about 45 MB). The zip contains Node.js (with `npm`), mihenk and all its dependencies. `npm run paketle -- --opencode` downloads
the latest OpenCode, verifies its SHA-256 and adds it with its license (`mihenk-opencode-...zip`, about 180 MB).

**Install on the offline machine.** No internet, `npm install`, Node.js install or admin rights are needed.

1. Unzip the package to a permanent folder.
2. Double-click `Mihenk-Ac.cmd`. The mihenk window opens in your browser; choose your project there (folder picker or pasted path) or open a new project for your idea. Every setting is in the window; no command line or file editing is needed.

The settings that mihenk writes call the bundled `node.exe` by its full path, so do not move the folder after you install.

**OpenCode settings.** mihenk adds only its own entry to `opencode.json`. It does not touch your provider, model or other MCP
entries. The entry depends on the OpenCode version found on the machine:

- **OpenCode 2.x:** `mcp.servers.mihenk` with `codemode: false` and `protocol: "legacy"` (without it OpenCode 2.4.5 first probes a
  newer MCP revision and the connection to mihenk was 9-20 s late; 2.3.2 accepts the field too). OpenCode 2.x exposes MCP tools through "Code Mode" by default. With
  `codemode: false`, the five mihenk tools reach the model as direct tools, which is more reliable for small local models.
- **OpenCode 1.x:** `mcp.mihenk` (not tested on 1.x).

**Turn off OpenCode's internet calls.** Set `OPENCODE_DISABLE_MODELS_FETCH=1` and `OPENCODE_DISABLE_AUTOUPDATE=1` (`setx` needs no
admin rights). The Turkish README has a sample provider configuration.

**Tested with OpenCode 2.3.2,** with the internet cut and a fake local model server. Requests went only to the local server, and the
model's `mihenk_is_ac` call opened a ledger record. It was not tested against a real Qwen or DeepSeek server.

## How it keeps the work honest

- An agent opens a record before working and closes it with `hukum_ver`; **mihenk runs the check command itself**. "Done" from the
  agent does not count.
- In Claude Code, Codex, OpenCode and Antigravity sessions you open yourself, a hook refuses `git commit` without evidence, and "done" as well except in OpenCode (which has no such event). Only code changes count: a docs-only change (`.md`, LICENSE) or a file whose date changed but content did not (`git checkout`, a formatter) needs no evidence. The Antigravity hook follows its docs and has not been tried in Antigravity yet.
- **A session does not stop while the job list has work** (on by default; Claude Code, Codex, Antigravity): if `mihenk-isler.json` has unfinished jobs, the agent cannot end its turn and is told the next job (it opens it with `is_ac` and the job's id as `etiket`). Mark jobs that need you (push, publish, payment) with `"insan": true`: neither the session nor the driver waits for them. A job that waits for another gets `"bekler": "<id>"`: it is not queued until that job is done (a human job: removed from the list or closed "passed"). `mihenk kuyruk` shows the queue; `mihenk kuyruk --denetle` exits 1 while jobs are queued. After three blocks in a row with no job closed, the session may stop. Turn off with `"kuyruk_durmaz": false` in `mihenk.json`.
- The ledger connection is given to every OpenCode / Kilo session opened in the project. If your own scripts start helper agents (docs writers, simulations), give them the environment variable `MIHENK_DEFTER=kapali`: they can read the ledger but cannot open or close records.
- Optional guards: tests changed or skipped during a job, a check that already passed before the work, flaky tests, regressions in
  the full suite, destructive commands (`rm -rf` outside the project, `git reset --hard`, `git push --force`).

## Job list (driver)

Copy `mihenk-isler.ornek.json` to `mihenk-isler.json`, describe each job (what to do, what success looks like, what failure looks
like, one check command) and double-click `mihenk-baslat.cmd`. The agent and the checks run with your account's permissions, so
install mihenk only into folders you trust (you are told this once at install time; runs do not ask again).

The driver retries jobs and hands over to a fresh session when the context grows. It excludes pre-existing changes from automatic
commits and leaves the commit to you when the Git index already contains staged changes. Pushing follows the setting and is not asked
again on each run; it goes only to the branch's remote target recorded when the list started. You can set spending and time limits for the job and the list.

## Undo and report

- `mihenk geri-al <job>` undoes one job's file changes without git; files changed later by another job or by you are left alone.
- `mihenk rapor --ac` opens the report; the driver refreshes it and shows a Windows notification when a list ends.
- `mihenk oneri` recommends an agent per job type from measured results, or says "not enough data".

## Remove

Double-click `mihenk-kaldir.cmd`. Your job history is moved out of the project (to `%LOCALAPPDATA%\mihenk\kaldirilan\`), not deleted.
