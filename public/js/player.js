// player.js - the full screen workout timer.
import { byId, icon, openSheet, closeSheet } from "./ui.js";

const player = byId("player");
const liquid = player.querySelector(".liquid");

let steps = [];        // everything that will happen, in order
let index = 0;         // which step we are on
let left = 0;          // milliseconds left in this step
let endsAt = 0;        // the clock time when this step ends
let paused = false;
let worked = 0;        // milliseconds of real exercise so far
let ticker = null;
let onFinish = null;
let wakeLock = null;
let sound = null;

// Turn a plan into a simple list: get ready, work, rest, work, rest, ...
export function buildSteps(plan) {
  const list = [{ type: "ready", seconds: 5, move: plan.moves[0] }];
  for (let round = 1; round <= plan.rounds; round++) {
    plan.moves.forEach((move, i) => {
      list.push({ type: "work", seconds: plan.work, move, round });
      const next = plan.moves[i + 1] || (round < plan.rounds ? plan.moves[0] : null);
      if (next) list.push({ type: "rest", seconds: plan.rest, move: next });
    });
  }
  return list;
}

export function startPlayer(plan, finished) {
  steps = buildSteps(plan);
  steps.rounds = plan.rounds;
  onFinish = finished;
  worked = 0;
  byId("segments").innerHTML = steps.filter((s) => s.type === "work").map(() => "<i></i>").join("");
  player.hidden = false;
  byId("app").inert = true;
  sound = window.AudioContext ? new AudioContext() : null;
  // Keep the phone screen on. Not every browser can do this, and that is fine.
  navigator.wakeLock?.request("screen").then((lock) => (wakeLock = lock)).catch(() => {});
  goTo(0);
  ticker = setInterval(tick, 100);
  byId("playerPause").focus({ preventScroll: true });
}

function goTo(newIndex) {
  index = newIndex;
  if (index >= steps.length) return finish();
  left = steps[index].seconds * 1000;
  setPaused(false);
  drawStep();
  drawTime();
}

// We compare with the real clock instead of counting ticks,
// because phones slow down timers when the screen is busy.
function tick() {
  if (paused) return;
  const before = left;
  left = Math.max(0, endsAt - Date.now());
  if (steps[index].type === "work") worked += before - left;
  const second = Math.ceil(left / 1000);
  if (second !== Math.ceil(before / 1000) && second <= 3) beep(second === 0 ? 880 : 520);
  drawTime();
  if (left === 0) goTo(index + 1);
}

function setPaused(value) {
  paused = value;
  if (!paused) endsAt = Date.now() + left;
  player.classList.toggle("paused", paused);
  byId("playerPause").innerHTML = icon(paused ? "play" : "pause");
  byId("playerPause").setAttribute("aria-label", paused ? "Continue" : "Pause");
}

function drawStep() {
  const { type, move, round } = steps[index];
  const next = steps.slice(index + 1).find((s) => s.type === "work");
  player.dataset.type = type;
  byId("playerPhase").textContent = {
    ready: "Get ready",
    rest: "Rest. Next up:",
    work: steps.rounds > 1 ? `Round ${round} of ${steps.rounds}` : "Go",
  }[type];
  byId("playerName").textContent = move.name;
  byId("playerHow").textContent = move.how;
  byId("playerEasier").textContent = "Show an easier way";
  byId("playerNext").textContent = type === "work" ? (next ? `Next: ${next.move.name}` : "Last one") : "";

  // Story-style bars at the top: one per exercise
  const done = steps.slice(0, index).filter((s) => s.type === "work").length;
  [...byId("segments").children].forEach((bar, i) => {
    bar.style.setProperty("--fill", i < done ? 1 : 0);
  });
}

function drawTime() {
  const { type, seconds } = steps[index];
  const part = 1 - left / (seconds * 1000); // 0 at the start, 1 at the end
  byId("playerTime").textContent = Math.ceil(left / 1000);
  // The liquid rises while you work and drains while you rest
  liquid.style.setProperty("--fill", type === "work" ? part : type === "rest" ? 1 - part : 0);
  if (type === "work") {
    const done = steps.slice(0, index).filter((s) => s.type === "work").length;
    byId("segments").children[done].style.setProperty("--fill", part);
  }
}

function beep(pitch) {
  if (!sound) return;
  const tone = sound.createOscillator();
  const volume = sound.createGain();
  tone.frequency.value = pitch;
  volume.gain.setValueAtTime(0.15, sound.currentTime);
  volume.gain.exponentialRampToValueAtTime(0.001, sound.currentTime + 0.25);
  tone.connect(volume).connect(sound.destination);
  tone.start();
  tone.stop(sound.currentTime + 0.25);
}

function close() {
  clearInterval(ticker);
  player.hidden = true;
  byId("app").inert = false;
  wakeLock?.release();
  wakeLock = null;
  sound?.close();
  sound = null;
}

function finish() {
  close();
  onFinish(Math.max(1, Math.round(worked / 60000)));
}

byId("playerPause").addEventListener("click", () => setPaused(!paused));
byId("playerSkip").addEventListener("click", () => goTo(index + 1));
byId("playerEasier").addEventListener("click", () => {
  byId("playerHow").textContent = steps[index].move.easier;
  byId("playerEasier").textContent = "That's the easier way";
});
byId("playerClose").addEventListener("click", () => {
  setPaused(true);
  const sheet = openSheet("Stop this workout?", `
    <p class="soft">It won't be saved if you stop now.</p>
    <button class="button" data-close>Keep going</button>
    <button class="button quiet" id="stopNow">Stop</button>`);
  sheet.querySelector("#stopNow").addEventListener("click", () => {
    closeSheet();
    close();
  });
});
