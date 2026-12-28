// squad.js - the Squad screen, and talking to the server about squads.
import * as store from "./store.js";
import { fillPicture, pictureName, setFill } from "./fill.js";
import { api, busy, byId, changed, closeSheet, currentScreen, icon, openSheet, plural, safe, showScreen, stamp, toast } from "./ui.js";

const DEMO_TICKETS = 90;        // so visitors can try the prize counter
export const DEMO_WAIT = 6000;  // in the demo, Aisha gives you the chai after 6 seconds
const APP_NAME = "Squad66";     // how the server marks prizes that the app gave
let view = null;         // the latest squad data from the server
let problem = "";        // why loading failed, if it did

export const getView = () => view;
export const myTickets = () => (view ? view.members.find((m) => m.you).tickets : store.soloTickets());

// ---------- Loading ----------
export async function loadSquad() {
  const squad = store.getSquad();
  if (!squad) {
    view = null;
    problem = "";
    return;
  }
  const old = JSON.stringify([view, problem]);
  try {
    view = squad.demo ? await loadDemo(squad) : await loadReal(squad);
    problem = "";
  } catch (error) {
    problem = error.message;
  }
  // Only draw again if something is different
  if (JSON.stringify([view, problem]) !== old) changed();
}

async function loadReal(squad) {
  const data = await api(`/api/squads/${squad.code}?day=${store.dayText()}`, { secret: squad.secret });
  const me = data.members.find((m) => m.you);
  // If you trained while offline, the server does not know yet. Tell it now.
  if (store.doneToday() && !me.doneToday) return sendToSquad("checkin", todaysWorkout());
  return data;
}

async function loadDemo(squad) {
  const done = store.doneToday();
  const tickets = store.soloTickets() - (done ? 10 : 0) + DEMO_TICKETS;
  const data = await api(`/api/demo?day=${store.dayText()}&done=${done ? 1 : 0}&tickets=${tickets}&past=${squad.past || 4}&missed=${squad.missed ? 1 : 0}`);
  // What you tapped in the demo is saved on this phone, so we add it back here
  for (const item of data.feed) {
    if (squad.cheers?.includes(demoKey(item))) {
      item.cheered = true;
      item.cheers += 1;
    }
  }
  for (const item of [...data.feed, ...data.claims]) {
    if (squad.given?.includes(demoKey(item))) item.givenBy = "You";
  }
  // One streak saver a week, the same rule as in a real squad
  const saver = squad.claims.findLast((claim) => claim.kind === "saver");
  if (saver) {
    const ready = new Date(`${saver.day}T12:00`);
    ready.setDate(ready.getDate() + 7);
    const readyDay = ready.toLocaleDateString("en-CA");
    if (readyDay > store.dayText()) data.nextSaver = readyDay;
  }
  for (const claim of squad.claims) {
    const waited = Date.now() - claim.at > DEMO_WAIT;
    const givenBy = claim.kind === "friend" ? (waited ? "Aisha" : null) : APP_NAME;
    const item = { id: -claim.at, name: "You", you: true, kind: "prize", title: claim.name, cost: claim.cost, day: claim.day, cheers: 0, givenBy };
    data.members.find((m) => m.you).tickets -= claim.cost;
    data.feed.unshift(item);
    data.claims.unshift(item);
  }
  return data;
}

// The demo's dates move every day, so the day is part of the key
const demoKey = (item) => `${item.day} ${item.id}`;

// Add or remove one key in a saved demo list
function demoToggle(list, item) {
  const squad = store.getSquad();
  const saved = squad[list] || [];
  const key = demoKey(item);
  squad[list] = saved.includes(key) ? saved.filter((k) => k !== key) : [...saved, key];
  store.saveSquad(squad);
}

const todaysWorkout = () => store.getWorkouts().find((w) => w.day === store.dayText());

// Buy something in the demo. It is only saved on this phone.
export async function claimInDemo(prize) {
  const squad = store.getSquad();
  if (prize.kind === "saver") squad.missed = false; // the demo squad's missed day is rescued
  squad.claims.push({ ...prize, day: store.dayText(), at: Date.now() });
  store.saveSquad(squad);
  view = await loadDemo(squad);
}

// Send an action to our squad, and get the new squad data back
export async function sendToSquad(action, body) {
  const squad = store.getSquad();
  view = await api(`/api/squads/${squad.code}/${action}`, { secret: squad.secret, body: { ...body, day: store.dayText() } });
  return view;
}

// ---------- Everyone's card for today ----------
// The big picture fills as people train. Each person also has a small one, empty or full.
let before = null; // who had trained last time we looked, so only new ones fill up on screen

// Prize stamps replace your own small picture
const personMark = (m) => (m.you && store.getInUse().stamp && m.doneToday ? stamp(store.getInUse()) : fillPicture(m.doneToday ? 1 : 0));

function drawPeople(data) {
  const key = (m) => `${data.code} ${m.id}`;
  const old = before;
  before = new Set(data.members.filter((m) => m.doneToday).map(key));
  const isNew = (m) => m.doneToday && old && !old.has(key(m));

  byId("squadTickets").innerHTML = data.members.map((m) => `
    <li class="${m.doneToday ? "done" : ""} ${isNew(m) ? "fresh" : ""}">
      <p><b>${safe(m.you ? "You" : m.name)}</b><span>${m.doneToday ? "Trained" : "Not yet"}</span></p>
      ${personMark(m)}
    </li>`).join("");

  const total = data.members.length;
  const label = `${data.trainedToday} of ${total} trained today. ${data.needed} needed for the day to count.`;
  const place = byId("squadPicture");
  // Start from the old level, then move to the new one, so you see it rise
  const from = old ? data.members.filter((m) => m.doneToday && old.has(key(m))).length : 0;
  if (place.dataset.key === `${label} ${pictureName()}`) return;
  place.dataset.key = `${label} ${pictureName()}`;
  place.innerHTML = fillPicture(from / total, { line: data.needed / total, label });
  setTimeout(() => setFill(place, data.trainedToday / total), 60);
}

export function squadMessage(data) {
  const missing = data.needed - data.trainedToday;
  if (data.trainedToday === data.members.length) return "Everyone trained today.";
  if (missing <= 0) return "Today counts. The rest can still join in.";
  return `${missing} more and today counts for everyone.`;
}

// ---------- Squad screen ----------
function dayLabel(day) {
  if (day === store.dayText()) return "Today";
  if (day === store.daysAgo(1)) return "Yesterday";
  return new Date(`${day}T12:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}

function feedItem(a) {
  const who = a.you ? "You" : safe(a.name);
  if (a.kind === "prize") {
    return `
      <li>
        <span class="face prize">${icon("prizes")}</span>
        <p><b>${who}</b> ${a.givenBy === APP_NAME ? "unlocked" : "claimed"}: ${safe(a.title)}<span class="small soft">${claimStatus(a)}</span></p>
        ${givenButton(a)}
      </li>`;
  }
  const text = `<b>${who}</b> did ${safe(a.title)}`;
  const canCheer = !a.you;
  return `
    <li>
      <span class="face">${safe(a.name[0].toUpperCase())}</span>
      <p>${text}<span class="small soft">${dayLabel(a.day)}${a.minutes ? `, ${a.minutes} min` : ""}</span></p>
      ${canCheer
        ? `<button class="cheer ${a.cheered ? "on" : ""}" data-cheer="${a.id}" aria-pressed="${!!a.cheered}" aria-label="Cheer ${safe(a.name)}">${icon("cheer")}<b>${a.cheers || ""}</b></button>`
        : a.cheers ? `<span class="cheer still" aria-label="${plural(a.cheers, "cheer")}">${icon("cheer")}<b>${a.cheers}</b></span>` : ""}
    </li>`;
}

// ---------- Claimed prizes ----------
// A prize has two states: waiting for the squad, then given by a friend
export function claimStatus(claim) {
  if (claim.givenBy === APP_NAME) return "Unlocked";
  if (claim.givenBy) return `Given by ${safe(claim.givenBy === "You" ? "you" : claim.givenBy)}`;
  return claim.you ? "Waiting for your squad" : `Give it to ${safe(claim.name)}, then tap Given`;
}

// Only friends see this button, never the person who claimed the prize
export const givenButton = (claim) => (claim.you || claim.givenBy)
  ? ""
  : `<button class="button compact quiet" data-given="${claim.id}" aria-label="I gave ${safe(claim.name)} this prize">Given</button>`;

export async function markGiven(button) {
  const id = Number(button.dataset.given);
  const claim = view.claims.find((c) => c.id === id);
  await busy(button, async () => {
    if (view.demo) {
      demoToggle("given", claim);
      view = await loadDemo(store.getSquad());
    } else {
      await sendToSquad("given", { activityId: id });
    }
    changed();
    toast(`Marked as given to ${claim.name}.`);
  });
}

export function drawSquad() {
  const place = byId("squad");
  if (!store.getSquad()) {
    place.dataset.kind = "none";
    place.innerHTML = `
      <h1>Bring your people</h1>
      <p class="soft">Train apart, at any time of day. When at least half the squad shows up, the day counts for everyone.</p>
      <div class="stack">
        <button class="button" id="startSquad">Start a squad</button>
        <button class="button quiet" id="joinSquad">Join with a code</button>
      </div>
      <button class="text-button" id="tryDemo">Look around a demo squad</button>`;
    return;
  }
  if (!view) {
    place.dataset.kind = "wait";
    place.innerHTML = problem
      ? `<h1>Squad</h1><p class="soft">${safe(problem)}</p>
         <button class="button" id="retrySquad">Try again</button>
         <button class="text-button" id="leaveSquad">Leave this squad</button>`
      : `<h1>Squad</h1><p class="soft">Finding your squad...</p>`;
    return;
  }
  if (place.dataset.kind !== view.code) {
    place.dataset.kind = view.code;
    place.innerHTML = `
      ${view.demo ? `<p class="note">These friends are made up. You also get ${DEMO_TICKETS} free tickets to try the prize counter.</p>` : ""}
      <h1>${safe(view.name)}</h1>
      <p id="squadStreak"></p>
      <div id="squadPicture"></div>
      <p id="squadMessage"></p>
      <ul id="squadTickets"></ul>
      ${view.demo
        ? `<button class="button" id="startSquad">Start a real squad</button>`
        : `<button class="button" id="invite">Invite a friend</button>`}
      <h2>What's been happening</h2>
      <ul id="feed" class="sheet-paper receipt"></ul>
      <button class="text-button" id="leaveSquad">${view.demo ? "Leave the demo" : "Leave this squad"}</button>`;
  }
  byId("squadStreak").innerHTML = `<b>${view.streak}</b> day squad streak`;
  drawPeople(view);
  byId("squadMessage").textContent = squadMessage(view);
  byId("feed").innerHTML = view.feed.map(feedItem).join("") || `<li><p class="soft">Nothing yet. Do today's workout and it shows up here.</p></li>`;
}

// ---------- Starting, joining, inviting, leaving ----------
function enterSquad(result) {
  store.saveSquad({ code: result.view.code, secret: result.secret });
  view = result.view;
  closeSheet();
  changed();
  showScreen("squad"); // this also loads the squad, which sends today's workout if you already trained
}

const newMember = (form) => ({
  name: form.elements.name.value,
  day: store.dayText(),
  // Today's tickets come from the server after check-in, so leave them out here
  tickets: store.soloTickets() - (store.doneToday() ? 10 : 0),
});

// Test mode has fake days, and those must never reach real friends
function blockedByTest() {
  if (store.TESTING) toast("Real squads are off in test mode. Use the demo squad.");
  return store.TESTING;
}

export function startSquad() {
  if (blockedByTest()) return;
  const sheet = openSheet("Start a squad", `
    <form>
      <label>Squad name<input name="squadName" maxlength="24" required placeholder="Hostel 4" autocomplete="off"></label>
      <label>Your name<input name="name" maxlength="16" required autocomplete="given-name"></label>
      <button class="button">Start squad</button>
    </form>`);
  const form = sheet.querySelector("form");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    busy(form.querySelector(".button"), async () => {
      enterSquad(await api("/api/squads", { body: { ...newMember(form), squadName: form.elements.squadName.value } }));
      invite();
    });
  });
}

function askForCode() {
  if (blockedByTest()) return;
  const sheet = openSheet("Join with a code", `
    <form>
      <label>Squad code<input name="code" maxlength="6" required autocapitalize="characters" autocomplete="off" placeholder="K7MPQ2"></label>
      <button class="button">Find squad</button>
    </form>`);
  const form = sheet.querySelector("form");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    busy(form.querySelector(".button"), () => openInvite(form.elements.code.value));
  });
}

// Used by the join link and by the code form
export async function openInvite(code) {
  if (blockedByTest()) return;
  const mine = store.getSquad();
  const clean = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (mine?.code === clean) return showScreen("squad");
  const found = await api(`/api/squads/${clean}/invite`);
  if (mine && !mine.demo) {
    openSheet(`Join ${found.name}?`, `<p class="soft">You're already in a squad. Leave it first, then open the link again.</p>
      <button class="button" data-close>OK</button>`);
    return;
  }
  const sheet = openSheet(`Join ${found.name}`, `
    <p class="soft">${plural(found.size, "person").replace("persons", "people")} in this squad. Everyone trains when it suits them.</p>
    <form>
      <label>Your name<input name="name" maxlength="16" required autocomplete="given-name"></label>
      <button class="button">Join squad</button>
    </form>`);
  const form = sheet.querySelector("form");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    busy(form.querySelector(".button"), async () => {
      enterSquad(await api(`/api/squads/${found.code}/join`, { body: newMember(form) }));
      toast(`You're in ${found.name}.`);
    });
  });
}

export function invite() {
  const link = `${location.origin}/?join=${view.code}`;
  const message = `I'm doing 66 days of short workouts and I want you in my squad. You can train at home, any time of day. Join here: ${link}`;
  const sheet = openSheet("Invite a friend", `
    <p class="soft">Anyone with this link can join. The code is <b class="code">${view.code}</b></p>
    <a class="button" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(message)}">Send on WhatsApp</a>
    <button class="button quiet" id="copyLink">Copy link</button>`);
  sheet.querySelector("#copyLink").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast("Link copied.");
    } catch {
      toast(link);
    }
  });
}

function leaveSquad() {
  const squad = store.getSquad();
  const goodbye = () => {
    store.saveSquad(null);
    view = null;
    before = null;
    problem = "";
    changed();
  };
  if (squad.demo) return goodbye();
  const sheet = openSheet("Leave this squad?", `
    <p class="soft">Your workouts stay on this phone. Your posts and tickets in this squad are deleted.</p>
    <button class="button" data-close>Stay</button>
    <button class="button quiet" id="leaveNow">Leave squad</button>`);
  const button = sheet.querySelector("#leaveNow");
  button.addEventListener("click", () => busy(button, async () => {
    // If the server no longer knows us, there is nothing left to delete
    if (view) await sendToSquad("leave", {});
    closeSheet();
    goodbye();
  }));
}

async function tryDemo() {
  store.saveSquad({ demo: true, claims: [], cheers: [], given: [] });
  drawSquad();
  await loadSquad();
}

async function cheer(id) {
  const item = view.feed.find((a) => a.id === id);
  // Show the change straight away, then tell the server
  item.cheered = !item.cheered;
  item.cheers += item.cheered ? 1 : -1;
  drawSquad();
  if (item.cheered) byId("feed").querySelector(`[data-cheer="${id}"]`)?.classList.add("pop");
  if (view.demo) return demoToggle("cheers", item);
  try {
    await sendToSquad("cheer", { activityId: id });
  } catch (error) {
    item.cheered = !item.cheered;
    item.cheers += item.cheered ? 1 : -1;
    drawSquad();
    toast(error.message);
  }
}

// One listener for the whole screen, so it keeps working after we redraw
const actions = { startSquad, joinSquad: askForCode, tryDemo, invite, leaveSquad, retrySquad: loadSquad };
byId("squad").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.cheer) cheer(Number(button.dataset.cheer));
  else if (button.dataset.given) markGiven(button);
  else actions[button.id]?.();
});
// While the Squad or Prizes screen is open, look for news every 10 seconds
setInterval(() => {
  const squad = store.getSquad();
  if (squad && !squad.demo && ["squad", "prizes"].includes(currentScreen()) && !document.hidden) loadSquad();
}, 10000);
