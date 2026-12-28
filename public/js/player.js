// player.js - the guided workout. One exercise at a time, with a timer.
import * as store from "./store.js";
import { playFigure, stopFigure } from "./figures.js";
import { fillPicture, setFill } from "./fill.js";
import { byId, changed, icon, toast } from "./ui.js";

const player = byId("player");

// Everything about the workout that is running. We save it, so you can leave and come back.
// { plan, rest, index, left, worked, askFirst }
let session = null;
let steps = [];      // everything that will happen, in order
let endsAt = 0;      // the clock time when this step ends
let paused = false;
let ticker = null;
let onFinish = null;
let wakeLock = null;
let sound = null;

// Turn a plan into a simple list: get ready, work, rest, work, rest, ...
export function buildSteps(plan, rest) {
  const list = [{ type: "ready", seconds: 5, move: plan.moves[0] }];
  for (let round = 1; round <= plan.rounds; round++) {
    plan.moves.forEach((move, i) => {
      list.push({ type: "work", seconds: plan.work, move, round });
      const next = plan.moves[i + 1] || (round < plan.rounds ? plan.moves[0] : null);
      if (next) list.push({ type: "rest", seconds: rest, move: next });
    });
  }
  return list;
}

export const countMinutes = (plan, rest) =>
  Math.round(buildSteps(plan, rest).reduce((sum, step) => sum + step.seconds, 0) / 60);

export const newSession = (plan, rest, askFirst) => ({ plan, rest, askFirst, index: 0, left: null, worked: 0 });

// How far along a saved workout is, for the Today screen
export function sessionPlace(saved) {
  const all = buildSteps(saved.plan, saved.rest);
  const isWork = (step) => step.type === "work";
  return { now: Math.max(1, all.slice(0, saved.index + 1).filter(isWork).length), total: all.filter(isWork).length };
}

export function startPlayer(newOne, finished) {
  session = newOne;
  onFinish = finished;
  steps = buildSteps(session.plan, session.rest);
  byId("segments").innerHTML = steps.filter((s) => s.type === "work").map(() => "<i></i>").join("");
  byId("playerPicture").innerHTML = fillPicture(0);
  byId("playerAsk").hidden = true;
  player.hidden = false;
  byId("app").inert = true;
  sound = window.AudioContext ? new AudioContext() : null;
  // Keep the phone screen on. Not every browser can do this, and that is fine.
  navigator.wakeLock?.request("screen").then((lock) => (wakeLock = lock)).catch(() => {});
  goTo(session.index, session.left);
  ticker = setInterval(tick, 100);
  byId("playerPause").focus({ preventScroll: true });
}

// Move to a step. left is only given when we continue a saved workout.
function goTo(index, left = null) {
  if (index >= steps.length) return finish();
  session.index = index;
  session.left = left ?? steps[index].seconds * 1000;
  setPaused(false);
  drawStep();
  drawTime();
  store.saveSession(session);
}

function next() {
  // "I feel lazy": after the first exercise, ask instead of just going on
  const firstDone = steps[session.index].type === "work" && session.index === 1;
  if (session.askFirst && firstDone) return ask();
  goTo(session.index + 1);
}

function back() {
  const before = steps.slice(0, session.index).findLastIndex((step) => step.type === "work");
  goTo(Math.max(0, before));
}

// We compare with the real clock instead of counting ticks,
// because phones slow down timers when they are busy.
function tick() {
  if (paused) return;
  const before = session.left;
  session.left = Math.max(0, endsAt - Date.now());
  if (steps[session.index].type === "work") session.worked += Math.min(1000, before - session.left);
  const second = Math.ceil(session.left / 1000);
  if (second !== Math.ceil(before / 1000) && second <= 3) beep(second === 0 ? 880 : 520);
  drawTime();
  if (session.left === 0) next();
}

function setPaused(value) {
  paused = value;
  if (!paused) endsAt = Date.now() + session.left;
  player.classList.toggle("paused", paused);
  byId("playerPause").innerHTML = icon(paused ? "play" : "pause");
  byId("playerPause").setAttribute("aria-label", paused ? "Continue" : "Pause");
  if (paused) store.saveSession(session);
}

// ---------- Drawing ----------
function drawStep() {
  const { type, move, round } = steps[session.index];
  const { rounds } = session.plan;
  player.dataset.type = type;
  byId("playerPhase").textContent = { ready: "Get ready", rest: "Rest", work: rounds > 1 ? `Round ${round} of ${rounds}` : "Go" }[type];
  byId("playerPart").textContent = type === "rest" ? `Next up, ${move.part.toLowerCase()}` : move.part;
  byId("playerName").textContent = move.name;
  byId("playerSteps").innerHTML = move.steps.map((step) => `<li>${step}</li>`).join("");
  byId("playerEasierText").textContent = move.easier;
  byId("playerEasierText").hidden = true;
  byId("playerEasier").hidden = false;
  byId("playerMoreRest").hidden = type !== "rest";
  // We never guess a video link. This opens a YouTube search for the exercise.
  byId("playerVideo").href = `https://www.youtube.com/results?search_query=${encodeURIComponent(`how to do ${move.name} for beginners`)}`;
  byId("playerNext").textContent = type === "work" ? (steps[session.index + 1] ? "Next" : "Finish") : "Start now";
  byId("playerBack").disabled = session.index === 0;
  playFigure(byId("playerFigure"), move.id);
}

function drawTime() {
  const { type, seconds } = steps[session.index];
  const part = Math.min(1, session.left / (seconds * 1000));
  byId("playerTime").textContent = Math.ceil(session.left / 1000);
  byId("playerBar").style.transform = `scaleX(${part})`;
  // The water rises while you work and drains while you rest
  player.style.setProperty("--fill", type === "work" ? 1 - part : type === "rest" ? part : 0);
  // One small bar at the top for each exercise
  const isWork = (step) => step.type === "work";
  const done = steps.slice(0, session.index).filter(isWork).length;
  // The small picture shows how much of the whole workout is done
  setFill(byId("playerPicture"), (done + (type === "work" ? 1 - part : 0)) / steps.filter(isWork).length);
  [...byId("segments").children].forEach((bar, i) => {
    bar.style.setProperty("--fill", i < done ? 1 : i === done && type === "work" ? 1 - part : 0);
  });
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

// ---------- "Keep going?" ----------
function ask() {
  setPaused(true);
  session.askFirst = false;
  byId("playerAsk").hidden = false;
  byId("playerAsk").querySelector("h2").focus({ preventScroll: true });
}

// ---------- Leaving and finishing ----------
function close() {
  clearInterval(ticker);
  stopFigure();
  player.hidden = true;
  byId("app").inert = false;
  wakeLock?.release();
  wakeLock = null;
  sound?.close();
  sound = null;
}

function finish() {
  const { plan, worked } = session;
  close();
  store.saveSession(null);
  onFinish(plan.title, Math.max(1, Math.round(worked / 60000)), plan.focus);
}

function leave() {
  setPaused(true); // this also saves your place
  close();
  changed();
  toast("Your place is saved. Continue any time today.");
}

byId("playerPause").addEventListener("click", () => setPaused(!paused));
byId("playerNext").addEventListener("click", next);
byId("playerBack").addEventListener("click", back);
byId("playerClose").addEventListener("click", leave);
byId("playerVideo").addEventListener("click", () => setPaused(true));
byId("playerEasier").addEventListener("click", () => {
  byId("playerEasierText").hidden = false;
  byId("playerEasier").hidden = true;
});
byId("playerMoreRest").addEventListener("click", () => {
  session.left += 15000;
  setPaused(false);
  drawTime();
});
byId("askYes").addEventListener("click", () => {
  byId("playerAsk").hidden = true;
  goTo(session.index + 1);
});
byId("askNo").addEventListener("click", finish);

// If you switch to another app, the workout waits for you
document.addEventListener("visibilitychange", () => {
  if (document.hidden && !player.hidden) setPaused(true);
});
