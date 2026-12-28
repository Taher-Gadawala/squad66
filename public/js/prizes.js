// prizes.js - the prize counter. Most prizes unlock something in the app straight away.
import * as store from "./store.js";
import { api, busy, byId, changed, closeSheet, currentScreen, icon, openSheet, safe, showScreen, toast } from "./ui.js";
import { DEMO_WAIT, claimInDemo, claimStatus, getView, givenButton, invite, loadSquad, markGiven, myTickets, sendToSquad } from "./squad.js";

let menu = []; // the prizes, from PRIZES in squad.py

export async function loadPrizes() {
  if (menu.length) return;
  try {
    menu = await api("/api/prizes");
    drawPrizes();
  } catch {
    // The screen says it could not load, and we try again next time it opens
  }
}

// Switch on the look and ticket colour. style.css does the rest.
export function applyInUse() {
  const { paper, look } = store.getInUse();
  const phone = document.querySelector("body > .phone");
  phone.dataset.paper = paper || "";
  phone.dataset.look = look;
  // The bar at the very top of the phone matches too
  const top = { "look-water": "#0b434b", "look-light": "#ecf9f7", "look-arcade": "#2b41d8", "look-secret": "#0b0c15" };
  document.querySelector("meta[name=theme-color]").content = top[look];
}

// The look picker. Three are free, and the secret one stays hidden until it is unlocked.
export function chooseLook() {
  const { look } = store.getInUse();
  const names = { "look-water": "Water", "look-light": "Light", "look-arcade": "Arcade", "look-secret": "Hologram" };
  const secretOpen = store.owns("look-secret");
  const choices = Object.entries(names).map(([id, name]) => {
    const locked = id === "look-secret" && !secretOpen;
    return `<button data-look-id="${id}" aria-pressed="${look === id}">
      <span class="phone" data-look="${locked ? "" : id}">${locked ? `<b class="hidden-look">?</b>` : "<i></i>"}</span>
      ${locked ? "Secret, 100 tickets" : name}</button>`;
  }).join("");
  const sheet = openSheet("Choose your look", `<div class="looks">${choices}</div>`);
  sheet.querySelector(".looks").addEventListener("click", (event) => {
    const id = event.target.closest("button")?.dataset.lookId;
    if (!id) return;
    closeSheet();
    if (id === "look-secret" && !secretOpen) return showScreen("prizes");
    if (id !== look) store.toggleInUse(id);
    changed();
  });
}

// A small picture of each prize
function picture(id) {
  if (id.startsWith("stamp")) return `<i class="pic"><svg class="stamp"><use href="#${id}"/></svg></i>`;
  if (id === "paper-mint") return `<i class="pic"><i class="tiny-ticket mint"></i><i class="tiny-ticket mint"></i></i>`;
  if (id === "look-secret") return `<i class="pic secret">?</i>`;
  return `<i class="pic">${icon(id)}</i>`;
}

function prizeRow(prize) {
  const tickets = myTickets();
  const mine = prize.kind === "app" && store.owns(prize.id);
  let action;
  if (mine) {
    const on = Object.values(store.getInUse()).includes(prize.id);
    action = `<button class="button compact ${on ? "" : "quiet"}" data-use="${prize.id}" aria-pressed="${on}">${on ? "In use" : "Use"}</button>`;
  } else if (tickets >= prize.cost) {
    action = `<button class="button compact" data-claim="${prize.id}" aria-label="Get ${safe(prize.name)} for ${prize.cost} tickets">Get</button>`;
  } else {
    action = `<span class="to-go"><b>${prize.cost - tickets}</b> more</span>`;
  }
  return `
    <li>${picture(prize.id)}
      <div><h3>${mine && prize.id === "look-secret" ? "Hologram look" : safe(prize.name)}</h3><p class="small">${safe(prize.about)}</p>
        <p class="small cost">${mine ? "Yours" : `${prize.cost} tickets`}</p></div>
      ${action}
    </li>`;
}

export function drawPrizes() {
  const view = getView();
  const tickets = myTickets();
  // Things a friend still has to give, plus your last few that were given
  const claims = (view?.claims || []).filter((c) => c.title === "Chai from a friend" && (!c.givenBy || c.you)).slice(0, 4);
  byId("prizes").innerHTML = `
    <h1>Prize counter</h1>
    <p class="soft">Work out, get tickets, swap them here. Prizes unlock straight away.</p>
    <p class="ticket"><b>${tickets}</b><span>${tickets === 1 ? "ticket" : "tickets"}</span></p>
    <p class="soft small center">10 for each day you train. 5 more when the day counts for your squad.</p>
    ${claims.length ? `<h2>Waiting to be given</h2><ul class="sheet-paper claims">${claims.map((c) => `
      <li><p><b>${c.you ? "" : `${safe(c.name)}: `}${safe(c.title)}</b><span class="small">${claimStatus(c)}</span></p>${givenButton(c)}</li>`).join("")}</ul>` : ""}
    ${menu.length
      ? `<ul class="counter">${menu.map(prizeRow).join("")}</ul>`
      : `<p class="soft">The prizes didn't load. Check your internet and open this tab again.</p>`}`;
}

// ---------- Getting a prize ----------
function openPrize(prize) {
  const view = getView();
  // Some prizes only make sense with friends
  if (prize.kind !== "app" && (!view || view.members.length < 2)) {
    const sheet = openSheet(prize.name, `
      <p>${prize.kind === "saver" ? "This saves a squad's streak, so you need a squad first." : "A friend gives you this one, so you need a friend in your squad first."}</p>
      <button class="button" id="toSquad">${view ? "Invite a friend" : "Find your squad"}</button>`);
    sheet.querySelector("#toSquad").addEventListener("click", () => {
      closeSheet();
      showScreen("squad");
      if (view) invite();
    });
    return;
  }
  if (prize.kind === "saver" && !view.canSave) {
    openSheet(prize.name, `
      <p>Your squad didn't miss yesterday, so there's nothing to save. Keep your tickets for when you need it.</p>
      <button class="button" data-close>OK</button>`);
    return;
  }
  const next = {
    app: "It unlocks now and stays yours.",
    saver: "Yesterday will count, so your squad keeps its streak.",
    friend: "Your squad sees that you're waiting. A friend buys you a real chai, then taps Given.",
  }[prize.kind];
  const sheet = openSheet(prize.name, `
    <div class="big-pic">${picture(prize.id)}</div>
    <p>${next}</p>
    <p>You pay <b>${prize.cost} tickets</b> and keep ${myTickets() - prize.cost}.</p>
    ${view?.demo && prize.kind === "friend" ? `<p class="small">In this demo, Aisha gives it to you after a few seconds.</p>` : ""}
    <button class="button" id="claimNow">Get it for ${prize.cost} tickets</button>`);
  const button = sheet.querySelector("#claimNow");
  button.addEventListener("click", () => busy(button, () => buy(prize)));
}

async function buy(prize) {
  const squad = store.getSquad();
  if (squad?.demo) {
    await claimInDemo(prize);
    if (prize.kind === "friend") setTimeout(loadSquad, DEMO_WAIT + 200); // by then, Aisha has given it
  } else if (squad) {
    await sendToSquad("claim", { prize: prize.id });
    store.addBought(prize);
  } else {
    store.addBought(prize);
  }
  closeSheet();
  if (prize.kind === "app") {
    store.toggleInUse(prize.id); // use it straight away
    toast(prize.id === "look-secret" ? "You found it: Hologram." : prize.id.startsWith("stamp") ? "Unlocked. See it on your Progress page." : "Unlocked. Look around.");
  } else {
    toast(prize.kind === "saver" ? "Streak saved." : "Done. Now it's waiting for your squad.");
  }
  changed();
}

byId("prizes").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.claim) openPrize(menu.find((prize) => prize.id === button.dataset.claim));
  if (button.dataset.given) markGiven(button);
  if (button.dataset.use) {
    store.toggleInUse(button.dataset.use);
    changed();
  }
});

document.addEventListener("screen", () => {
  if (currentScreen() === "prizes") loadPrizes();
});
