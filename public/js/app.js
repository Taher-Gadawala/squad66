// app.js - starts the app, and draws the Today screen.
import * as store from "./store.js";
import { stillFigure } from "./figures.js";
import { fillPicture } from "./fill.js";
import { openFinish } from "./finish.js";
import { finishWorkout } from "./party.js";
import { countMinutes, newSession, sessionPlace, startPlayer } from "./player.js";
import { applyInUse, chooseLook, drawPrizes, loadPrizes } from "./prizes.js";
import { drawProgress, stampNewest } from "./progress.js";
import { drawSquad, getView, loadSquad, myTickets, openInvite, squadMessage } from "./squad.js";
import { setUpTestMode } from "./testmode.js";
import { api, byId, closeSheet, icon, openSheet, plural, safe, showScreen } from "./ui.js";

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
    focus: answers.get("focus"),
    pain: answers.get("pain"),
    stop: answers.get("stop"),
  });
  store.clearPlan();
  store.saveSession(null);
  showScreen("today");
  loadPlan();
  loadSquad();
  followJoinLink();
});

function changeAnswers() {
  // Select the answers they gave last time
  for (const [question, answer] of Object.entries(store.getProfile())) {
    if (setupForm.elements[question]) setupForm.elements[question].value = answer;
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
    store.savePlan(await api("/api/plan", {
      body: { ...store.getProfile(), recent: store.getRecent(), yesterday: store.yesterdaysFocus() },
    }));
  } catch (error) {
    planError = error.message;
  }
  loadingPlan = false;
  drawToday();
}

const backAfterBreak = () => !store.doneToday() && store.daysAway() > 1;

// One line that shows we used their answer to "What usually makes you stop?"
function stopLine(plan) {
  const view = getView();
  // After a break, no guilt: say what they still have, and start small
  if (backAfterBreak()) {
    const done = store.getCard().done;
    return `Good to see you again. ${done ? `Your ${plural(done, "stamp")} ${done === 1 ? "is" : "are"} still here, and today` : "Today"} can be short.`;
  }
  return {
    "I get bored": `You get bored, so today has ${plan.moves.length} different moves.`,
    "No time": plan.minutes > 5 ? "You're short on time, so the 5-minute version comes first." : "You're short on time, so this takes 5 minutes.",
    "I feel lazy": "Starting is the hard part, so do one easy move first. Then decide.",
    "I have no one to do it with": view ? `You wanted company, and ${view.name} is here.` : "You wanted company, so you can invite a friend right after this.",
  }[store.getProfile().stop];
}

function sourceNote(plan) {
  if (plan.source === "backup") return "Chosen from our own list, because Gemini wasn't available just now.";
  if (plan.swapped) return `Chosen by Gemini from our list. Our safety check changed ${plural(plan.swapped, "move")}.`;
  return "Chosen by Gemini from our list, then passed our safety check.";
}

function focusNote(plan) {
  if (plan.focusReason === "rest") return `You trained ${store.getProfile().focus.toLowerCase()} yesterday, so today is ${plan.focus.toLowerCase()}.`;
  if (plan.focusReason === "pain") return `We have no ${store.getProfile().focus.toLowerCase()} moves that are kind to sore ${store.getProfile().pain.toLowerCase()}, so today is full body.`;
  return "";
}

// The 5-minute version: the first few moves, once
function shortVersion(plan) {
  return { ...plan, rounds: 1, moves: plan.moves.slice(0, Math.floor(300 / (plan.work + plan.rest))) };
}

function startButtons(plan) {
  const session = store.getSession();
  if (session) {
    const { now, total } = sessionPlace(session);
    return `<button class="button" id="continue">Continue at move ${now} of ${total}</button>
      <button class="text-button" id="startAgain">Start from the beginning</button>`;
  }
  if (store.doneToday()) return `<button class="button quiet" id="start">Do it again</button>`;
  if ((store.getProfile().stop === "No time" || backAfterBreak()) && plan.minutes > 5) {
    return `<button class="button" id="startShort">Start 5 minutes</button>
      <button class="button quiet" id="start">Do all ${plan.minutes} minutes</button>`;
  }
  return `<button class="button" id="start">Start workout</button>`;
}

function restChoices(plan) {
  const now = store.getRest() ?? plan.rest;
  const choices = [...new Set([10, plan.rest, 40, 60])].sort((a, b) => a - b);
  return `<fieldset class="rest"><legend>Rest between moves</legend>${choices.map((seconds) => `
    <label><input type="radio" name="rest" value="${seconds}" ${seconds === now ? "checked" : ""}><span>${seconds} s</span></label>`).join("")}</fieldset>`;
}

function planTicket() {
  const plan = store.getPlan();
  if (loadingPlan) {
    return `<div class="big-ticket"><div class="stub loading"><h2>Printing today's ticket</h2><p>Choosing your moves. This takes a few seconds.</p><i></i></div></div>`;
  }
  if (!plan) {
    return `<div class="big-ticket"><div class="stub"><h2>No ticket yet</h2><p>${safe(planError || "Let's get one.")}</p>
      <button class="button" id="newPlan">Get my workout</button></div></div>`;
  }
  const rest = store.getRest() ?? plan.rest;
  return `
    <p class="stop-line">${safe(stopLine(plan))}</p>
    <div class="big-ticket">
      <div class="stub">
        <h2>${safe(plan.title)}</h2>
        <p>${safe(plan.why)}</p>
        <p class="facts"><span>${plan.focus}</span><span>${countMinutes(plan, rest)} min</span><span>${plural(plan.moves.length, "move")}</span>${plan.rounds > 1 ? `<span>${plan.rounds} rounds</span>` : ""}</p>
        ${focusNote(plan) ? `<p class="small">${focusNote(plan)}</p>` : ""}
        ${startButtons(plan)}
      </div>
      <div class="body">
        ${restChoices(plan)}
        <ol class="moves">${plan.moves.map((move) => `
          <li><details><summary><i data-figure="${move.id}"></i><span><b>${safe(move.name)}</b>${move.part}</span></summary>
            <ol>${move.steps.map((step) => `<li>${safe(step)}</li>`).join("")}</ol>
            <p>Easier: ${safe(move.easier)}</p></details></li>`).join("")}
        </ol>
        <p class="small">${sourceNote(plan)}</p>
      </div>
    </div>
    <div class="links">
      <button class="text-button" id="newPlan">Different workout</button>
      ${store.doneToday() ? "" : `<button class="text-button" id="logOther">I did something else</button>`}
      <button class="text-button" id="changeAnswers">Change my answers</button>
    </div>`;
}

function drawToday() {
  if (!store.getProfile()) return;
  const card = store.getCard();
  const done = store.doneToday();
  const view = getView();
  byId("today").innerHTML = `
    <div class="title-row">
      <h1>${card.finished ? "Card full" : done && card.done ? `Day ${card.done} done` : `Day ${card.done + 1}`}</h1>
      <button class="round" id="chooseLook" aria-label="Choose your look">${icon("look")}</button>
      <button class="ticket mini" data-go="prizes" aria-label="${plural(myTickets(), "ticket")}. Open the prize counter"><b>${myTickets()}</b></button>
    </div>
    ${card.round > 1 ? `<p class="soft">Round ${card.round}</p>` : ""}
    ${card.finished ? `<button class="button" id="openFinish">You did all 66. See your finish screen</button>` : ""}
    ${view ? `
      <button class="squad-strip" data-go="squad">
        ${fillPicture(view.trainedToday / view.members.length)}
        <span><b>${view.trainedToday} of ${view.members.length} in ${safe(view.name)} trained</b><span class="small">${squadMessage(view)}</span></span>
      </button>` : ""}
    ${planTicket()}`;
  byId("today").querySelectorAll("[data-figure]").forEach((place) => stillFigure(place, place.dataset.figure));
}

function start(plan) {
  const rest = store.getRest() ?? plan.rest;
  const askFirst = store.getProfile().stop === "I feel lazy";
  startPlayer(newSession(plan, rest, askFirst), finishWorkout);
}

const actions = {
  start: () => start(store.getPlan()),
  startShort: () => start(shortVersion(store.getPlan())),
  startAgain: () => start(store.getSession().plan),
  continue: () => startPlayer(store.getSession(), finishWorkout),
  newPlan: () => { store.saveSession(null); loadPlan(); },
  changeAnswers,
  chooseLook,
  openFinish,
  logOther,
};

byId("today").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.go) showScreen(button.dataset.go);
  else actions[button.id]?.();
});

byId("progress").addEventListener("click", (event) => {
  if (event.target.id === "seeFinish") openFinish();
});

byId("today").addEventListener("change", (event) => {
  if (event.target.name !== "rest") return;
  store.saveRest(Number(event.target.value));
  // Update the minutes without drawing the whole screen again
  byId("today").querySelector(".facts span:nth-child(2)").textContent = `${countMinutes(store.getPlan(), store.getRest())} min`;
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
    store.saveSession(null);
    finishWorkout(answers.get("title"), Number(answers.get("minutes")));
  });
}

// ---------- Start ----------
function drawAll() {
  applyInUse();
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
    openSheet("That invite didn't work", `<p>${safe(error.message)}</p><button class="button" data-close>OK</button>`);
  }
}

document.addEventListener("changed", () => {
  drawAll();
  // A new day has started while the app was open, so get the new workout
  if (store.getProfile() && !store.getPlan() && !planError) loadPlan();
});
// Coming back to the app after midnight
let lastDay = store.dayText();
document.addEventListener("visibilitychange", () => {
  if (document.hidden || store.dayText() === lastDay) return;
  lastDay = store.dayText();
  planError = "";
  document.dispatchEvent(new Event("changed"));
  loadSquad();
});
document.addEventListener("screen", (event) => {
  if (event.detail === "squad" || event.detail === "prizes") loadSquad();
  if (event.detail === "progress") stampNewest();
});
document.querySelectorAll("#tabs button").forEach((button) => {
  button.addEventListener("click", () => showScreen(button.dataset.screen));
});

drawAll();
loadPrizes();
setUpTestMode();
if (store.getProfile()) {
  showScreen("today");
  if (!store.getPlan()) loadPlan();
  loadSquad();
  followJoinLink();
} else {
  if (joinCode) byId("setupIntro").textContent = "A friend invited you. Answer these first, then you can join them.";
  showScreen("setup");
}
