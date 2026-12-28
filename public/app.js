// ---------- 1. Switching screens ----------
const screens = document.querySelectorAll(".screen");
const navButtons = document.querySelectorAll("nav button");

function showScreen(name) {
  // hide every screen except the one whose id matches
  screens.forEach((screen) => {
    screen.hidden = screen.id !== name;
  });
  // highlight the matching button
  navButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.screen === name);
  });
}

navButtons.forEach((button) => {
  button.addEventListener("click", () => showScreen(button.dataset.screen));
});

// ---------- 2. Saving workout days on this phone ----------
// We save a list of dates, like ["2026-12-28", "2026-12-29"].
// localStorage only stores text, so JSON turns the list into text and back.
function loadDays() {
  return JSON.parse(localStorage.getItem("daysDone") || "[]");
}

function saveDays(days) {
  localStorage.setItem("daysDone", JSON.stringify(days));
}

function todayText() {
  // "en-CA" gives the date as YYYY-MM-DD in the user's own time zone
  return new Date().toLocaleDateString("en-CA");
}

// ---------- 3. Drawing what we saved ----------
const doneButton = document.getElementById("doneButton");
const daysDoneText = document.getElementById("daysDone");

function render() {
  const days = loadDays();
  const doneToday = days.includes(todayText());

  daysDoneText.textContent = days.length;
  doneButton.disabled = doneToday;
  doneButton.textContent = doneToday ? "Done for today" : "Mark today done";
}

doneButton.addEventListener("click", () => {
  const days = loadDays();
  if (!days.includes(todayText())) {
    days.push(todayText());
    saveDays(days);
  }
  render();
});

render();
