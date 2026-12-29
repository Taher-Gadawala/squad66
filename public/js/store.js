// store.js - everything saved on this phone.
// localStorage only holds text, so JSON turns our lists and objects into text and back.

// Test mode (?test in the link) saves under different names, so it never touches your real card
export const TESTING = new URLSearchParams(location.search).has("test");
const PREFIX = TESTING ? "test:" : "";

function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + key)) ?? fallback;
  } catch {
    return fallback; // storage is blocked or the text is broken
  }
}

function write(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Storage is full or blocked. The app still works until the page is closed.
  }
}

// ---------- Dates ----------
// Dates are saved like "2026-12-28", in the user's own time zone
const asText = (date) => date.toLocaleDateString("en-CA");

export function daysAgo(count) {
  const date = new Date();
  // Test mode can move "today" forward. Normally testDays is not there, so this adds 0
  date.setDate(date.getDate() - count + (TESTING ? read("testDays", 0) : 0));
  return asText(date);
}

export const dayText = () => daysAgo(0);

// ---------- Setup answers ----------
export function getProfile() {
  const profile = read("profile", null);
  // Answers from an older version are missing the newer questions, so ask again
  return profile?.stop && profile?.focus ? profile : null;
}
export const saveProfile = (profile) => write("profile", profile);

// ---------- Workouts done ----------
// A list with one item per day: { day: "2026-12-28", title: "Easy start", minutes: 10, focus: "Legs" }
export function getWorkouts() {
  const saved = read("workouts", null);
  if (saved) return saved;
  // The first version of the app only saved dates, so turn those into workouts
  return read("daysDone", []).map((day) => ({ day, title: "Workout", minutes: 10 }));
}

export const doneToday = () => getWorkouts().some((w) => w.day === dayText());
export const yesterdaysFocus = () => getWorkouts().find((w) => w.day === daysAgo(1))?.focus;

// How many days since the last workout. 1 means yesterday, 3 means two days were missed
export function daysAway() {
  const last = getWorkouts().at(-1);
  return last ? Math.round((new Date(`${dayText()}T12:00`) - new Date(`${last.day}T12:00`)) / 86400000) : 0;
}

// Returns true if this was the first workout today
export function addWorkout(title, minutes, focus) {
  if (doneToday()) return false;
  write("workouts", [...getWorkouts(), { day: dayText(), title, minutes, focus }]);
  return true;
}

// The longest run of days in a row
export function bestStreak() {
  let best = 0, run = 0, before = null;
  for (const { day } of getWorkouts()) {
    // Noon keeps this right even when the clocks change
    const gap = before && Math.round((new Date(`${day}T12:00`) - new Date(`${before}T12:00`)) / 86400000);
    run = gap === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    before = day;
  }
  return best;
}

// ---------- Cards: 66 days each ----------
// Round 1 is workouts 1 to 66, round 2 is workouts 67 to 132, and so on.
// We only save which round you are on. The workouts themselves are never deleted.
const GOAL = 66;

export const getCardWorkouts = (round) => getWorkouts().slice((round - 1) * GOAL, round * GOAL);

export function getCard() {
  const round = read("round", 1);
  const done = getCardWorkouts(round).length;
  return { round, done, finished: done >= GOAL };
}

export function startNextRound() {
  if (getCard().finished) write("round", getCard().round + 1);
}

// ---------- Today's plan ----------
// Kept until tomorrow, so we do not ask Gemini again every time the app opens
export function getPlan() {
  const plan = read("plan", null);
  return plan?.day === dayText() && plan.moves[0].id ? plan : null;
}

export function savePlan(plan) {
  write("plan", { ...plan, day: dayText() });
  // Remember these exercises, so the next workout can be different
  write("recent", plan.moves.map((move) => move.id));
}

export const clearPlan = () => write("plan", null);
export const getRecent = () => read("recent", []);

// Seconds of rest the user picked, or null for "what the plan says"
export const getRest = () => read("rest", null);
export const saveRest = (seconds) => write("rest", seconds);

// ---------- A workout you left in the middle ----------
export function getSession() {
  const session = read("session", null);
  return session?.day === dayText() ? session : null;
}
export const saveSession = (session) => write("session", session && { ...session, day: dayText() });

// ---------- Squad ----------
// { code, secret } for a real squad.
// { demo: true, claims: [], cheers: [], given: [] } for the demo, so a refresh keeps what you tapped.
export const getSquad = () => read("squad", null);
export const saveSquad = (squad) => write("squad", squad);

// ---------- Tickets and prizes ----------
// Prizes bought on this phone: [{ id: "stamp-star", cost: 15 }]
const getBought = () => read("bought", []);
export const addBought = (prize) => write("bought", [...getBought(), { id: prize.id, cost: prize.cost }]);

export function owns(id) {
  return [...getBought(), ...(getSquad()?.claims || [])].some((prize) => prize.id === id);
}

// Tickets when you are not in a squad. In a squad, the server counts them.
export function soloTickets() {
  const spent = getBought().reduce((sum, prize) => sum + prize.cost, 0);
  return Math.max(0, getWorkouts().length * 10 - spent) + (TESTING ? read("testTickets", 0) : 0);
}

// ---------- How the app looks ----------
// Lime is the Round 2 theme and the one everyone starts with. The secret look has to be unlocked.
export const FREE_LOOKS = ["look-lime", "look-water", "look-gola", "look-arcade"];

// What is switched on: { look: "look-lime", stamp: "stamp-star", paper: "paper-mint" }
export function getInUse() {
  const saved = read("inUse", {});
  const allowed = (id) => id && (FREE_LOOKS.includes(id) || owns(id)); // demo prizes stop when you leave the demo
  return {
    look: allowed(saved.look) ? saved.look : "look-lime",
    stamp: allowed(saved.stamp) ? saved.stamp : null,
    paper: allowed(saved.paper) ? saved.paper : null,
  };
}

// Switch something on. If it was already on, go back to normal.
export function toggleInUse(id) {
  const kind = id.split("-")[0]; // "stamp-star" belongs to "stamp"
  const inUse = getInUse();
  inUse[kind] = inUse[kind] === id ? null : id;
  write("inUse", inUse);
}

// ---------- Test mode only ----------
export const moveDays = (count) => write("testDays", read("testDays", 0) + count);
export const addTestTickets = (count) => write("testTickets", read("testTickets", 0) + count);

// Fill the card with pretend workouts, ending yesterday. Two gaps make the streak look real.
export function fakeWorkouts(count) {
  const focus = ["Full body", "Legs", "Core", "Upper body"];
  const list = Array.from({ length: count }, (_, i) => {
    const gap = i < 12 ? 2 : i < 30 ? 1 : 0;
    return { day: daysAgo(count - i + gap), title: "Home workout", minutes: 5 + (i * 7) % 16, focus: focus[i % 4] };
  });
  write("workouts", list);
  write("round", 1);
  write("session", null);
}

export function clearTest() {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith("test:")) localStorage.removeItem(key);
  }
}
