// finish.js - the screen you get when a 66-day card is full, and starting the next one.
import * as store from "./store.js";
import { fillPicture, setFill } from "./fill.js";
import { byId, changed, plural, safe, showScreen } from "./ui.js";
import { getView, startSquad } from "./squad.js";

const GOAL = 66;

// What we say about the road trip depends on the squad
function megaText() {
  const view = getView();
  if (!view) return { won: false, text: "Finish the next round with a squad to win the MEGA prize: a road trip together." };
  if (view.squadDays >= GOAL) return { won: true, text: `${view.name} finished 66 squad days. Pick a date and go somewhere together.` };
  return { won: false, text: `${view.name} has ${view.squadDays} of 66 squad days. The road trip unlocks at 66.` };
}

export function openFinish() {
  const { round } = store.getCard();
  const cardWorkouts = store.getCardWorkouts(round);
  const minutes = cardWorkouts.reduce((sum, w) => sum + w.minutes, 0);
  const mega = megaText();
  const finish = byId("finish");
  finish.innerHTML = `
    <div class="finish-picture">${fillPicture(0)}</div>
    <h1 tabindex="-1">66 days. All stamped.</h1>
    <dl class="numbers">
      <div><dt>Workouts</dt><dd>${store.getWorkouts().length}</dd></div>
      <div><dt>Best streak</dt><dd>${plural(store.bestStreak(), "day")}</dd></div>
      <div><dt>Minutes</dt><dd>${minutes}</dd></div>
    </dl>
    <div class="mega ${mega.won ? "won" : ""}"><b>${mega.won ? "MEGA prize unlocked: squad road trip" : "MEGA prize: squad road trip"}</b><p>${safe(mega.text)}</p></div>
    <button class="button" id="nextRound">Start Round ${round + 1}</button>
    <p class="small soft">You keep this card, your tickets and your squad.</p>
    ${getView() ? "" : `<button class="text-button" id="finishSquad">Start a squad first</button>`}
    <button class="text-button" id="finishClose">Not now</button>`;
  finish.hidden = false;
  byId("app").inert = true;
  finish.scrollTop = 0;
  finish.querySelector("h1").focus({ preventScroll: true });
  setTimeout(() => setFill(finish, 1), 80);

  byId("nextRound").addEventListener("click", () => {
    store.startNextRound();
    close("progress");
  });
  byId("finishSquad")?.addEventListener("click", () => {
    close("squad");
    startSquad();
  });
  byId("finishClose").addEventListener("click", () => close("today"));
}

function close(screen) {
  byId("finish").hidden = true;
  byId("finish").innerHTML = "";
  byId("app").inert = false;
  changed();
  showScreen(screen);
}
