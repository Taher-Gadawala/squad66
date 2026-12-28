// ---------- 1. Switching screens ----------
const screens = document.querySelectorAll(".screen");
const navButtons = document.querySelectorAll("nav button");
const tabs = document.getElementById("tabs");

function showScreen(name) {
  // hide every screen except the one whose id matches
  screens.forEach((screen) => {
    screen.hidden = screen.id !== name;
  });
  // no tabs during setup, so there is only one thing to do
  tabs.hidden = name === "setup";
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

// ---------- 3. Setup questions ----------
// The answers are saved as one object, called the profile:
// { minutes: 10, level: "Just starting", equipment: "At home, no equipment", pain: "Nothing" }
const setupForm = document.getElementById("setupForm");
const changeAnswers = document.getElementById("changeAnswers");

function loadProfile() {
  // "null" means nobody has answered yet
  return JSON.parse(localStorage.getItem("profile") || "null");
}

setupForm.addEventListener("submit", (event) => {
  // a form normally reloads the page, and we do not want that
  event.preventDefault();

  const answers = new FormData(setupForm);
  const profile = {
    minutes: Number(answers.get("minutes")),
    level: answers.get("level"),
    equipment: answers.get("equipment"),
    pain: answers.get("pain"),
  };
  localStorage.setItem("profile", JSON.stringify(profile));

  render();
  showScreen("today");
});

changeAnswers.addEventListener("click", () => {
  const profile = loadProfile();
  // tick the answers they gave last time
  for (const question in profile) {
    setupForm.elements[question].value = profile[question];
  }
  showScreen("setup");
});

// ---------- 4. Drawing what we saved ----------
const doneButton = document.getElementById("doneButton");
const daysDoneText = document.getElementById("daysDone");
const workoutTitle = document.getElementById("workoutTitle");
const workoutInfo = document.getElementById("workoutInfo");

function render() {
  const days = loadDays();
  const doneToday = days.includes(todayText());

  daysDoneText.textContent = days.length;
  doneButton.disabled = doneToday;
  doneButton.textContent = doneToday ? "Done for today" : "Mark today done";

  const profile = loadProfile();
  if (profile) {
    workoutTitle.textContent = `Just ${profile.minutes} minutes today`;
    workoutInfo.textContent = `${profile.equipment}, any time you like.`;
  }
}

doneButton.addEventListener("click", () => {
  const days = loadDays();
  if (!days.includes(todayText())) {
    days.push(todayText());
    saveDays(days);
  }
  render();
});

// ---------- 5. Start ----------
render();
showScreen(loadProfile() ? "today" : "setup");
