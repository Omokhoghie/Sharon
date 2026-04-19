/* ================================================================
   Math Blast — server.js
   Run:   node server.js
   Needs: npm install express cors bcrypt sqlite3
   ================================================================ */

const express = require("express");
const cors    = require("cors");
const bcrypt  = require("bcrypt");
const db      = require("./database");

const app          = express();
const SALT_ROUNDS  = 10;  // bcrypt work factor

app.use(cors());
app.use(express.json());

// ════════════════════════════════════════════════════════════════
// AUTH — SIGN UP
// ════════════════════════════════════════════════════════════════
app.post("/signup", async (req, res) => {
    const { username, email, password } = req.body;

    // Validate input
    if (!username || !email || !password)
        return res.status(400).json({ message: "Username, email and password are required" });

    if (username.length < 3)
        return res.status(400).json({ message: "Username must be at least 3 characters" });

    if (!email.includes("@"))
        return res.status(400).json({ message: "Please enter a valid email" });

    if (password.length < 6)
        return res.status(400).json({ message: "Password must be at least 6 characters" });

    try {
        // Hash the password before storing
        const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

        const sql = `
            INSERT INTO users (username, email, password)
            VALUES (?, ?, ?)
        `;

        db.run(sql, [username.trim(), email.trim().toLowerCase(), hashedPassword], function (err) {
            if (err) {
                // UNIQUE constraint failed = username or email already taken
                if (err.message.includes("username"))
                    return res.status(409).json({ message: "Username already taken" });
                if (err.message.includes("email"))
                    return res.status(409).json({ message: "Email already registered" });
                return res.status(500).json({ message: "Signup failed. Please try again." });
            }
            res.json({ message: "Signup successful" });
        });
    } catch (err) {
        console.error("Signup error:", err);
        res.status(500).json({ message: "Server error during signup" });
    }
});

// ════════════════════════════════════════════════════════════════
// AUTH — LOGIN
// ════════════════════════════════════════════════════════════════
app.post("/login", (req, res) => {
    const { username, password } = req.body;

    if (!username || !password)
        return res.status(400).json({ message: "Username and password are required" });

    const sql = `SELECT * FROM users WHERE username = ?`;

    db.get(sql, [username.trim()], async (err, user) => {
        if (err)
            return res.status(500).json({ message: "Server error" });

        if (!user)
            return res.status(401).json({ message: "Invalid username or password" });

        try {
            const match = await bcrypt.compare(password, user.password);
            if (!match)
                return res.status(401).json({ message: "Invalid username or password" });

            // Return safe user data (never return the password hash)
            res.json({
                message:    "Login successful",
                username:   user.username,
                email:      user.email,
                level:      user.level,
                best_score: user.best_score,
                total_games: user.total_games
            });
        } catch (err) {
            console.error("Login error:", err);
            res.status(500).json({ message: "Server error during login" });
        }
    });
});

// ════════════════════════════════════════════════════════════════
// QUESTION GENERATION
// ════════════════════════════════════════════════════════════════
function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateQuestion(level) {
    let num1, num2, op, question, answer;

    if (level === "easy") {
        // Numbers 1–12, addition and subtraction only
        num1 = randInt(1, 12);
        num2 = randInt(1, 12);
        op   = Math.random() < 0.5 ? "+" : "-";
        if (op === "-" && num1 < num2) { const t = num1; num1 = num2; num2 = t; }
        question = `${num1} ${op} ${num2}`;
        answer   = op === "+" ? num1 + num2 : num1 - num2;

    } else if (level === "medium") {
        // Numbers 5–50, all four operations
        const ops = ["+", "-", "*", "/"];
        op = ops[Math.floor(Math.random() * ops.length)];

        if (op === "+") {
            num1 = randInt(5, 50); num2 = randInt(5, 50);
            question = `${num1} + ${num2}`; answer = num1 + num2;
        } else if (op === "-") {
            num1 = randInt(10, 50); num2 = randInt(5, 40);
            if (num1 < num2) { const t = num1; num1 = num2; num2 = t; }
            question = `${num1} - ${num2}`; answer = num1 - num2;
        } else if (op === "*") {
            num1 = randInt(2, 12); num2 = randInt(2, 12);
            question = `${num1} × ${num2}`; answer = num1 * num2;
        } else {
            answer   = randInt(2, 15);
            const d  = randInt(2, 12);
            question = `${answer * d} ÷ ${d}`;
        }

    } else {
        // Hard: large numbers, weighted toward multiplication
        const ops = ["+", "-", "*", "*", "*", "/"];
        op = ops[Math.floor(Math.random() * ops.length)];

        if (op === "+") {
            num1 = randInt(50, 200); num2 = randInt(50, 200);
            question = `${num1} + ${num2}`; answer = num1 + num2;
        } else if (op === "-") {
            num1 = randInt(50, 200); num2 = randInt(20, 150);
            question = `${num1} - ${num2}`; answer = num1 - num2;
        } else if (op === "*") {
            num1 = randInt(6, 25); num2 = randInt(6, 25);
            question = `${num1} × ${num2}`; answer = num1 * num2;
        } else {
            answer   = randInt(5, 30);
            const d  = randInt(3, 20);
            question = `${answer * d} ÷ ${d}`;
        }
    }

    return { question, answer };
}

app.get("/question", (req, res) => {
    const level = ["easy", "medium", "hard"].includes(req.query.level)
        ? req.query.level : "easy";
    res.json(generateQuestion(level));
});

// ════════════════════════════════════════════════════════════════
// SAVE SCORE
// Saves to scores history AND updates user's best score + level
// ════════════════════════════════════════════════════════════════
app.post("/score", (req, res) => {
    const { username, score, level, combos } = req.body;

    if (!username || score === undefined)
        return res.status(400).json({ message: "username and score are required" });

    const safeLevel  = ["easy", "medium", "hard"].includes(level) ? level : "easy";
    const safeCombos = Number(combos) || 0;
    const safeScore  = Number(score)  || 0;

    // 1. Insert into scores history
    db.run(
        `INSERT INTO scores (username, score, level, combos) VALUES (?, ?, ?, ?)`,
        [username, safeScore, safeLevel, safeCombos],
        (err) => { if (err) console.error("Score insert error:", err.message); }
    );

    // 2. Update user's best_score (only if this score is higher) and total_games
    db.run(
        `UPDATE users
         SET total_games = total_games + 1,
             level       = ?,
             best_score  = CASE WHEN ? > best_score THEN ? ELSE best_score END
         WHERE username  = ?`,
        [safeLevel, safeScore, safeScore, username],
        (err) => {
            if (err) {
                console.error("Score update error:", err.message);
                return res.status(500).json({ message: "Score save failed" });
            }
            res.json({ message: "Score saved" });
        }
    );
});

// ════════════════════════════════════════════════════════════════
// LEADERBOARD
// Ranked by best_score DESC.
// Optional ?level=easy|medium|hard filters to that level only.
// ════════════════════════════════════════════════════════════════
app.get("/leaderboard", (req, res) => {
    const { level } = req.query;

    let sql, params;

    if (level && ["easy", "medium", "hard"].includes(level)) {
        // Per-level leaderboard: best score on that level per user
        sql = `
            SELECT s.username,
                   MAX(s.score) AS score,
                   s.level
            FROM   scores s
            WHERE  s.level = ?
            GROUP  BY s.username
            ORDER  BY score DESC
            LIMIT  10
        `;
        params = [level];
    } else {
        // Global leaderboard: each user's all-time best
        sql = `
            SELECT username,
                   best_score AS score,
                   level
            FROM   users
            WHERE  best_score > 0
            ORDER  BY best_score DESC
            LIMIT  10
        `;
        params = [];
    }

    db.all(sql, params, (err, rows) => {
        if (err) {
            console.error("Leaderboard error:", err.message);
            return res.status(500).json({ message: "Could not fetch leaderboard" });
        }
        res.json(rows || []);
    });
});

// ════════════════════════════════════════════════════════════════
// SCORE HISTORY  (for a single user's personal stats)
// GET /history?username=alice
// ════════════════════════════════════════════════════════════════
app.get("/history", (req, res) => {
    const { username } = req.query;
    if (!username)
        return res.status(400).json({ message: "username is required" });

    const sql = `
        SELECT score, level, combos, played_at
        FROM   scores
        WHERE  username = ?
        ORDER  BY played_at DESC
        LIMIT  20
    `;

    db.all(sql, [username], (err, rows) => {
        if (err) return res.status(500).json({ message: "Could not fetch history" });
        res.json(rows || []);
    });
});

// ════════════════════════════════════════════════════════════════
// START SERVER
// ════════════════════════════════════════════════════════════════
app.listen(3000, () => {
    console.log("✅  Math Blast server running → http://localhost:3000");
    console.log("   Open index.html in your browser to play!");
});
