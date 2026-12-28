// ui.js - small helpers used by every screen.

export const byId = (id) => document.getElementById(id);
export const icon = (name) => `<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;

// Friends type their own names. This stops a name like "<script>" from running as code.
export function safe(text) {
  const box = document.createElement("p");
  box.textContent = text;
  return box.innerHTML.replaceAll('"', "&quot;");
}

// The stamp this person is using. Everyone starts with a simple tick.
export const stamp = (inUse) => `<svg class="stamp" aria-hidden="true"><use href="#${inUse?.stamp || "stamp-basic"}"/></svg>`;

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

// ---------- Talking to our Flask server ----------
export async function api(path, { body, secret } = {}) {
  let response;
  try {
    response = await fetch(path, {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json", "X-Member-Secret": secret || "" },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(30000),
    });
  } catch {
    throw new Error("No connection. Check your internet and try again.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Something went wrong. Try again in a minute.");
  return data;
}

// ---------- Moving between screens ----------
const order = ["setup", "today", "squad", "prizes", "progress"];
let current = null;

export function showScreen(name) {
  const forward = order.indexOf(name) >= order.indexOf(current);
  document.querySelectorAll(".screen").forEach((screen) => {
    screen.hidden = screen.id !== name;
  });
  if (current && current !== name) {
    byId(name).style.setProperty("--from", forward ? "28px" : "-28px");
    byId(name).classList.remove("enter");
    void byId(name).offsetWidth; // makes the browser restart the animation
    byId(name).classList.add("enter");
  }
  current = name;
  document.querySelector("main").scrollTop = 0;

  // No tabs during setup, so there is only one thing to do
  byId("tabs").hidden = name === "setup";
  byId("tabs").style.setProperty("--tab", order.indexOf(name) - 1);
  document.querySelectorAll("#tabs button").forEach((button) => {
    if (button.dataset.screen === name) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  document.dispatchEvent(new CustomEvent("screen", { detail: name }));
}

export const currentScreen = () => current;

// Tell every screen that something changed, so it can draw itself again
export const changed = () => document.dispatchEvent(new Event("changed"));

// ---------- Pop-up sheet ----------
let cameFrom = null;

export function openSheet(title, content) {
  cameFrom = document.activeElement;
  byId("sheet").innerHTML = `
    <div class="sheet-head">
      <h2 id="sheetTitle" tabindex="-1">${safe(title)}</h2>
      <button class="round" data-close aria-label="Close">${icon("close")}</button>
    </div>${content}`;
  byId("sheetWrap").hidden = false;
  byId("app").inert = true; // nothing behind the sheet can be pressed
  byId("sheetTitle").focus({ preventScroll: true });
  return byId("sheet");
}

export function closeSheet() {
  if (byId("sheetWrap").hidden) return;
  byId("sheetWrap").hidden = true;
  byId("app").inert = false;
  cameFrom?.focus({ preventScroll: true });
}

byId("sheetShade").addEventListener("click", closeSheet);
byId("sheet").addEventListener("click", (event) => {
  if (event.target.closest("[data-close]")) closeSheet();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeSheet();
});

// ---------- Short message at the top ----------
let toastTimer;

export function toast(message) {
  byId("toast").textContent = message;
  byId("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => byId("toast").classList.remove("show"), 2800);
}

// Turn a button off while we wait, and show the problem if it fails
export async function busy(button, work) {
  button.disabled = true;
  try {
    await work();
  } catch (error) {
    toast(error.message);
  } finally {
    button.disabled = false;
  }
}
