# Math Blast — Setup Guide
## Your 5 files and how they connect

```
math-blast/
├── index.html     ← Login & Sign-up page (opens in browser)
├── game.html      ← The actual game  (opens after login)
├── style.css      ← All styling for both pages
├── script.js      ← All frontend logic (auth, game, combos, sound)
├── database.js    ← SQLite schema (users + scores tables)
└── server.js      ← Express API server (auth, questions, leaderboard)
```

---

## Step 1 — Install Node.js
Download and install Node.js from https://nodejs.org (choose the LTS version).
Verify it works by opening a terminal and running:
```
node --version
npm --version
```

---

## Step 2 — Create your project folder
Make a new folder called `math-blast`, then copy all 6 files into it.

---

## Step 3 — Install dependencies
Open a terminal, navigate into your project folder, then run:
```
npm init -y
npm install express cors bcrypt sqlite3
```

This installs:
- **express** — the web server framework
- **cors** — allows your HTML files to talk to the server
- **bcrypt** — securely hashes passwords before storing them
- **sqlite3** — the database driver

---

## Step 4 — Start the server
In your terminal (inside the project folder), run:
```
node server.js
```

You should see:
```
✅  Connected to SQLite database (quiz.db)
✅  Math Blast server running → http://localhost:3000
   Open index.html in your browser to play!
```

A file called `quiz.db` will be automatically created in your folder.
This is your database — it stores all users and scores.

---

## Step 5 — Open the game
Open `index.html` in your browser (double-click it, or drag it into Chrome/Firefox).

> ⚠️ Keep the terminal with `node server.js` running while you play.
> If you close it, login and scores won't work (the game still runs offline).

---

## How the database works

### users table
| Column | Type | Description |
|---|---|---|
| id | INTEGER | Auto-incremented unique ID |
| username | TEXT UNIQUE | Player's username |
| email | TEXT UNIQUE | Player's email address |
| password | TEXT | **bcrypt-hashed** password (never stored as plain text) |
| level | TEXT | Last level played: easy / medium / hard |
| best_score | INTEGER | All-time highest score |
| total_games | INTEGER | How many games completed |
| created_at | TIMESTAMP | When they signed up |

### scores table
| Column | Type | Description |
|---|---|---|
| id | INTEGER | Auto-incremented unique ID |
| username | TEXT | Which player |
| score | INTEGER | Score from that game |
| level | TEXT | Which level was played |
| combos | INTEGER | Combos earned that game |
| played_at | TIMESTAMP | When the game was played |

---

## API endpoints

| Method | URL | What it does |
|---|---|---|
| POST | /signup | Register a new user |
| POST | /login | Log in, returns user info |
| GET | /question?level=easy | Get a random question |
| POST | /score | Save a completed game's score |
| GET | /leaderboard | Global top-10 leaderboard |
| GET | /leaderboard?level=hard | Top-10 for a specific level |
| GET | /history?username=alice | A player's last 20 games |

---

## Game levels

| Level | Time | Numbers | Operations | Wrong-choice spread |
|---|---|---|---|---|
| 🌱 Easy | 5:00 | 1–12 | + and − only | ±8 |
| 🔥 Medium | 3:00 | 5–50 | + − × ÷ | ±20 |
| 💎 Hard | 1:00 | 50–200 | + − × ÷ (weighted ×) | ±55 |

---

## Combo system
- Every **5 correct answers in a row** → COMBO banner appears with a praise message
- +3 bonus points per combo
- Streak bonuses: 3 in a row = +2pts, 5 in a row = +3pts, 10 in a row = +4pts
- A wrong answer resets both streak and combo progress

---

## Troubleshooting

**"Cannot reach server"** — Make sure `node server.js` is running in your terminal.

**"sqlite3 not found"** — Run `npm install sqlite3` again. On Windows you may need:
`npm install sqlite3 --build-from-source`

**Game works but scores don't save** — Check the terminal for error messages from the server.

**Want to reset the database** — Delete `quiz.db` and restart the server. It will create a fresh one.
