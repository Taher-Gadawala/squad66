// figures.js - the moving drawing for each exercise.
//
// Each exercise is a list of poses. A pose says where the hips, neck, hands and feet are
// on a 200 x 200 grid, where the floor is at y = 182. We slide from one pose to the next,
// and joint() works out where the knees and elbows must be.

const LEG = 33.4;  // length of the thigh, and of the lower leg
const ARM = 23;  // length of the upper arm, and of the lower arm

// A person standing still. Each pose below only says what is different from this.
const side = { hip: [100, 112], neck: [100, 66], handL: [104, 115], handR: [98, 115], footL: [98, 178], footR: [102, 178] };
const front = { hip: [100, 112], neck: [100, 66], handL: [79, 114], handR: [121, 114], footL: [90, 178], footR: [110, 178] };
const lying = { hip: [98, 172], neck: [52, 172], handL: [97, 178], handR: [97, 178], head: [34, 170], footL: [138, 178], footR: [138, 178] };

const wall = (x) => `<path class="prop" d="M${x} 24V182"/>`;
const chair = `<path class="prop" d="M52 92V182M52 146H90V182"/>`;

// from: the starting pose, poses: what changes, time: seconds per pose
// still: which pose to show when it is not moving (1 unless we say otherwise)
// view "front" means we see the person from the front, otherwise from the side
export const FIGURES = {
  "march": { still: 0, from: side, time: 0.55, poses: [
    { footR: [118, 146], handL: [126, 88], handR: [82, 102] }, {},
    { footL: [118, 146], handR: [126, 88], handL: [82, 102] }, {}] },
  "side-steps": { from: front, view: "front", time: 0.55, poses: [
    { hip: [78, 112], neck: [78, 66], footL: [70, 178], footR: [86, 178], handL: [62, 106], handR: [94, 106] },
    { hip: [100, 115], neck: [100, 69], footL: [70, 178], footR: [130, 178], handL: [84, 109], handR: [116, 109] },
    { hip: [122, 112], neck: [122, 66], footL: [114, 178], footR: [130, 178], handL: [106, 106], handR: [138, 106] },
    { hip: [100, 115], neck: [100, 69], footL: [70, 178], footR: [130, 178], handL: [84, 109], handR: [116, 109] }] },
  "step-jacks": { from: front, view: "front", time: 0.7, poses: [
    {}, { hip: [100, 116], neck: [100, 70], footL: [68, 178], footR: [132, 178], handL: [66, 34], handR: [134, 34] }] },
  "wall-push-ups": { from: side, time: 1.1, prop: wall(164), poses: [
    { footL: [74, 178], footR: [78, 178], hip: [100, 114], neck: [118, 72], handL: [160, 76], handR: [160, 82] },
    { footL: [74, 178], footR: [78, 178], hip: [110, 118], neck: [138, 81], handL: [160, 76], handR: [160, 82] }] },
  "arm-circles": { from: front, view: "front", time: 0.28, poses: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
    const x = Math.cos((i / 8) * 2 * Math.PI) * 1.5, y = Math.sin((i / 8) * 2 * Math.PI) * 10;
    return { handL: [44 - x, 70 + y], handR: [156 + x, 70 + y] };
  }) },
  "punches": { from: { ...side, footL: [84, 178], footR: [118, 178], hip: [100, 115], neck: [102, 69] }, time: 0.4, poses: [
    { handL: [120, 74], handR: [122, 78] }, { neck: [105, 69], handL: [150, 72], handR: [118, 78] },
    { handL: [120, 74], handR: [122, 78] }, { neck: [105, 69], handR: [150, 72], handL: [118, 74] }] },
  "wall-plank": { from: side, time: 1.6, prop: wall(164), poses: [
    { footL: [74, 178], footR: [78, 178], hip: [105, 116], neck: [129, 77], handL: [160, 58], handR: [160, 62] },
    { footL: [74, 178], footR: [78, 178], hip: [105, 118], neck: [129, 78.5], handL: [160, 58], handR: [160, 62] }] },
  "chair-squats": { from: { ...side, footL: [106, 178], footR: [110, 178], hip: [106, 112], neck: [106, 66] }, time: 1.1, prop: chair, poses: [
    { handL: [112, 110], handR: [108, 110] }, { hip: [76, 141], neck: [96, 100], handL: [138, 108], handR: [136, 112] }] },
  "heel-raises": { from: side, time: 0.9, prop: wall(150), poses: [
    { handL: [146, 80], handR: [98, 111] },
    { hip: [102, 98], neck: [102, 52], handL: [146, 72], handR: [100, 97], footL: [100, 165], footR: [104, 165], toes: "down" }] },
  "reverse-lunges": { from: { ...side, footL: [112, 178], footR: [108, 178], hip: [110, 112], neck: [110, 66], handL: [118, 104], handR: [114, 104] }, time: 1, poses: [
    {}, { hip: [92, 142], neck: [94, 96], footR: [48, 172], handL: [104, 134], handR: [98, 134] },
    {}, { hip: [92, 142], neck: [94, 96], footL: [48, 172], handL: [104, 134], handR: [98, 134] }] },
  "side-leg-raises": { from: front, view: "front", time: 1, prop: `<path class="prop" d="M40 98V182M66 98V182M40 98H66M40 138H66"/>`, poses: [
    { handL: [62, 97] }, { handL: [62, 97], neck: [97, 66], footR: [160, 152] }] },
  "glute-bridges": { from: lying, time: 1.1, poses: [{}, { hip: [92, 150], neck: [52, 172] }] },
  "heel-taps": { from: { ...lying, footL: [136, 142], footR: [132, 142] }, time: 0.9, poses: [
    {}, { footL: [146, 178] }, {}, { footR: [146, 178] }] },
  "bird-dog": { from: { hip: [84, 144], neck: [128, 137], handL: [130, 180], handR: [126, 180], footL: [48, 178], footR: [52, 178] }, time: 1, poses: [
    {}, { handL: [172, 124], footR: [18, 132] }, {}, { handR: [172, 124], footL: [18, 132] }] },
  "standing-crunches": { from: side, time: 0.8, poses: [
    { handL: [112, 50], handR: [108, 50] }, { neck: [108, 69], handL: [122, 54], handR: [114, 54], footR: [120, 138] },
    { handL: [112, 50], handR: [108, 50] }, { neck: [108, 69], handL: [122, 54], handR: [114, 54], footL: [120, 138] }] },
  "seated-knee-lifts": { from: { ...side, hip: [74, 138], neck: [70, 92], handL: [80, 134], handR: [76, 134], footL: [108, 178], footR: [104, 178] }, time: 0.9, prop: chair, poses: [
    {}, { footL: [114, 146] }, {}, { footR: [114, 146] }] },
};

// Find the knee or elbow. We know both ends and the length of each bone,
// so the middle point is where two circles meet. bend says which side it goes to.
function joint([ax, ay], [bx, by], bone, bend) {
  const dx = bx - ax, dy = by - ay;
  const far = Math.max(1, Math.hypot(dx, dy));
  const half = Math.min(far, bone * 2) / 2;
  const out = Math.sqrt(bone * bone - half * half) * bend;
  return [ax + dx / 2 + (dy / far) * out, ay + dy / 2 - (dx / far) * out];
}

const path = (...points) => `M${points.map((p) => p.map((n) => n.toFixed(1)).join(" ")).join("L")}`;

// Everything we need to draw one pose
function shapes(figure, pose) {
  const isFront = figure.view === "front";
  const { hip, neck, handL, handR, footL, footR } = pose;
  const wide = isFront ? 1 : 0;
  const shoulderL = [neck[0] - 12 * wide, neck[1] + 4], shoulderR = [neck[0] + 12 * wide, neck[1] + 4];
  const hipL = [hip[0] - 7 * wide, hip[1]], hipR = [hip[0] + 7 * wide, hip[1]];
  const arm = (from, hand, bend) => path(from, joint(from, hand, ARM, bend), hand);
  const leg = (from, foot, bend, toe) => path(from, joint(from, foot, LEG, bend), foot, toe);
  const toe = (foot, way) => {
    if (isFront) return [foot[0] + 6 * way, foot[1] + 3];
    if (pose.toes === "down") return [foot[0] + 10, 180];
    return [foot[0] + 11, Math.min(181, foot[1] + 3)];
  };
  // The head sits just past the neck, in line with the back
  const long = Math.max(1, Math.hypot(neck[0] - hip[0], neck[1] - hip[1]));
  const head = pose.head || [neck[0] + ((neck[0] - hip[0]) / long) * 18, neck[1] + ((neck[1] - hip[1]) / long) * 18];
  return {
    armR: arm(shoulderR, handR, -1), armL: arm(shoulderL, handL, isFront ? 1 : -1),
    legR: leg(hipR, footR, 1, toe(footR, 1)), legL: leg(hipL, footL, isFront ? -1 : 1, toe(footL, -1)),
    body: isFront ? path(shoulderL, shoulderR, hipR, hipL) + "Z" : path(shoulderL, hip), head,
  };
}

const smooth = (t) => t * t * (3 - 2 * t); // slow start, slow end

function poseAt(figure, seconds) {
  const { poses, time, from } = figure;
  const place = (seconds / time) % poses.length;
  const now = { ...from, ...poses[Math.floor(place)] };
  const next = { ...from, ...poses[(Math.floor(place) + 1) % poses.length] };
  const t = smooth(place % 1);
  const pose = { toes: now.toes || next.toes, head: from.head };
  for (const part of ["hip", "neck", "handL", "handR", "footL", "footR"]) {
    pose[part] = [0, 1].map((i) => now[part][i] + (next[part][i] - now[part][i]) * t);
  }
  return pose;
}

function draw(svg, figure, pose) {
  const s = shapes(figure, pose);
  for (const part of ["armR", "legR", "body", "legL", "armL"]) svg.querySelector(`.${part}`).setAttribute("d", s[part]);
  svg.querySelector(".head").setAttribute("cx", s.head[0]);
  svg.querySelector(".head").setAttribute("cy", s.head[1]);
}

function build(id) {
  const figure = FIGURES[id];
  const box = document.createElement("div");
  box.innerHTML = `
    <svg class="figure ${figure.view || "side"}" viewBox="0 16 200 172" aria-hidden="true">
      <path class="floor" d="M8 183H192"/>${figure.prop || ""}
      <path class="armR limb far"/><path class="legR limb far"/>
      <path class="body"/><path class="legL limb"/><circle class="head" r="11.5"/><path class="armL limb"/>
    </svg>`;
  return box.firstElementChild;
}

// A small still picture, for the list on the Today screen
export function stillFigure(place, id, seconds = FIGURES[id].time * (FIGURES[id].still ?? 1)) {
  const svg = build(id);
  draw(svg, FIGURES[id], poseAt(FIGURES[id], seconds));
  place.replaceChildren(svg);
}

let running = 0; // only one figure moves at a time

export function playFigure(place, id) {
  stopFigure();
  const svg = build(id);
  place.replaceChildren(svg);
  const figure = FIGURES[id];
  draw(svg, figure, poseAt(figure, figure.time * (figure.still ?? 1)));
  // People who turned off animations see the main pose, standing still
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const begin = performance.now();
  const frame = (now) => {
    draw(svg, figure, poseAt(figure, (now - begin) / 1000));
    running = requestAnimationFrame(frame);
  };
  running = requestAnimationFrame(frame);
}

export const stopFigure = () => cancelAnimationFrame(running);
