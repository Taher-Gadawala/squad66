// app.js - starts the app, and draws the Today and Progress screens.
import * as store from "./store.js";
import { api, byId, changed, closeSheet, icon, openSheet, plural, safe, showScreen } from "./ui.js";
import { startPlayer } from "./player.js";
import { burst, drawPrizes, drawSquad, getView, loadSquad, myTickets, openInvite, squadMessage } from "./squad.js";

const GOAL = 66;
const setupForm = byId("setupForm");
let loadingPlan = false;
let planError = "";
let joinCode = new URLSearchParams(location.search).get("join"); // from a friend's link

// ---------- Setup questions ----------
setupForm.addEventListener("submit", (event) => {
  event.preventDefault(); // a form normally reloads the page
  const answers = new FormData(setupForm);
  store.saveProfile({
    minutes: Number(answers.get("minutes")),
    level: answers.get("level"),
    equipment: answers.get("equipment"),
    pain: answers.get("pain"),
  });
  store.clearPlan();
  showScreen("today");
  loadPlan();
  followJoinLink();
});

function changeAnswers() {
  // Select the answers they gave last time
  for (const [question, answer] of Object.entries(store.getProfile())) {
    setupForm.elements[question].value = answer;
  }
  showScreen("setup");
}

// ---------- Today's plan ----------
async function loadPlan() {
  if (loadingPlan) return;
  loadingPlan = true;
  planError = "";
  drawToday();
  try {
    store.savePlan(await api("/api/plan", { body: { ...store.getProfile(), recent: store.getRecent() } }));
  } catch (error) {
    planError = error.message;
  }
  loadingPlan = false;
  drawToday();
}

function sourceNote(plan) {
  if (plan.source === "backup") return "From our own list, because Gemini wasn't available just now.";
  if (plan.swapped) return `Chosen by Gemini. Our safety check swapped ${plural(plan.swapped, "move")}.`;
  return "Chosen by Gemini, then passed our safety check.";
}

function planCard() {
  const plan = store.getPlan();
  if (loadingPlan) {
    return `<div class="glass card loading"><div class="tank small-tank"><div class="liquid"></div></div>
      <h2>Choosing your moves</h2><p class="soft">This takes a few seconds.</p></div>`;
  }
  if (!plan) {
    return `<div class="glass card"><h2>No workout yet</h2><p class="soft">${safe(planError || "Let's get one.")}</p>
      <button class="button" id="newPlan">Get my workout</button></div>`;
  }
  const done = store.doneToday();
  return `
    <div class="glass card">
      <h2 class="plan-title">${safe(plan.title)}</h2>
      <p class="soft">${safe(plan.why)}</p>
      <p class="facts"><span>${plan.minutes} min</span><span>${plural(plan.moves.length, "move")}</span><span>${plural(plan.rounds, "round")}</span></p>
      <button class="button ${done ? "quiet" : ""}" id="start">${done ? "Do it again" : "Start workout"}</button>
      <ol class="moves">${plan.moves.map((move) => `
        <li><details><summary>${safe(move.name)}</summary><p>${safe(move.how)} <span class="soft">Easier: ${safe(move.easier)}</span></p></details></li>`).join("")}
      </ol>
      <p class="small soft">${sourceNote(plan)}</p>
    </div>
    <div class="links">
      <button class="text-button" id="newPlan">Different workout</button>
      ${done ? "" : `<button class="text-button" id="logOther">I did something else</button>`}
      <button class="text-button" id="changeAnswers">Change my answers</button>
    </div>`;
}

function drawToday() {
  const count = store.getWorkouts().length;
  const done = store.doneToday();
  const view = getView();
  const day = Math.min(GOAL, done ? count : count + 1);
  byId("today").innerHTML = `
    <div class="title-row">
      <h1>${done ? `Day ${day} done` : `Day ${day}`}</h1>
      <button class="ticket mini" data-go="prizes" aria-label="${plural(myTickets(), "ticket")}. Open the prize counter"><b>${myTickets()}</b></button>
    </div>
    ${view ? `
      <button class="glass squad-strip" data-go="squad">
        <span class="tank tiny" style="--fill:${view.trainedToday / view.members.length}"><span class="liquid"></span></span>
        <span><b>${view.trainedToday} of ${view.members.length} in ${safe(view.name)}</b><span class="small soft">${squadMessage(view)}</span></span>
      </button>` : ""}
    ${planCard()}`;
}

byId("today").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.id === "start") startPlayer(store.getPlan(), (minutes) => finishWorkout(store.getPlan()?.title || "Workout", minutes));
  if (button.id === "newPlan") loadPlan();
  if (button.id === "changeAnswers") changeAnswers();
  if (button.id === "logOther") logOther();
  if (button.dataset.go) showScreen(button.dataset.go);
});

// ---------- Logging a walk, a run or a game ----------
function logOther() {
  const chips = (name, list, unit = "") => list.map((value, i) =>
    `<label><input type="radio" name="${name}" value="${value}" ${i === 0 ? "checked" : ""}><span>${value}${unit}</span></label>`).join("");
  const sheet = openSheet("What did you do?", `
    <form>
      <fieldset><legend>Activity</legend>${chips("title", ["Walk", "Run", "Cycling", "Yoga", "Sport", "Gym session", "Dance"])}</fieldset>
      <fieldset><legend>For how long?</legend>${chips("minutes", [10, 20, 30, 45, 60], " min")}</fieldset>
      <button class="button">Log it</button>
    </form>`);
  sheet.querySelector("form").addEventListener("submit", (event) => {
    event.preventDefault();
    const answers = new FormData(event.target);
    closeSheet();
    finishWorkout(answers.get("title"), Number(answers.get("minutes")));
  });
}

// ---------- After a workout ----------
async function finishWorkout(title, minutes) {
  const first = store.addWorkout(title, minutes);
  const party = byId("party");
  const count = store.getWorkouts().length;
  party.innerHTML = `
    <div class="liquid"></div>
    <div class="party-text">
      <h1 tabindex="-1">${first ? `Day ${count} done` : "Extra one done"}</h1>
      ${first ? `<div class="ticket"><b>+10</b><span>tickets</span></div>` : `<p>One workout a day counts, so this one was just for you.</p>`}
      <p id="partySquad"></p>
      <button class="button" id="partyMain">${store.getSquad() ? "See your squad" : "Bring a friend in"}</button>
      <button class="text-button" id="partyClose">Back to Today</button>
    </div>`;
  party.hidden = false;
  byId("app").inert = true;
  party.querySelector("h1").focus({ preventScroll: true });
  party.style.setProperty("--fill", 0);
  requestAnimationFrame(() => requestAnimationFrame(() => party.style.setProperty("--fill", 0.92)));
  if (first) setTimeout(() => burst(party.querySelector(".ticket")), 700);

  const close = (screen) => {
    party.hidden = true;
    byId("app").inert = false;
    changed();
    showScreen(screen);
  };
  byId("partyMain").addEventListener("click", () => close("squad"));
  byId("partyClose").addEventListener("click", () => close("today"));

  await loadSquad(); // tells the squad about it
  const view = getView();
  if (view && byId("partySquad")) {
    byId("partySquad").textContent = `${view.trainedToday} of ${view.members.length} in ${view.name} trained today. ${squadMessage(view)}`;
  }
}

// ---------- Progress ----------
function drawProgress() {
  const workouts = store.getWorkouts();
  const drops = Array.from({ length: GOAL }, (_, i) =>
    `<i class="${i < workouts.length ? "full" : ""} ${i === workouts.length - 1 ? "last" : ""}"></i>`).join("");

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
    <h1>${plural(workouts.length, "day")} of ${GOAL}</h1>
    <p class="soft">Miss a day? Your drops stay. Just add the next one.</p>
    <div class="glass card"><div class="drops" role="img" aria-label="${workouts.length} of ${GOAL} days done">${drops}</div></div>
    <h2>${total} min in the last 7 days</h2>
    <div class="glass card week">${week.map((d) => `
      <div><span>${d.minutes || ""}</span><i style="--fill:${d.minutes / most}"></i><small>${d.name}</small></div>`).join("")}</div>
    ${workouts.length ? `<h2>Your workouts</h2>
      <ul class="glass log">${workouts.slice(-10).reverse().map((w) => `
        <li><b>${safe(w.title)}</b><span class="soft">${new Date(`${w.day}T12:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}, ${w.minutes} min</span></li>`).join("")}</ul>` : ""}
    <p class="small soft">66 days is the average time to build a habit in one study. Yours may be shorter or longer.</p>`;
}

// ---------- Start ----------
function drawAll() {
  drawToday();
  drawSquad();
  drawPrizes();
  drawProgress();
}

async function followJoinLink() {
  if (!joinCode) return;
  const code = joinCode;
  joinCode = null;
  history.replaceState(null, "", "/"); // so a refresh does not ask again
  try {
    await openInvite(code);
  } catch (error) {
    openSheet("That invite didn't work", `<p class="soft">${safe(error.message)}</p><button class="button" data-close>OK</button>`);
  }
}

document.addEventListener("changed", drawAll);
document.addEventListener("screen", (event) => {
  if (event.detail === "squad" || event.detail === "prizes") loadSquad();
});
document.querySelectorAll("#tabs button").forEach((button) => {
  button.addEventListener("click", () => showScreen(button.dataset.screen));
});

drawAll();
if (store.getProfile()) {
  showScreen("today");
  if (!store.getPlan()) loadPlan();
  loadSquad();
  followJoinLink();
} else {
  if (joinCode) byId("setupIntro").textContent = "A friend invited you. Answer these first, then you can join them.";
  showScreen("setup");
}
