// party.js - the moment after a workout: tickets print, tear off and fly into your count.
import * as store from "./store.js";
import { byId, calm, changed, safe, showScreen } from "./ui.js";
import { fillPicture, setFill } from "./fill.js";
import { openFinish } from "./finish.js";
import { getView, loadSquad, myTickets, squadMessage, startSquad } from "./squad.js";

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

export async function finishWorkout(title, minutes, focus) {
  const before = myTickets();
  const first = store.addWorkout(title, minutes, focus);
  const count = store.getWorkouts().length;
  const card = store.getCard();
  const alone = !store.getSquad();
  const wantsCompany = store.getProfile()?.stop === "I have no one to do it with";
  const party = byId("party");

  // What the main button does depends on what helps this person next
  const main = first && card.finished ? { text: "See your finished card", go: () => { close("progress"); openFinish(); } }
    : !alone ? { text: "See your squad", go: () => close("squad") }
    : wantsCompany || count === 1 ? { text: "Invite a friend", go: () => { close("squad"); startSquad(); } }
    : { text: "Spend your tickets", go: () => close("prizes") };

  party.innerHTML = `
    <div class="liquid"></div>
    <p class="ticket count" aria-label="Your tickets"><b id="partyCount">${before}</b></p>
    <div class="printer"><i class="slot"></i><div class="strip"></div></div>
    <div class="party-text">
      <div class="party-picture">${fillPicture(0.5)}</div>
      <h1 tabindex="-1">${first ? `Day ${card.done} done` : "Bonus round done"}</h1>
      <p id="partyLine">${first ? "" : "One workout a day earns tickets, so this one was just for you."}</p>
      <button class="button" id="partyMain">${main.text}</button>
      <button class="text-button" id="partyClose">Back to Today</button>
    </div>`;
  party.hidden = false;
  party.style.setProperty("--fill", 0);
  setTimeout(() => {
    party.style.setProperty("--fill", 0.42);
    setFill(party, 1);
  }, 60);
  byId("app").inert = true;
  party.querySelector("h1").focus({ preventScroll: true });
  byId("partyMain").addEventListener("click", () => main.go());
  byId("partyClose").addEventListener("click", () => close("today"));

  await loadSquad(); // tells the squad about it, and gets the new ticket count
  if (!first || party.hidden) return;
  const view = getView();
  if (view && !view.members.find((m) => m.you).doneToday) {
    // No internet: the workout is saved on this phone, and the squad hears about it later
    byId("partyLine").textContent = "Saved on your phone. Your squad and your tickets catch up when you're back online.";
    return;
  }
  byId("partyLine").innerHTML = view
    ? `${view.trainedToday} of ${view.members.length} in ${safe(view.name)} trained today. ${squadMessage(view)}`
    : wantsCompany || count === 1 ? "It's easier with someone. Ask one friend to join you." : "";
  // Work out what today earned, instead of comparing with the old total,
  // because the old total may not have loaded yet
  const earned = 10 + (view && view.trainedToday >= view.needed ? 5 : 0);
  await printTickets(myTickets() - earned, myTickets());
}

function close(screen) {
  byId("party").hidden = true;
  byId("party").innerHTML = "";
  byId("app").inert = false;
  changed();
  showScreen(screen);
}

// The main moment of the app
async function printTickets(from, to) {
  const party = byId("party");
  const strip = party.querySelector(".strip");
  const count = byId("partyCount");
  const total = to - from;
  count.textContent = from;
  strip.innerHTML = "<i>1</i>".repeat(total);
  // Make the tickets small enough to fit above the text, even on a short phone
  const room = party.querySelector(".printer").clientHeight - 14;
  strip.style.setProperty("--ticket", `${Math.max(13, Math.min(38, room / total))}px`);
  if (calm()) {
    count.textContent = to; // no movement, just the result
    return;
  }

  // 1. Print: the strip comes out of the slot one ticket at a time, like a real machine
  await strip.animate(
    [{ transform: "translateY(-100%)" }, { transform: "translateY(0)" }],
    { duration: total * 110, easing: `steps(${total}, end)`, fill: "both" },
  ).finished;
  await wait(250);
  if (!strip.isConnected) return; // they already left this screen

  // 2. Tear and fly: from the bottom ticket up, each one flies into the count
  const target = party.querySelector(".count").getBoundingClientRect();
  const tickets = [...strip.children].reverse();
  await Promise.all(tickets.map(async (ticket, i) => {
    const box = ticket.getBoundingClientRect();
    const x = target.left + target.width / 2 - (box.left + box.width / 2);
    const y = target.top + target.height / 2 - (box.top + box.height / 2);
    const side = i % 2 ? 1 : -1;
    await ticket.animate([
      { transform: "none", easing: "ease-out" },
      { transform: `translate(${side * 14}px, 16px) rotate(${side * 14}deg)`, offset: 0.25, easing: "cubic-bezier(.5, 0, .7, .4)" },
      { transform: `translate(${x}px, ${y}px) rotate(${side * 200}deg) scale(.35)`, opacity: 1, offset: 0.97 },
      { transform: `translate(${x}px, ${y}px) scale(.3)`, opacity: 0 },
    ], { duration: 620, delay: i * 75, fill: "both" }).finished;
    if (!count.isConnected) return;
    count.textContent = from + i + 1;
    count.parentElement.animate([{ transform: "scale(1.16)" }, { transform: "none" }], { duration: 180 });
  }));
}
