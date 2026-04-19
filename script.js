/* ================================================================
   Math Blast — script.js
   ✔ Per-level timers: Easy 5min | Medium 3min | Hard 1min
   ✔ Escalating difficulty per level
   ✔ Combo system: every 5 correct → animated banner + praise
   ✔ Streak bonuses, score multipliers
   ✔ Web Audio sound effects (no files needed)
   ✔ Particle explosions
   ✔ SQLite-backed server with email + bcrypt auth
   ✔ Level-filtered leaderboard
   ================================================================ */

// ────────────────────────────────────────────────────────────────
// CONSTANTS
// ────────────────────────────────────────────────────────────────
const LEVEL_TIME      = { easy: 300, medium: 180, hard: 60 };
const COMBO_THRESHOLD = 5;
const RING_CIRC       = 113; // 2π × r18

const COMBO_MESSAGES = [
    { emoji: "🔥", text: "You're on fire!",      color: "#ff7c2a" },
    { emoji: "⭐", text: "You're GREAT!",         color: "#ffcc00" },
    { emoji: "⚡", text: "Lightning fast!",       color: "#ffcc00" },
    { emoji: "💎", text: "Brilliant!",            color: "#00c3ff" },
    { emoji: "🌟", text: "EXCELLENT work!",       color: "#ffcc00" },
    { emoji: "🚀", text: "Out of this world!",    color: "#b44dff" },
    { emoji: "🎯", text: "Laser sharp!",          color: "#00e5a0" },
    { emoji: "👑", text: "You're a GENIUS!",      color: "#ffcc00" },
    { emoji: "🌈", text: "Absolutely Amazing!",   color: "#ff2d78" },
    { emoji: "💥", text: "UNSTOPPABLE!",          color: "#ff7c2a" },
    { emoji: "🤩", text: "That's INTERESTING!",   color: "#00c3ff" },
    { emoji: "🏆", text: "MATH MASTER!",          color: "#ffcc00" },
    { emoji: "😎", text: "Too cool for school!",  color: "#00e5a0" },
    { emoji: "🥳", text: "Party time!",           color: "#b44dff" },
    { emoji: "🦁", text: "Fierce focus!",         color: "#ff7c2a" },
];

// ────────────────────────────────────────────────────────────────
// STATE
// ────────────────────────────────────────────────────────────────
let currentAnswer = 0;
let score         = 0;
let streak        = 0;
let comboProgress = 0;
let comboCount    = 0;
let timeLeft      = 300;
let timerTotal    = 300;
let timerInterval = null;
let gameActive    = false;
let comboBannerTO = null;

// ────────────────────────────────────────────────────────────────
// AUDIO ENGINE  (Web Audio API — no audio files needed)
// ────────────────────────────────────────────────────────────────
let audioCtx = null;

function getAudio() {
    if (!audioCtx) {
        try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }
        catch (e) { return null; }
    }
    return audioCtx;
}

function playTone(freq, type, duration, gain, delay) {
    const ctx = getAudio();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const vol = ctx.createGain();
    osc.connect(vol);
    vol.connect(ctx.destination);
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
    vol.gain.setValueAtTime(0, ctx.currentTime + delay);
    vol.gain.linearRampToValueAtTime(gain, ctx.currentTime + delay + 0.01);
    vol.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + duration);
    osc.start(ctx.currentTime + delay);
    osc.stop(ctx.currentTime + delay + duration + 0.02);
}

function sfxCorrect()  {
    playTone(523, "sine", 0.12, 0.30, 0.00);
    playTone(659, "sine", 0.12, 0.30, 0.10);
    playTone(784, "sine", 0.18, 0.35, 0.20);
}
function sfxStreak()   {
    playTone(523,  "sine", 0.10, 0.30, 0.00);
    playTone(659,  "sine", 0.10, 0.30, 0.08);
    playTone(784,  "sine", 0.10, 0.32, 0.16);
    playTone(1047, "sine", 0.20, 0.38, 0.24);
}
function sfxCombo()    {
    playTone(523,  "sine", 0.10, 0.35, 0.00);
    playTone(659,  "sine", 0.10, 0.35, 0.07);
    playTone(784,  "sine", 0.10, 0.35, 0.14);
    playTone(1047, "sine", 0.10, 0.40, 0.21);
    playTone(1319, "sine", 0.28, 0.45, 0.28);
}
function sfxWrong()    {
    playTone(220, "sawtooth", 0.10, 0.25, 0.00);
    playTone(175, "sawtooth", 0.14, 0.25, 0.11);
}
function sfxTick()     { playTone(880, "square", 0.05, 0.10, 0); }
function sfxGameOver() {
    playTone(400, "sawtooth", 0.15, 0.30, 0.00);
    playTone(300, "sawtooth", 0.15, 0.30, 0.16);
    playTone(200, "sawtooth", 0.28, 0.35, 0.32);
}

// ────────────────────────────────────────────────────────────────
// PARTICLES
// ────────────────────────────────────────────────────────────────
function spawnParticles(x, y, count) {
    count = count || 8;
    const emojis = ["⭐","🍬","💎","✨","🎉","🌟","🔥","⚡"];
    for (let i = 0; i < count; i++) {
        const el     = document.createElement("div");
        el.className = "particle";
        el.innerText = emojis[Math.floor(Math.random() * emojis.length)];
        const angle  = (Math.PI * 2 / count) * i + Math.random() * 0.6;
        const dist   = 65 + Math.random() * 110;
        const tx     = Math.cos(angle) * dist;
        const ty     = Math.sin(angle) * dist - 50;
        el.style.cssText = "left:" + x + "px;top:" + y + "px;--tx:" + tx + "px;--ty:" + ty + "px;";
        document.body.appendChild(el);
        setTimeout(function () { el.remove(); }, 900);
    }
}

// ────────────────────────────────────────────────────────────────
// COMBO BANNER
// ────────────────────────────────────────────────────────────────
function showComboBanner() {
    const banner = document.getElementById("combo-banner");
    if (!banner) return;

    const msg = COMBO_MESSAGES[comboCount % COMBO_MESSAGES.length];
    comboCount++;

    banner.innerHTML =
        "<span class='combo-emoji'>" + msg.emoji + "</span>" +
        "<span class='combo-text'>"  + msg.text  + "</span>" +
        "<span class='combo-tag'>COMBO x" + comboCount + "!</span>";

    banner.style.setProperty("--combo-color", msg.color);
    banner.classList.remove("combo-show");
    void banner.offsetWidth;
    banner.classList.add("combo-show");

    if (comboBannerTO) clearTimeout(comboBannerTO);
    comboBannerTO = setTimeout(function () {
        banner.classList.remove("combo-show");
    }, 2400);

    spawnParticles(window.innerWidth / 2, window.innerHeight / 2, 20);
    sfxCombo();
}

// ────────────────────────────────────────────────────────────────
// TAB SWITCHER (login page)
// ────────────────────────────────────────────────────────────────
function switchTab(tab) {
    const isLogin  = tab === "login";
    document.getElementById("form-login").style.display  = isLogin  ? "flex" : "none";
    document.getElementById("form-signup").style.display = !isLogin ? "flex" : "none";
    document.getElementById("tab-login").classList.toggle("active",  isLogin);
    document.getElementById("tab-signup").classList.toggle("active", !isLogin);
    document.getElementById("login-msg").innerText  = "";
    document.getElementById("signup-msg").innerText = "";
}

// ────────────────────────────────────────────────────────────────
// AUTH — SIGN UP  (username + email + password)
// ────────────────────────────────────────────────────────────────
async function signup() {
    const username = document.getElementById("signup-username").value.trim();
    const email    = document.getElementById("signup-email").value.trim();
    const password = document.getElementById("signup-password").value;
    const msg      = document.getElementById("signup-msg");

    if (!username || !email || !password) {
        msg.innerText = "⚠️ Please fill in all fields"; return;
    }

    try {
        const res  = await fetch("http://localhost:3000/signup", {
            method:  "POST",
            headers: { "Content-Type": "application/json" },
            body:    JSON.stringify({ username, email, password })
        });
        const data = await res.json();
        msg.innerText = data.message;
        if (res.ok && data.message === "Signup successful") {
            msg.style.color = "#00e5a0";
            setTimeout(() => switchTab("login"), 1200);
        }
    } catch (e) {
        msg.innerText = "❌ Cannot reach server — is it running?";
    }
}

// ────────────────────────────────────────────────────────────────
// AUTH — LOGIN  (username + password)
// ────────────────────────────────────────────────────────────────
async function login() {
    const username = document.getElementById("login-username").value.trim();
    const password = document.getElementById("login-password").value;
    const msg      = document.getElementById("login-msg");

    if (!username || !password) { msg.innerText = "⚠️ Fill in all fields"; return; }

    try {
        const res  = await fetch("http://localhost:3000/login", {
            method:  "POST",
            headers: { "Content-Type": "application/json" },
            body:    JSON.stringify({ username, password })
        });
        const data = await res.json();

        if (data.message === "Login successful") {
            localStorage.setItem("user",       data.username);
            localStorage.setItem("userLevel",  data.level || "easy");
            localStorage.setItem("userBest",   data.best_score || 0);
            window.location.href = "game.html";
        } else {
            msg.innerText = data.message;
        }
    } catch (e) {
        msg.innerText = "❌ Cannot reach server — is it running?";
    }
}

// ────────────────────────────────────────────────────────────────
// LOGOUT
// ────────────────────────────────────────────────────────────────
function logout() {
    localStorage.removeItem("user");
    localStorage.removeItem("userLevel");
    localStorage.removeItem("userBest");
    window.location.href = "index.html";
}

// ────────────────────────────────────────────────────────────────
// QUESTION GENERATION  (client-side fallback if server is offline)
// ────────────────────────────────────────────────────────────────
function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateQuestionLocally(level) {
    let num1, num2, op, question, answer;

    if (level === "easy") {
        num1 = randInt(1, 12); num2 = randInt(1, 12);
        op   = Math.random() < 0.5 ? "+" : "-";
        if (op === "-" && num1 < num2) { const t = num1; num1 = num2; num2 = t; }
        question = num1 + " " + op + " " + num2;
        answer   = op === "+" ? num1 + num2 : num1 - num2;

    } else if (level === "medium") {
        const ops = ["+", "-", "*", "/"];
        op = ops[Math.floor(Math.random() * ops.length)];
        if (op === "+") {
            num1 = randInt(5, 50); num2 = randInt(5, 50);
            question = num1 + " + " + num2; answer = num1 + num2;
        } else if (op === "-") {
            num1 = randInt(10, 50); num2 = randInt(5, 40);
            if (num1 < num2) { const t = num1; num1 = num2; num2 = t; }
            question = num1 + " - " + num2; answer = num1 - num2;
        } else if (op === "*") {
            num1 = randInt(2, 12); num2 = randInt(2, 12);
            question = num1 + " × " + num2; answer = num1 * num2;
        } else {
            answer = randInt(2, 15); const d = randInt(2, 12);
            question = (answer * d) + " ÷ " + d;
        }

    } else {
        const ops = ["+", "-", "*", "*", "*", "/"];
        op = ops[Math.floor(Math.random() * ops.length)];
        if (op === "+") {
            num1 = randInt(50, 200); num2 = randInt(50, 200);
            question = num1 + " + " + num2; answer = num1 + num2;
        } else if (op === "-") {
            num1 = randInt(50, 200); num2 = randInt(20, 150);
            question = num1 + " - " + num2; answer = num1 - num2;
        } else if (op === "*") {
            num1 = randInt(6, 25); num2 = randInt(6, 25);
            question = num1 + " × " + num2; answer = num1 * num2;
        } else {
            answer = randInt(5, 30); const d = randInt(3, 20);
            question = (answer * d) + " ÷ " + d;
        }
    }
    return { question, answer };
}

function generateWrongChoices(correct, level) {
    const wrongs = new Set();
    const range  = level === "easy" ? 8 : level === "medium" ? 20 : 55;
    while (wrongs.size < 3) {
        const delta = Math.floor(Math.random() * range) + 1;
        const sign  = Math.random() < 0.5 ? 1 : -1;
        const w     = correct + sign * delta;
        if (w !== correct) wrongs.add(w);
    }
    return [...wrongs];
}

async function getQuestion() {
    if (!gameActive) return;

    const level = document.getElementById("level").value;
    let q;

    try {
        const res = await fetch("http://localhost:3000/question?level=" + level);
        q = await res.json();
    } catch (e) {
        q = generateQuestionLocally(level);
    }

    currentAnswer = q.answer;

    const qBox = document.getElementById("question");
    qBox.style.animation = "none";
    void qBox.offsetWidth;
    qBox.style.animation = "";
    qBox.innerText = q.question;

    const wrongs     = generateWrongChoices(currentAnswer, level);
    const allChoices = [currentAnswer, ...wrongs].sort(function () { return Math.random() - 0.5; });

    const container  = document.getElementById("choices");
    container.innerHTML = "";
    allChoices.forEach(function (val) {
        const btn     = document.createElement("button");
        btn.className = "choice-btn";
        btn.innerText = val;
        btn.onclick   = function () { checkAnswer(val, btn); };
        container.appendChild(btn);
    });
}

// ────────────────────────────────────────────────────────────────
// CHECK ANSWER
// ────────────────────────────────────────────────────────────────
function checkAnswer(selected, btnEl) {
    if (!gameActive) return;

    document.querySelectorAll(".choice-btn").forEach(function (b) { b.disabled = true; });

    const popup = document.getElementById("popup");
    let   delay = 750;

    if (selected === currentAnswer) {
        streak++;
        comboProgress++;

        let pts = 1;
        if      (streak >= 10) pts = 4;
        else if (streak >= 5)  pts = 3;
        else if (streak >= 3)  pts = 2;
        score += pts;

        btnEl.classList.add("correct");
        const r = btnEl.getBoundingClientRect();
        spawnParticles(r.left + r.width / 2, r.top + r.height / 2, 8);

        if (comboProgress >= COMBO_THRESHOLD && comboProgress % COMBO_THRESHOLD === 0) {
            score += 3;
            delay  = 1300;
            setTimeout(showComboBanner, 150);
            popup.innerHTML = "";
        } else if (streak >= 5) {
            sfxStreak();
            popup.innerHTML  = "⚡ +" + pts + " pts — " + streak + " in a row!";
            popup.style.color = "#ffcc00";
        } else if (streak >= 3) {
            sfxStreak();
            popup.innerHTML  = "🔥 +" + pts + " pts — Streak x" + streak;
            popup.style.color = "#ff7c2a";
        } else {
            sfxCorrect();
            popup.innerHTML  = "✅ +" + pts + " pt" + (pts > 1 ? "s" : "");
            popup.style.color = "#00e5a0";
        }

    } else {
        streak = 0; comboProgress = 0;
        btnEl.classList.add("wrong");
        document.querySelectorAll(".choice-btn").forEach(function (b) {
            if (Number(b.innerText) === currentAnswer) b.classList.add("correct");
        });
        sfxWrong();
        popup.innerHTML  = "❌ Wrong! It was <strong>" + currentAnswer + "</strong>";
        popup.style.color = "#ff2d78";
    }

    document.getElementById("score").innerText = score;

    const cd = document.getElementById("combo-display");
    if (cd) {
        const prog = comboProgress % COMBO_THRESHOLD;
        cd.innerText = (prog === 0 && comboProgress > 0 ? COMBO_THRESHOLD : prog) + "/" + COMBO_THRESHOLD;
    }

    const sv = document.getElementById("score");
    sv.classList.remove("pop");
    void sv.offsetWidth;
    sv.classList.add("pop");

    setTimeout(function () {
        popup.innerHTML = "";
        document.querySelectorAll(".choice-btn").forEach(function (b) { b.disabled = false; });
        getQuestion();
    }, delay);
}

// ────────────────────────────────────────────────────────────────
// TIMER
// ────────────────────────────────────────────────────────────────
function getLevelTime() {
    const sel = document.getElementById("level");
    return sel ? (LEVEL_TIME[sel.value] || 300) : 300;
}

function startTimer() {
    clearInterval(timerInterval);
    timerTotal = getLevelTime();
    timeLeft   = timerTotal;
    updateTimerDisplay();

    timerInterval = setInterval(function () {
        timeLeft--;
        updateTimerDisplay();
        if (timeLeft <= 10 && timeLeft > 0) sfxTick();
        if (timeLeft <= 0) { clearInterval(timerInterval); endGame(); }
    }, 1000);
}

function formatTime(secs) {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return m + ":" + (s < 10 ? "0" : "") + s;
}

function updateTimerDisplay() {
    const el   = document.getElementById("time");
    const ring = document.getElementById("ring-fill");
    if (!el || !ring) return;

    el.innerText = formatTime(timeLeft);

    const fraction = timeLeft / timerTotal;
    ring.style.strokeDashoffset = RING_CIRC * (1 - fraction);
    ring.classList.remove("warning", "danger");
    if      (fraction <= 0.15) ring.classList.add("danger");
    else if (fraction <= 0.35) ring.classList.add("warning");
}

function onLevelChange() {
    if (!gameActive) return;
    streak = 0; comboProgress = 0;
    startTimer();
    getQuestion();
    const cd = document.getElementById("combo-display");
    if (cd) cd.innerText = "0/" + COMBO_THRESHOLD;
}

// ────────────────────────────────────────────────────────────────
// GAME OVER
// ────────────────────────────────────────────────────────────────
function endGame() {
    gameActive = false;
    clearInterval(timerInterval);
    sfxGameOver();
    saveScore();

    const overlay  = document.getElementById("gameover");
    document.getElementById("go-score").innerText  = score;
    document.getElementById("go-combos").innerText = comboCount;
    document.getElementById("go-emoji").innerText  = score >= 30 ? "🏆" : score >= 15 ? "🎉" : "😅";
    overlay.style.display = "flex";
}

function restartGame() {
    score = 0; streak = 0; comboProgress = 0; comboCount = 0;
    gameActive = true;

    document.getElementById("score").innerText        = 0;
    document.getElementById("gameover").style.display = "none";
    const cd = document.getElementById("combo-display");
    if (cd) cd.innerText = "0/" + COMBO_THRESHOLD;
    const banner = document.getElementById("combo-banner");
    if (banner) banner.classList.remove("combo-show");

    getQuestion();
    startTimer();
}

// ────────────────────────────────────────────────────────────────
// SAVE SCORE  (sends level + combos to server)
// ────────────────────────────────────────────────────────────────
async function saveScore() {
    const username = localStorage.getItem("user");
    if (!username) return;

    const level = document.getElementById("level") ? document.getElementById("level").value : "easy";

    try {
        await fetch("http://localhost:3000/score", {
            method:  "POST",
            headers: { "Content-Type": "application/json" },
            body:    JSON.stringify({ username, score, level, combos: comboCount })
        });
    } catch (e) { /* server offline */ }

    loadLeaderboard();
}

// ────────────────────────────────────────────────────────────────
// LEADERBOARD  (shows for the current level)
// ────────────────────────────────────────────────────────────────
async function loadLeaderboard() {
    const list = document.getElementById("leaderboard");
    if (!list) return;

    const level = document.getElementById("level") ? document.getElementById("level").value : "";

    try {
        const res  = await fetch("http://localhost:3000/leaderboard?level=" + level);
        const data = await res.json();

        list.innerHTML = "";
        const medals   = ["🥇", "🥈", "🥉"];

        data.forEach(function (player, i) {
            const li = document.createElement("li");
            li.innerHTML =
                "<span class='lb-rank'>"  + (medals[i] || (i + 1)) + "</span>" +
                "<span class='lb-name'>"  + escapeHTML(player.username) + "</span>" +
                "<span class='lb-score'>" + player.score + "</span>";
            list.appendChild(li);
        });
    } catch (e) { /* server offline */ }
}

function escapeHTML(str) {
    return String(str).replace(/[&<>"']/g, function (m) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m];
    });
}

// ────────────────────────────────────────────────────────────────
// INIT — game.html only
// ────────────────────────────────────────────────────────────────
if (window.location.pathname.includes("game.html") || window.location.pathname === "/game") {
    const username = localStorage.getItem("user");

    if (!username) {
        window.location.href = "index.html";
    } else {
        document.getElementById("user").innerText = username;
        const cd = document.getElementById("combo-display");
        if (cd) cd.innerText = "0/" + COMBO_THRESHOLD;

        gameActive = true;
        getQuestion();
        startTimer();
        loadLeaderboard();
    }
}
