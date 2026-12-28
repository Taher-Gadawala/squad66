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
export const getProfile = () => read("profile", null);
export const saveProfile = (profile) => write("profile", profile);

// ---------- Workouts done ----------
// A list with one item per day: { day: "2026-12-28", title: "Easy start", minutes: 10 }
export function getWorkouts() {
  const saved = read("workouts", null);
  if (saved) return saved;
  // The first version of the app only saved dates, so turn those into workouts
  return read("daysDone", []).map((day) => ({ day, title: "Workout", minutes: 10 }));
}

export const doneToday = () => getWorkouts().some((w) => w.day === dayText());

// Returns true if this was the first workout today
export function addWorkout(title, minutes) {
  if (doneToday()) return false;
  write("workouts", [...getWorkouts(), { day: dayText(), title, minutes }]);
  return true;
}

// Tickets when you are not in a squad. In a squad, the server counts them.
export const soloTickets = () => getWorkouts().length * 10;

// ---------- Today's plan ----------
// Kept until tomorrow, so we do not ask Gemini again every time the app opens
export function getPlan() {
  const plan = read("plan", null);
  return plan && plan.day === dayText() ? plan : null;
}

export function savePlan(plan) {
  write("plan", { ...plan, day: dayText() });
  // Remember the latest exercises, so tomorrow can be different
  const names = plan.moves.map((move) => move.name);
  write("recent", [...names, ...read("recent", [])].slice(0, 10));
}

export const clearPlan = () => write("plan", null);
export const getRecent = () => read("recent", []);

// ---------- Squad ----------
// { code, secret } for a real squad.
// { demo: true, claims: [], cheers: [], given: [] } for the demo, so a refresh keeps what you tapped.
export const getSquad = () => read("squad", null);
export const saveSquad = (squad) => write("squad", squad);
