# Kitchen Widgets: MVP plan

> **Claude: if Gesh gives you this file, that is the request to do all of it.** Do Part B of the setup (section 8), then Steps 1 to 3 (section 10), then give the final report. Follow the rules below. Do not stop to ask whether to continue.

A small web app with widgets that help with work in a restaurant kitchen, and a shared chat beside them.

**Repo:** https://github.com/KrisGosp/35-test

**Goal:** a live link that works on a phone as soon as possible. Do the setup first, then the build steps in order. If something is not in this plan, leave it out.

## Who does what

| Person | Role |
| --- | --- |
| **Gesh** | Builds the app from this plan. Also works in the kitchen and tests it on his phone. |
| **Kris** | Owns the GitHub repo, the Vercel project and the Neon database. Helps when Gesh is stuck. |

## How to start (Gesh, on Windows)

1. Open the Claude desktop app and click the **Code** tab.
2. Under the message box, choose **Local**. This lets Claude work on your computer.
3. For the folder, choose **Open a folder**. Go to `C:\Users\<your name>`, create a new folder named `projects` and select it.
4. Drag `PLAN.md` into the message box, write `Do everything in this plan. I am Gesh.` and press Enter.
5. Stay near the computer for the first few minutes. Claude will ask you to:
   - allow commands and program installs;
   - sign in to GitHub in the browser;
   - paste the database password from Kris into one file.
6. After that it works mostly on its own, and tells you at the end what it did and how to use it.

## Rules for the AI tool

You are working with Gesh, unless he says otherwise. He is on **Windows** and new to Git, terminals and deployment. Kris owns the accounts.

1. **Work in one local folder:** `C:\Users\<name>\projects\35-test`. Create it if it is missing. Never work in a temporary, hidden or OneDrive folder. If a different project is already there, ask first.
2. **Run the commands yourself**, installs included. Ask Gesh only for what needs him: Windows permission prompts, signing in to GitHub, and pasting the password. Ask for these at the start, so the rest can run without him.
3. **Do the whole plan in one run.** Finish each step's checks before starting the next step. If one thing is blocked, do everything that does not depend on it, and explain the block in the final report.
4. **Push after every finished step**, without waiting to be asked. First run `git pull` and `npm run build`. Push only if the build passes, because every push goes live.
5. **Never commit or display the database password.** Before every commit, check that `.env.local` is not in the list of files. Do not ask Gesh to paste the password into the chat.
6. **Never force push, reset, or delete data or files you did not create.** On a merge conflict, or a warning about losing data, stop and tell Gesh to ask Kris.
7. **Never hardcode "Kris" or "Gesh" as chat users.** Everyone types their own name. The names are fixed only for the home page buttons and the widget folders.
8. **Write to Gesh in Bulgarian**, with simple words, unless he writes in another language. Keep code, file names and commit messages in English. Explain a technical term the first time you use it.

### What to report

**After every push**, confirm that it worked (`git status` shows the branch is up to date with `origin/main`), then report briefly in this form and carry on:

> **Pushed to GitHub.** Your changes are now saved online, and Kris can see them.
>
> **What changed:** one or two simple sentences.
>
> **Files:** the main files, with their folder.
>
> **See the code:** link to the commit on GitHub.
>
> **See it live:** the site address, ready in a minute or two.
>
> **Please test:** what to try on the phone.

Before Vercel is connected, say that the live site is not ready yet instead of giving an address. If a push fails, say so plainly, explain why, and never report it as done.

**Final report, at the end of the run.** Give Gesh numbered steps he can follow:

1. **What is ready**, and anything that is not finished or not tested, with the reason.
2. **Where the project is:** the full folder path.
3. **How to see the files:** open VS Code, choose **File > Open Folder**, select that folder. The files that matter are `src/app` (pages), `src/widgets/gesh` (his widgets) and `PLAN.md` (this plan). He can edit files freely, and should tell you if he does.
4. **How to run the app:** in VS Code open **Terminal > New Terminal**, run `npm run dev`, then open http://localhost:3000. `Ctrl+C` stops it.
5. **What was pushed:** a short list of the pushes, with the link to the repo.
6. **What to test**, on the computer and on the phone.
7. **What Kris must do:** connect Vercel (Part C), if there is no live address yet.
8. **How to continue next time:** in the Code tab choose **Local**, open the `35-test` folder, and write what he wants to change.

## 1. Decisions

| Topic | Decision |
| --- | --- |
| Stack | Next.js (latest stable, App Router), TypeScript strict, Tailwind |
| Database | One Neon Postgres database, Drizzle ORM, `@neondatabase/serverless` |
| Hosting | Vercel Hobby, public GitHub repo |
| Git | Work directly on `main`; every push goes live |
| Font | One that supports Cyrillic (load the `cyrillic` subset) |
| Access | Open to anyone with the link, no login |
| Language | Bulgarian (default) and English, with a switch |
| Chat updates | Polling, no websockets |

Local development and the live site share the same database. **Why:** there is no real data to protect yet, and it is less to set up.

**Left out for now:** login, separate dev database, pull requests, CI, push notifications, offline mode, unread dot, loading older messages, editing or deleting messages.

## 2. Screens

- **`/`** has two large buttons: **Kris** and **Gesh**.
- **`/kris`, `/gesh`** list that person's widgets, or show an empty state.
- **`/kris/[slug]`, `/gesh/[slug]`** show one widget with a back link. Unknown addresses return a 404.
- **`/changes`** is the board with the most important changes: anyone can add or delete an entry. It is saved in `widget_items` as `shared/changes`, so it needs no table of its own.
- **`/images`** is the shared image library: take a photo, choose files, open or delete an image.
- **Header:** app name (links home) and the BG/EN switch.
- **Chat on desktop (1024px and up):** always visible in a 340px column on the right, with its own scroll.
- **Chat below 1024px:** a round button at bottom right opens it full screen. Add bottom padding to pages so the button never covers a control.
- Touch targets are at least 44px.

## 3. File structure

```
src/
  app/
    layout.tsx                    # header, main area, chat
    page.tsx                      # Kris / Gesh buttons
    manifest.ts                   # makes it installable on a phone
    [owner]/page.tsx
    [owner]/[slug]/page.tsx
    api/messages/route.ts
    api/items/[widget]/route.ts
    api/items/[widget]/[id]/route.ts
  components/chat/
  lib/
    db/                           # client.ts, schema.ts
    i18n.ts                       # texts and useText()
    use-widget-items.ts           # storage hook for widgets
  widgets/
    types.ts
    registry.ts                   # joins the two lists
    gesh/index.ts                 # Gesh's widget list
    gesh/prep-list/               # first widget
    kris/index.ts                 # empty list for now
```

## 4. Data

```sql
messages
  id          bigint generated always as identity primary key
  author      text not null          -- 1-30 characters
  body        text not null          -- 1-1000 characters
  created_at  timestamptz not null default now()

widget_items
  id          uuid primary key default gen_random_uuid()
  widget      text not null          -- "gesh/prep-list"
  data        jsonb not null
  created_at  timestamptz not null default now()
  index on (widget, created_at)

images
  id          uuid primary key default gen_random_uuid()
  name        text not null          -- 1-100 characters
  data        bytea not null         -- JPEG, up to 1.5 MB
  thumb       bytea not null         -- small JPEG for lists, up to 100 KB
  created_at  timestamptz not null default now()
  index on (created_at)
```

`widget_items` is one generic table for all widgets. **Why:** a new widget needs no new tables or API routes, so it can go live the same day.

Create the tables with `drizzle-kit push`. No migration files yet.

## 5. API

| Route | Behaviour |
| --- | --- |
| `GET /api/messages` | Latest 50, oldest first |
| `GET /api/messages?after=ID` | Messages newer than ID |
| `POST /api/messages` | `{ author, body }`, returns the saved message |
| `GET /api/items/[widget]` | All items for the widget |
| `POST /api/items/[widget]` | `{ data }`, creates an item |
| `PATCH /api/items/[widget]/[id]` | `{ data }`, merged into the existing data |
| `DELETE /api/items/[widget]/[id]` | Deletes an item |
| `GET /api/images` | All shared images, newest first, without the image data |
| `POST /api/images` | Form with `name`, `image` and `thumb` (JPEG), returns the saved image |
| `GET /api/images/[id]` | The JPEG itself; `?size=thumb` gives the small one |
| `DELETE /api/images/[id]` | Deletes an image |
| `GET /api/scan` | `{ ready }`: whether photo reading is set up |
| `POST /api/scan` | Form with `passcode`, `context` and `image` files, returns what Claude read |

`[widget]` in the URL is `owner--slug` (`gesh--prep-list`) and is stored as `owner/slug`.

Basic protection, because the site is open:

- Validate input with Zod: trim text, reject empty or too-long values, and limit item `data` to 10 KB.
- Reject widget names that are not in the registry, except the shared pages listed in `src/lib/item-request.ts`.
- Allow at most 30 new messages and 60 new items per minute across the site (return 429).
- PATCH and DELETE must match both the id and the widget.
- Render messages as plain text and set `noindex` in metadata.

## 6. Chat behaviour

1. On first use, the chat shows a name field in place of the message box. Widgets work without a name.
2. Save the name in `localStorage` as `chat.name`. If it is set, never ask again. A small "change" action in the chat header edits it.
3. My messages: right side, accent colour. Others: left side, neutral colour, with the name above.
4. A message is mine when its author equals my saved name, ignoring case and outer spaces. **Why:** Kris on his phone and Kris on his laptop should look like the same person.
5. Show the time on each message. Scroll to the newest message when the chat opens, and on new messages if the user is already near the bottom.
6. If sending fails, keep the text in the box and show an error.

**Polling:** every 4 seconds while the chat is visible. Stop when the tab is hidden, when the mobile chat is closed, and after 10 minutes with no interaction and no new messages. Fetch immediately on focus, tap or key press, then resume.

**Why it stops:** each poll keeps the Neon database awake, and a tab left open all month would use up the free compute hours.

## 7. Widget contract

```ts
// src/widgets/types.ts
import type { ComponentType } from "react";

export type Text = { bg: string; en: string };

export type Widget = {
  slug: string;          // lowercase letters, digits and hyphens
  name: Text;
  description: Text;
  Component: ComponentType;
};
```

```ts
// How a widget saves data
const { items, add, update, remove, loading, error } =
  useWidgetItems<{ text: string; done: boolean }>("gesh/prep-list");
```

- The hook loads on mount and refreshes on window focus. It does not poll.
- If a save fails, it sets `error` and reloads the items.
- Wrap each widget in an error boundary, so a broken widget does not take down the chat.
- Texts use `t({ bg: "Добави", en: "Add" })`. Save the language in a cookie, so pages render in the right language.

### Images in widgets

A widget that needs an image uses the picker. It offers the camera, the device files and the shared images. New photos are added to the shared images too.

```tsx
import { ImagePicker } from "@/components/images/image-picker";
import { imageUrl } from "@/lib/use-images";

<ImagePicker onPick={(image) => add({ imageId: image.id })} />
<img src={imageUrl(item.data.imageId)} alt="" />
```

- Save only the image `id` in the widget item. Item data is limited to 10 KB.
- Handle an image that no longer loads: anyone can delete a shared image.
- The library holds at most 200 images. **Why:** they are in the same free Neon database as everything else.

## 8. Setup

Do the parts in this order: A, B, C, D. Claude does not wait for C: it finishes the build steps, and Kris can connect Vercel at any time after the first push.

### Part A: Kris prepares the accounts

Gesh already has a GitHub account and access to the repo. Keep the repo **public**: on Vercel's free plan, Gesh's pushes to a private repo would not deploy.

1. On neon.com, create one project in a European region.
2. In Neon, press **Connect** and copy the connection string. It starts with `postgresql://`.
3. Send that string to Gesh in a private message. It is the password to the database.

### Part B: Claude sets up Gesh's computer

1. **Check and install the tools.** Run `node -v` (20.9 or newer), `git --version`, `gh --version` and `code --version`. Install only what is missing:

```powershell
winget install --id OpenJS.NodeJS.LTS -e --accept-source-agreements --accept-package-agreements
winget install --id Git.Git -e --accept-source-agreements --accept-package-agreements
winget install --id GitHub.cli -e --accept-source-agreements --accept-package-agreements
winget install --id Microsoft.VisualStudioCode -e --accept-source-agreements --accept-package-agreements
```

Tell Gesh to press **Yes** if Windows asks for permission. New programs are not visible in a session that is already open, so reload `PATH` from the system and user settings in your commands. If that fails, ask Gesh to restart the Claude app and write "continue". If `winget` is missing, give him the installer links: nodejs.org, git-scm.com, cli.github.com, code.visualstudio.com.

If PowerShell says that running scripts is disabled, use `npm.cmd` and `npx.cmd` instead of `npm` and `npx`. Do not change the Windows security setting.

2. **Sign in to GitHub.** Run `gh auth status`. If he is not signed in, run `gh auth login --hostname github.com --git-protocol https --web`, show Gesh the one-time code and send him to https://github.com/login/device. If the command needs a real terminal, ask him to run it in one. Then run `gh auth setup-git`.
3. **Set the Git name and email** if they are empty. Use his GitHub username and his private GitHub address, `<id>+<username>@users.noreply.github.com`, with the values from `gh api user`. The repo is public, so this keeps his real email out of it.
4. **Create the project folder.** In `C:\Users\<name>\projects`, run:

```bash
git clone https://github.com/KrisGosp/35-test.git
cd 35-test
```

A warning about an empty repository is normal the first time. If the repo already contains the app, run `npm install`, skip steps 5 and 6, and continue with step 7.

5. **Create the starter app** inside that folder:

```bash
npx --yes create-next-app@latest . --ts --tailwind --eslint --app --src-dir --use-npm --import-alias "@/*" --yes
```

Do not copy `PLAN.md` into the folder before this command. It stops if it finds other files.

6. **Add the packages and the plan:**

```bash
npm install drizzle-orm @neondatabase/serverless zod
npm install -D drizzle-kit dotenv
```

Save this whole file in the folder as `PLAN.md`. At the end of `AGENTS.md`, add: `Read PLAN.md before making any change, and follow its rules for the AI tool.`

7. **Prepare the password file:** create `.env.local` next to `package.json` with this line:

```
DATABASE_URL="PASTE_HERE"
```

Open the file for Gesh with `code .env.local`. Ask him to replace `PASTE_HERE` with the string Kris sent him, save, and write "done". Tell him it is a password and must not go into the chat or any other file. If he does not have it yet, continue without it: build Step 1 and push it, then stop before Step 2 and say what is missing.

8. **Check that it runs:** start `npm run dev`, confirm that http://localhost:3000 opens, and show Gesh. Stop it afterwards.
9. **Push:** run `git add .`, confirm that `.env.local` is not in `git status`, then:

```bash
git commit -m "Starter app"
git push -u origin main
```

10. **Report** the push, ask Gesh to tell Kris that the code is on GitHub, and continue with Step 1 in section 10.

### Part C: Kris connects Vercel

This must come after the first push, because there is no app to deploy from an empty repo.

1. In Vercel, choose **Add New > Project** and import `KrisGosp/35-test`.
2. Before deploying, add the environment variable `DATABASE_URL` with the Neon string.
   For photo reading, also add `CLAUDE_API_KEY` and redeploy. `SCAN_PASSCODE` is optional and asks for a passcode. Scans are limited to 6 per minute and 100 per day for the whole site. **Why here:** the site cannot read GitHub secrets. `CLAUDE_MODEL` is optional and changes the model.
3. Press **Deploy**, then send Gesh the live address.

### Part D: Check the connection

1. Gesh gives Claude the live address from Kris.
2. Claude makes a small visible text change on the home page, pushes it and reports.
3. Gesh opens the live address on his phone after a minute or two.

**Check:** the change is visible on the phone. Setup is finished.

## 9. Every time you work

In the Code tab, choose **Local**, open the `35-test` folder and say what you want. Claude gets the latest code, makes the change, checks it, pushes it and reports.

You can also do it yourself, in VS Code under **Terminal > New Terminal**:

| When | Command | What it does |
| --- | --- | --- |
| Before you start | `git pull` | Gets the latest code |
| To see the app | `npm run dev` | Runs it at http://localhost:3000 (`Ctrl+C` stops it) |
| Before sending | `npm run build` | Finds errors that would break the live site |
| To send | `git add .` | Selects your changes |
| | `git commit -m "Short description"` | Saves them as one version |
| | `git push` | Sends them to GitHub, and the site updates itself |

**If something goes wrong**

| Problem | What to do |
| --- | --- |
| `not recognized` | Restart the computer. If it continues, reinstall that tool. |
| Windows says running scripts is disabled | In the terminal panel, open the arrow next to **+** and choose **Command Prompt** or **Git Bash**. |
| `Permission denied` or `403` on push | Check that you are signed in with the GitHub account that has access to the repo (`gh auth status`). |
| Push is rejected with `fetch first` | Run `git pull`, then `git push` again. |
| `git pull` reports a conflict | Stop and ask Kris. |
| Database errors on your computer | Check the `.env.local` name and content, then restart `npm run dev`. |
| It works locally but the live site is old or broken | Ask Kris to check the deployment in Vercel. |
| The database password reached GitHub | Tell Kris straight away. He must reset it in Neon; deleting the file is not enough. |

## 10. Build steps

Claude does the three steps in order: build, run every check it can on this computer, push, report briefly, continue. Checks that need a phone or the live site go into the final report for Gesh.

### Step 1: Shell

Layout, header, language switch, home page, owner pages, widget pages, registry, error boundary and manifest.

**Check:** every page works at 375px and 1280px wide, and the language survives a reload.

### Step 2: Chat

1. Write the `messages` table in `src/lib/db/schema.ts`.
2. Create `drizzle.config.ts` next to `package.json`:

```ts
import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config({ path: ".env.local" }); // reads the database password

export default defineConfig({
  schema: "./src/lib/db/schema.ts",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL! },
});
```

3. Run `npx drizzle-kit push`. It creates the table in Neon. If it ever warns about deleting data, answer no and ask Kris.
4. Build the message routes, then the chat interface.

**Check:** a message from a laptop reaches a phone within about 5 seconds; colours are right on both; a reload does not ask for the name again; polling stops when the tab is hidden.

When the site is live, Gesh tells Kris the chat is ready and uses it for questions and feedback.

### Step 3: First widget

Add the `widget_items` table and run `npx drizzle-kit push` again. Then build the item routes, the hook, and the **Prep list** in `src/widgets/gesh/prep-list`: add a task, tick it off, delete it, clear completed.

**Check:** a task added on the phone appears on the laptop after refocusing, and ticks survive a reload.

## 11. Before real use

- Anyone with the link can read, write and delete everything. Do not enter supplier prices, staff details or passwords. Add a passcode before storing real restaurant data.
- Add a separate dev database once Gesh relies on the saved data.
- When both of you are coding at the same time, move to one short branch per widget with previews. Kris then turns off Vercel Authentication in Vercel, so Gesh can open them.
- Vercel Hobby is for non-commercial use. Selling this means moving to Pro.
