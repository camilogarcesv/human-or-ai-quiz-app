# Human or AI?

A small real-time quiz for a live talk (Kahoot-style). The laptop projects the host screen; the
audience scans a QR code and votes on their phones: was this photo or text made by a **human** or
by **AI**? A last round asks **real fact or AI hallucination?** Fastest correct answers win.

- **Phones:** `/` (join with a nickname, then vote)
- **Host (projector):** `/host` (password protected)
- **Health check:** `/health` → `{ "status": "ok", "players": 3, "phase": "LOBBY" }`

One Node server serves the page, the images and the real-time connection (Socket.IO) on one
port. Game state lives in memory; there is no database.

## Contents

- [Run it locally](#run-it-locally)
- [Edit the quiz](#edit-the-quiz)
- [Running the game](#running-the-game)
- [Deploy to Render](#deploy-to-render)
- [Docker](#docker)
- [Troubleshooting](#troubleshooting)
- [Development](#development)

## Run it locally

Needs **Node 22.23.5** (see `.nvmrc`; any Node ≥ 22.12 < 23 works).

```bash
nvm use            # or install Node 22.23.5 another way
npm ci
cp .env.example .env
```

Put a password in `.env`:

| Variable        | Required | What it does                                                                          |
| --------------- | -------- | ------------------------------------------------------------------------------------- |
| `HOST_PASSWORD` | yes      | Password for `/host`. The server refuses to start without it.                         |
| `PUBLIC_URL`    | no       | Address encoded in the lobby QR code. Empty: the address the host page was opened on. |
| `PORT`          | no       | Default `3000`. Render sets it for you.                                               |

```bash
npm run dev        # http://localhost:3000 (phones) and http://localhost:3000/host
```

`npm run dev` is one process with hot reload for the page and restart on server changes.

**Testing with real phones on your Wi-Fi:** phones can't reach `localhost`. Open the host page as
`http://<your-laptop-ip>:3000/host` (or set `PUBLIC_URL=http://<your-laptop-ip>:3000`) so the QR
code points at your laptop. The lobby shows a warning while the QR code points at `localhost`.

**Production build locally:**

```bash
npm run build
HOST_PASSWORD=change-me npm start
```

## Edit the quiz

Everything the audience sees is in [`content/quiz.json`](content/quiz.json), and images are in
[`content/images/`](content/images). The file is checked when the server starts: if it's wrong,
the server refuses to start and says which field is wrong. Check it any time with:

```bash
npm run check-content
```

`quiz.json` (the correct answers) is never sent to browsers; only the images are public.

### Structure

```jsonc
{
  "title": "Human or AI?",
  "defaultTimeSeconds": 15, // 5-120, per question unless it sets its own
  "rounds": [
    {
      "id": "photos", // lowercase letters, digits, "-" or "_", unique
      "title": "Round 1: Photos",
      "subtitle": "Real photo or AI-generated?", // optional
      "options": [
        // exactly two; icon is one of user, bot, check, x
        { "id": "human", "label": "Human", "icon": "user" },
        { "id": "ai", "label": "AI", "icon": "bot" },
      ],
      "questions": [
        {
          "id": "p1", // unique across the whole quiz
          "type": "image",
          "image": "images/p1.webp", // a file in content/images/
          "prompt": "Who made this photo?", // optional
          "correct": "ai", // one of this round's option ids
          "reveal": "Look at the hands.", // optional, shown after the answer
          "timeSeconds": 20, // optional
          "showLeaderboardAfter": true, // optional; default: only after a round's last question
        },
        { "id": "t1", "type": "text", "text": "The text people judge.", "correct": "human" },
      ],
    },
  ],
}
```

(Comments are only for this README; the real file is plain JSON.)

### Images

- Put them in `content/images/` and refer to them as `images/<name>`.
- Formats: webp, png, jpg, gif, avif, svg. **Keep each under 400 KB** (`check-content` warns
  above that): phones load them on venue Wi-Fi. WebP at about 1600 px wide is a good target.
- A missing image is an error at start-up.
- Line breaks in `text` (`\n` in the JSON) are shown as written, e.g. for poems.
- Where every question, image and text comes from (and its license) is listed in
  [`content/SOURCES.md`](content/SOURCES.md). Keep it up to date when you change the quiz.
- `npm run gen-placeholders` makes simple placeholder images (`p1`–`p3`) if you need to start
  from scratch.

## Running the game

1. Open `/host` on the projected laptop and sign in. The lobby shows the QR code and who joined.
2. Players scan the code and pick a nickname (1–16 characters, unique, emoji welcome).
3. Press **Next** (or **Space** / **→**) to move on: round intro → question → reveal →
   leaderboard → … → podium → stats.

A question closes by itself when time runs out or everyone connected has answered, then the
answer is revealed. Everything else waits for you.

| Key       | Action                                  |
| --------- | --------------------------------------- |
| Space / → | Next                                    |
| P         | Pause / resume the current question     |
| M         | Sound on / off (starts off; remembered) |

The controls bar (bottom right) also has **Kick** (removes a player and their score; they may
join again as a new player), **Restart** (back to the lobby, same players, scores reset) and, on
the final screen, **Results** (downloads a JSON file).

**Scoring** (Kahoot's formula): a correct answer earns `round((1 - (seconds / timer) / 2) × 1000)`
points, so 1000 for an instant answer and 500 at the last moment. Wrong or missing answers earn 0. Time is measured by the server and paused time doesn't count. Ties are broken by the number of
correct answers, then by the total time of correct answers; players tied on all three share a
place. Streaks are shown for fun but add no points.

**Reconnecting:** a phone that locks, reloads or loses signal gets its seat, score and answer
back automatically. Refreshing `/host` restores the exact screen without asking for the password
again (same browser tab).

**Results:** when the final screen is reached the server writes `results/results-<time>.json`
(ranking, statistics and every answer, by nickname). On Render that disk is temporary, so use
the **Results** button to download it.

## Deploy to Render

The repo includes a [Render Blueprint](render.yaml) for a free web service using Node 22.23.5.

1. Push the repo to GitHub.
2. In the Render dashboard: **New → Blueprint**, pick the repo.
3. When asked, set `HOST_PASSWORD` (a long password you will type on the laptop). **Leave
   `PUBLIC_URL` empty**: the QR code then uses the address you open `/host` on.
4. Wait for the deploy. Render shows the service address at the top of the service page. It
   may have a suffix, e.g. `https://human-or-ai-xxxx.onrender.com`, so copy it from there
   rather than guessing. Check `https://<that-address>/health`.

If you ever set `PUBLIC_URL`, it must be that exact address, with `https://`. A wrong one sends
phones to a page that loads forever. To change it, open the service's **Environment** tab, edit
or delete the variable and save. Render restarts the service, which ends any game in progress.

Build: `npm ci --include=dev && npm run check-content && npm run build`. Start: `npm start`.

**Free tier limits (they matter for a live talk):**

- The service **sleeps after 15 minutes without traffic**; the next visit takes about a minute
  to wake it. Open `/host`.
- Render may **restart the service at any time**, and every deploy restarts it. A restart loses
  the game in progress (it lives in memory) and the files in `results/`.
- A paid instance type doesn't sleep. Check Render's pricing page for the current options if you
  want that safety margin.

## Docker

```bash
docker build -t human-or-ai .
docker run --rm -p 3000:3000 -e HOST_PASSWORD=change-me human-or-ai
```

Add `-e PUBLIC_URL=…` if the QR code needs a specific address, and
`-v "$PWD/results:/app/results"` to keep result files outside the container. The image runs
as the unprivileged `node` user and has a health check on `/health`.

## Troubleshooting

| Symptom                                         | Fix                                                                                 |
| ----------------------------------------------- | ----------------------------------------------------------------------------------- |
| Server won't start: `HOST_PASSWORD is required` | Set it in `.env` (local) or the Render environment.                                 |
| Server won't start: content error               | The message names the field in `quiz.json`; fix it and run `npm run check-content`. |
| QR code opens `localhost` on phones             | Open the host page via the laptop's IP or public URL, or set `PUBLIC_URL`.          |
| QR code opens a page that loads forever         | `PUBLIC_URL` is wrong: delete it in Render's Environment tab (or fix it) and save.  |
| Phone says its seat is gone                     | The server restarted (or you pressed Restart and then it restarted). Join again.    |
| "Too many tries" when signing in                | Sign-in allows 5 tries a minute per tab (30 for everyone); wait a minute.           |
| Everything vanished mid-game                    | The server restarted (deploy, Render restart). Start again from the lobby.          |

## Development

| Command                      | What it does                                                    |
| ---------------------------- | --------------------------------------------------------------- |
| `npm run dev`                | Dev server with hot reload on http://localhost:3000             |
| `npm test`                   | Unit and socket integration tests (Vitest)                      |
| `npm run typecheck`          | Strict TypeScript check of everything                           |
| `npm run format`             | Prettier                                                        |
| `npm run check-content`      | Validates `content/quiz.json` and images                        |
| `npm run bots -- --count 10` | Plays a full game with 10 bots and checks scores are consistent |
| `npm run build` / `start`    | Production build / server                                       |

**Bots:** by default `npm run bots` starts its own server, so nothing else needs to run. With
`--url <address>` (and `HOST_PASSWORD` set) it plays against a running server, which must be an
empty lobby; afterwards it removes the bots and leaves an empty lobby. Bots answer at random,
lose and regain their connection, and probe refusals (wrong password, late answers…). Then
every score and position is recomputed and compared. Options: `--count` (1–30), `--seed`,
`--drop-rate`, `--skip-rate`.

**Layout:** `src/server` (Express + Socket.IO; `game/` is the pure game engine), `src/client`
(React + Vite + Tailwind; `player/` and `host/` screens), `src/shared` (content schema and
socket protocol, validated with Zod on the server).

### Adding or updating packages

Dependencies are pinned to exact versions (`.npmrc` has `save-exact`). Use **npm 11** to change
them: npm 10 can crash with `Cannot read properties of null (reading 'edgesOut')` on this
lockfile.

```bash
npx npm@11.21.3 install <package>@<exact-version>        # add -D for a dev dependency
```

Prefer versions published at least 14 days ago, then run `npm test`, `npm run typecheck` and
`npm run build`. Installing from the lockfile (`npm ci`) works with npm 10 or 11.

### Security notes

- The host password is compared in constant time; sign-in is rate-limited per connection and
  globally. After sign-in the tab keeps a random session token (lost when the server restarts).
- Every message from a browser is validated and rate-limited; phones never receive the correct
  answer while a question is open.
- A player's id (kept in the phone's storage) is enough to take their seat. That's fine for a
  classroom game but don't reuse this for anything with stakes.
- Result files contain nicknames, so `results/` is git-ignored.
