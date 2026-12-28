// store.js - everything saved on this phone.
// localStorage only holds text, so JSON turns our lists and objects into text and back.

function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback; // storage is blocked or the text is broken
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage is full or blocked. The app still works until the page is closed.
  }
}

// ---------- Dates ----------
// Dates are saved like "2026-12-28", in the user's own time zone
export function dayText(date = new Date()) {
  return date.toLocaleDateString("en-CA");
}

export function daysAgo(count) {
  const date = new Date();
  date.setDate(date.getDate() - count);
  return dayText(date);
}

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

// Returns true if this was the first workout today
export function addWorkout(title, minutes, focus) {
  if (doneToday()) return false;
  write("workouts", [...getWorkouts(), { day: dayText(), title, minutes, focus }]);
  return true;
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
  return Math.max(0, getWorkouts().length * 10 - spent);
}

// ---------- How the app looks ----------
// Water, light and arcade are free. The secret look has to be unlocked.
export const FREE_LOOKS = ["look-water", "look-light", "look-arcade"];

// What is switched on: { look: "look-water", stamp: "stamp-star", paper: "paper-mint" }
export function getInUse() {
  const saved = read("inUse", {});
  const allowed = (id) => id && (FREE_LOOKS.includes(id) || owns(id)); // demo prizes stop when you leave the demo
  return {
    look: allowed(saved.look) ? saved.look : "look-water",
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
