// progress.js - the 66 ticket stubs, and your last 7 days.
import * as store from "./store.js";
import { byId, plural, safe, stamp } from "./ui.js";

const GOAL = 66;
let shown = null; // how many stamps were on the page last time, so only a new one gets animated

export function drawProgress() {
  const workouts = store.getWorkouts();
  const inUse = store.getInUse();
  const mark = stamp(inUse);

  const stubs = Array.from({ length: GOAL }, (_, i) => {
    const done = i < workouts.length;
    return `<li class="${done ? "done" : ""}" style="--tilt:${(i * 37) % 25 - 12}deg"><span>${i + 1}</span>${done ? mark : ""}</li>`;
  }).join("");

  // The last 7 days, oldest first
  const week = [6, 5, 4, 3, 2, 1, 0].map((ago) => {
    const day = store.daysAgo(ago);
    const found = workouts.find((w) => w.day === day);
    const name = new Date(`${day}T12:00`).toLocaleDateString("en-IN", { weekday: "short" });
    return { name: ago === 0 ? "Today" : name, minutes: found ? found.minutes : 0 };
  });
  const most = Math.max(20, ...week.map((d) => d.minutes));
  const total = week.reduce((sum, d) => sum + d.minutes, 0);

  byId("progress").innerHTML = `
    <h1>${plural(workouts.length, "day")} stamped</h1>
    <p class="soft">Miss a day? Your stamps stay. Just get the next one.</p>
    <ol class="stubs" aria-label="${workouts.length} of ${GOAL} days stamped">${stubs}</ol>
    <h2>${total} min in the last 7 days</h2>
    <div class="sheet-paper week">${week.map((d) => `
      <div><span>${d.minutes || ""}</span><i class="${d.minutes ? "" : "none"}" style="--fill:${d.minutes / most}"></i><small>${d.name}</small></div>`).join("")}</div>
    ${workouts.length ? `<h2>Your workouts</h2>
      <ul class="sheet-paper receipt log">${workouts.slice(-10).reverse().map((w) => `
        <li><b>${safe(w.title)}</b><span>${new Date(`${w.day}T12:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}, ${w.minutes} min</span></li>`).join("")}</ul>` : ""}
    <p class="small soft">66 days was the average time to build a habit in one study. Yours may be shorter or longer.</p>`;
}

// Called when the Progress screen opens: the newest stamp lands with a thump
export function stampNewest() {
  const count = store.getWorkouts().length;
  const newest = byId("progress").querySelectorAll(".done")[count - 1];
  if (newest && (shown === null ? store.doneToday() : count > shown)) newest.classList.add("fresh");
  shown = count;
}
