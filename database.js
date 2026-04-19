/* ================================================================
   Math Blast — database.js
   SQLite schema: users + scores history
   ================================================================ */

const sqlite3 = require("sqlite3").verbose();
const db      = new sqlite3.Database("./quiz.db", (err) => {
    if (err) console.error("❌ Could not open database:", err.message);
    else     console.log("✅  Connected to SQLite database (quiz.db)");
});

// Enable foreign keys and WAL mode for better performance
db.run("PRAGMA foreign_keys = ON");
db.run("PRAGMA journal_mode = WAL");

// ── USERS TABLE ─────────────────────────────────────────────────
// Stores one row per player.
// 'level'       : their current level ('easy' | 'medium' | 'hard')
// 'best_score'  : their all-time highest score
// 'total_games' : how many games they've completed
db.run(`
    CREATE TABLE IF NOT EXISTS users (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        username    TEXT    UNIQUE NOT NULL,
        email       TEXT    UNIQUE NOT NULL,
        password    TEXT    NOT NULL,
        level       TEXT    DEFAULT 'easy',
        best_score  INTEGER DEFAULT 0,
        total_games INTEGER DEFAULT 0,
        created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
`);

// ── SCORES HISTORY TABLE ─────────────────────────────────────────
// Every completed game is logged here.
// Used for per-level leaderboards and progress tracking.
db.run(`
    CREATE TABLE IF NOT EXISTS scores (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        username   TEXT    NOT NULL,
        score      INTEGER NOT NULL,
        level      TEXT    NOT NULL DEFAULT 'easy',
        combos     INTEGER DEFAULT 0,
        played_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (username) REFERENCES users(username) ON DELETE CASCADE
    )
`);

module.exports = db;
