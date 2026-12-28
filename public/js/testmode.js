// testmode.js - lets you jump ahead in time. Open the app with ?test at the end of the link.
//
// Test mode saves under different names (see PREFIX in store.js), so your real card is safe.
// Real squads are switched off, because fake days must never reach your friends.
import * as store from "./store.js";
import { byId, changed, closeSheet, openSheet, showScreen, toast } from "./ui.js";
import { loadSquad } from "./squad.js";

const DEMO = { demo: true, claims: [], cheers: [], given: [] };

const tools = {
  day65: {
    text: "Jump to the last day of the card",
    run() {
      store.fakeWorkouts(65);
      store.saveSquad({ ...DEMO, past: 65 });
      return "65 days are stamped. Finish one workout to fill the card.";
    },
  },
  tomorrow: {
    text: "Go to tomorrow",
    run() {
      store.moveDays(1);
      return "It's the next day now.";
    },
  },
  missed: {
    text: "Pretend the squad missed yesterday",
    run() {
      store.saveSquad({ ...DEMO, past: 20, missed: true });
      return "Now the Streak saver works. Try it in Prizes.";
    },
  },
  tickets: {
    text: "Get 1,000 tickets",
    run() {
      store.addTestTickets(1000);
      return "Now you can try every prize and the secret look.";
    },
  },
  reset: {
    text: "Start the test again",
    run() {
      store.clearTest();
      location.reload();
    },
  },
};

export function setUpTestMode() {
  if (!store.TESTING) return;
  const button = document.createElement("button");
  button.id = "testButton";
  button.textContent = "Test mode";
  byId("app").append(button);
  byId("app").classList.add("testing");
  button.addEventListener("click", () => {
    const sheet = openSheet("Test mode", `
      <p class="soft">Nothing here changes your real card.</p>
      ${Object.entries(tools).map(([id, tool]) => `<button class="button quiet" data-tool="${id}">${tool.text}</button>`).join("")}`);
    sheet.addEventListener("click", async function use(event) {
      const id = event.target.closest("[data-tool]")?.dataset.tool;
      if (!id) return;
      sheet.removeEventListener("click", use);
      const message = tools[id].run();
      closeSheet();
      changed();
      await loadSquad();
      if (store.getProfile()) showScreen("today");
      toast(message);
    });
  });
}
