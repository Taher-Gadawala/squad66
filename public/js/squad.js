// squad.js - the Squad and Prizes screens.
import * as store from "./store.js";
import { api, busy, byId, changed, closeSheet, currentScreen, icon, openSheet, plural, safe, showScreen, toast } from "./ui.js";

const DEMO_TICKETS = 40; // so visitors can try the prize counter
const DEMO_WAIT = 6000;  // in the demo, Aisha gives you the prize after 6 seconds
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
  const before = JSON.stringify([view, problem]);
  try {
    view = squad.demo ? await loadDemo(squad) : await loadReal(squad);
    problem = "";
  } catch (error) {
    problem = error.message;
  }
  // Only draw again if something is different
  if (JSON.stringify([view, problem]) !== before) changed();
}

async function loadReal(squad) {
  const data = await api(`/api/squads/${squad.code}?day=${store.dayText()}`, { secret: squad.secret });
  const me = data.members.find((m) => m.you);
  // If you trained while offline, the server does not know yet. Tell it now.
  if (store.doneToday() && !me.doneToday) return send("checkin", todaysWorkout());
  return data;
}

async function loadDemo(squad) {
  const done = store.doneToday();
  const tickets = store.soloTickets() - (done ? 10 : 0) + DEMO_TICKETS;
  const data = await api(`/api/demo?day=${store.dayText()}&done=${done ? 1 : 0}&tickets=${tickets}`);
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
  for (const claim of squad.claims) {
    const givenBy = Date.now() - claim.at > DEMO_WAIT ? "Aisha" : null;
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

// Send an action to our squad, and get the new squad data back
function send(action, body) {
  const squad = store.getSquad();
  return api(`/api/squads/${squad.code}/${action}`, { secret: squad.secret, body: { ...body, day: store.dayText() } });
}

// ---------- The tank ----------
// Fills up as people train. The line shows where the day starts to count.
export function tank(data) {
  const total = data.members.length;
  const height = (people) => 0.1 + 0.72 * (people / total); // leaves space above and below
  const bubbles = data.members.map((m, i) => `
    <span class="bubble ${m.doneToday ? "in" : ""}" style="--x:${(i + 0.5) / total}; --delay:${i * -0.7}s">
      <b>${safe(m.name[0].toUpperCase())}</b>${safe(m.you ? "You" : m.name)}
    </span>`).join("");
  return `
    <div class="tank" style="--fill:${height(data.trainedToday)}" role="img"
         aria-label="${data.trainedToday} of ${total} trained today. ${data.needed} needed.">
      <div class="liquid"></div>
      <span class="line" style="--at:${height(data.needed)}">Day counts</span>
      ${bubbles}
    </div>`;
}

export function squadMessage(data) {
  const missing = data.needed - data.trainedToday;
  if (data.trainedToday === data.members.length) return "Everyone trained today.";
  if (missing <= 0) return "Today counts. The rest can still join in.";
  return `${missing} more and today counts for everyone.`;
}

// Keep the same tank on the page when we can, so the liquid moves instead of jumping
function drawTank(place, data) {
  const old = place.querySelector(".tank");
  const box = document.createElement("div");
  box.innerHTML = tank(data);
  const fresh = box.firstElementChild;
  if (old && old.querySelectorAll(".bubble").length === data.members.length) {
    old.style.cssText = fresh.style.cssText;
    old.setAttribute("aria-label", fresh.getAttribute("aria-label"));
    old.querySelector(".line").style.cssText = fresh.querySelector(".line").style.cssText;
    old.querySelectorAll(".bubble").forEach((bubble, i) => {
      bubble.className = fresh.querySelectorAll(".bubble")[i].className;
    });
  } else {
    place.replaceChildren(fresh);
  }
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
        <p><b>${who}</b> claimed: ${safe(a.title)}<span class="small soft">${claimStatus(a)}</span></p>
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
function claimStatus(claim) {
  if (claim.givenBy) return `Given by ${safe(claim.givenBy === "You" ? "you" : claim.givenBy)}`;
  return claim.you ? "Waiting for your squad" : `Give it to ${safe(claim.name)}, then tap Given`;
}

// Only friends see this button, never the person who claimed the prize
const givenButton = (claim) => (claim.you || claim.givenBy)
  ? ""
  : `<button class="button compact quiet" data-given="${claim.id}" aria-label="I gave ${safe(claim.name)} this prize">Given</button>`;

async function markGiven(button) {
  const id = Number(button.dataset.given);
  const claim = view.claims.find((c) => c.id === id);
  await busy(button, async () => {
    if (view.demo) {
      demoToggle("given", claim);
      view = await loadDemo(store.getSquad());
    } else {
      view = await send("given", { activityId: id });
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
      <h1>Better with friends</h1>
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
      ${view.demo ? `<p class="note">These friends are made up. You also have ${DEMO_TICKETS} free tickets to try the prize counter.</p>` : ""}
      <div class="title-row"><h1>${safe(view.name)}</h1><p id="squadStreak"></p></div>
      <div id="squadTank"></div>
      <p id="squadMessage"></p>
      ${view.demo
        ? `<button class="button" id="startSquad">Start a real squad</button>`
        : `<button class="button" id="invite">Invite a friend</button>`}
      <h2>What's been happening</h2>
      <ul id="feed" class="glass"></ul>
      <button class="text-button" id="leaveSquad">${view.demo ? "Leave the demo" : "Leave this squad"}</button>`;
  }
  byId("squadStreak").innerHTML = `<b>${view.streak}</b> day streak`;
  drawTank(byId("squadTank"), view);
  byId("squadMessage").textContent = squadMessage(view);
  byId("feed").innerHTML = view.feed.map(feedItem).join("") || `<li><p class="soft">Nothing yet. Do today's workout and it shows up here.</p></li>`;
}

// ---------- Prizes screen ----------
export function drawPrizes() {
  const tickets = myTickets();
  const prizes = view?.prizes || [];
  byId("prizes").innerHTML = `
    <h1>Prize counter</h1>
    <p class="soft">Train to earn tickets, swap them for a prize, and a friend gives it to you in real life.</p>
    <div class="ticket"><b>${tickets}</b><span>${tickets === 1 ? "ticket" : "tickets"}</span></div>
    <p class="soft small">10 for each day you train. 5 more when the day counts for your squad.</p>
    ${view ? claimsList() : ""}
    ${view
      ? `<h2>Pick a prize</h2><ul class="prize-list">${prizes.map((p, i) => `
          <li class="glass">
            <div><h2>${safe(p.name)}</h2>
              <p class="small soft">Costs ${p.cost} tickets. Any friend in your squad gives it.</p>
              <i class="bar" style="--fill:${Math.min(1, tickets / p.cost)}"></i></div>
            ${tickets >= p.cost
              ? `<button class="button compact" data-claim="${i}" aria-label="Claim ${safe(p.name)}">Claim</button>`
              : `<span class="to-go"><b>${p.cost - tickets}</b> more</span>`}
          </li>`).join("")}</ul>
        ${view.demo ? "" : `<button class="text-button" id="editPrizes">Change the prizes</button>`}`
      : `<div class="glass card"><h2>Your friends run this counter</h2>
          <p class="soft">Together you choose the prizes, like chai or picking the playlist. Join a squad to spend your tickets.</p>
          <button class="button" data-go="squad">Find your squad</button></div>`}`;
}

// Prizes still waiting, plus the last few of yours that were given
function claimsList() {
  const waiting = view.claims.filter((c) => !c.givenBy);
  const received = view.claims.filter((c) => c.givenBy && c.you).slice(0, 3);
  const list = [...waiting, ...received];
  if (!list.length) return "";
  return `<h2>Claimed prizes</h2><ul class="glass claims">${list.map((c) => `
    <li>
      <p><b>${c.you ? "" : `${safe(c.name)}: `}${safe(c.title)}</b><span class="small ${c.givenBy ? "soft" : "waiting"}">${claimStatus(c)}</span></p>
      ${givenButton(c)}
    </li>`).join("")}</ul>`;
}

function claimPrize(prize) {
  if (view.members.length < 2) {
    openSheet("Invite a friend first", `
      <p class="soft">A friend has to give you the prize, and you're the only one in this squad.</p>
      <button class="button" id="inviteFirst">Invite a friend</button>`).querySelector("#inviteFirst").addEventListener("click", invite);
    return;
  }
  const sheet = openSheet(prize.name, `
    <ol class="steps">
      <li>You pay <b>${prize.cost} tickets</b> and keep ${myTickets() - prize.cost}.</li>
      <li>Your squad sees that you're waiting for it.</li>
      <li>A friend gives it to you in real life and taps <b>Given</b>.</li>
    </ol>
    ${view.demo ? `<p class="small soft">In this demo, Aisha gives it to you after a few seconds.</p>` : ""}
    <button class="button" id="claimNow">Claim for ${prize.cost} tickets</button>`);
  const button = sheet.querySelector("#claimNow");
  button.addEventListener("click", () => busy(button, async () => {
    const squad = store.getSquad();
    if (squad.demo) {
      squad.claims.push({ ...prize, day: store.dayText(), at: Date.now() });
      store.saveSquad(squad);
      view = await loadDemo(squad);
      setTimeout(loadSquad, DEMO_WAIT + 200); // by then, Aisha has given it
    } else {
      view = await send("claim", { prize: prize.name });
    }
    closeSheet();
    changed();
    document.querySelector("main").scrollTop = 0;
    burst(byId("prizes").querySelector(".ticket"));
    toast("Claimed. Now it's waiting for your squad.");
  }));
}

function editPrizes() {
  const rows = [0, 1, 2].map((i) => {
    const prize = view.prizes[i] || { name: "", cost: 50 };
    return `<div class="prize-row">
      <label>Prize ${i + 1}<input name="name" maxlength="40" value="${safe(prize.name)}"></label>
      <label>Tickets<input name="cost" type="number" min="10" max="990" step="5" inputmode="numeric" value="${prize.cost}"></label>
    </div>`;
  }).join("");
  const sheet = openSheet("Change the prizes", `<form>${rows}<button class="button">Save prizes</button></form>`);
  const form = sheet.querySelector("form");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const names = new FormData(form).getAll("name");
    const costs = new FormData(form).getAll("cost");
    // An empty name means "remove this prize"
    const prizes = names.map((name, i) => ({ name, cost: costs[i] })).filter((p) => p.name.trim());
    busy(form.querySelector(".button"), async () => {
      view = await send("prizes", { prizes });
      closeSheet();
      changed();
      toast("Prizes saved for everyone.");
    });
  });
}

// Little tickets that fly out of something
export function burst(from) {
  if (!from || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (let i = 0; i < 12; i++) {
    const bit = document.createElement("i");
    bit.className = "bit";
    from.append(bit);
    const angle = (i / 12) * Math.PI * 2;
    const far = 90 + Math.random() * 70;
    bit.animate([
      { transform: "translate(-50%, -50%) scale(0.4)", opacity: 1 },
      { transform: `translate(${Math.cos(angle) * far}px, ${Math.sin(angle) * far}px) rotate(${Math.random() * 540}deg)`, opacity: 1, offset: 0.7 },
      { transform: `translate(${Math.cos(angle) * far * 1.1}px, ${Math.sin(angle) * far + 60}px) rotate(${Math.random() * 720}deg)`, opacity: 0 },
    ], { duration: 1100, easing: "cubic-bezier(.15,.8,.3,1)" }).onfinish = () => bit.remove();
  }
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

function startSquad() {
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

function invite() {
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
    if (view) await send("leave", {});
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
    view = await send("cheer", { activityId: id });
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
byId("prizes").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.claim) claimPrize(view.prizes[button.dataset.claim]);
  if (button.dataset.given) markGiven(button);
  if (button.id === "editPrizes") editPrizes();
  if (button.dataset.go) showScreen(button.dataset.go);
});

// While the Squad or Prizes screen is open, look for news every 10 seconds
setInterval(() => {
  const squad = store.getSquad();
  if (squad && !squad.demo && ["squad", "prizes"].includes(currentScreen()) && !document.hidden) loadSquad();
}, 10000);
