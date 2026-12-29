// fill.js - the picture that fills up. Every look has its own shape, but the code is shared.
//
// How it works: something moves behind a window with the shape of a bottle, a tub, a gola, a machine or a gem.
// --fill says how far. 0 is empty and 1 is full. style.css does the moving.
import { getInUse } from "./store.js";

const WAVE = "M-100 6C-82 -2 -68 -2 -50 6S-18 14 0 6 32 -2 50 6 82 14 100 6 132 -2 150 6V110H-100Z";
const liquid = `<path class="wave back" d="${WAVE}" transform="translate(0 -4)"/><path class="wave" d="${WAVE}"/>`;

// Rows of round capsules, for the arcade machine
const capsules = [0, 1, 2, 3, 4, 5].flatMap((row) => [0, 1, 2, 3, 4, 5].map((i) =>
  `<circle class="ball b${(row * 2 + i) % 4}" cx="${14 + i * 14.5 + (row % 2) * 7}" cy="${8 + row * 12}" r="7.4"/>`)).join("");

// window: the shape that fills. top and bottom: where it starts and ends. extra: parts that never move
// filling: what moves. It is water, unless the shape says something else
// down: true means it fills from the top down, like syrup soaking into ice
const PICTURES = {
  bottle: {
    name: "water bottle", window: "M34 26H66Q74 30 74 40V84Q74 94 64 94H36Q26 94 26 84V40Q26 30 34 26Z", top: 30, bottom: 94,
    extra: `<path class="cap" d="M37 12H63V24H37zM43 4H57V11H43z"/><path class="line thin" d="M60 48H74M64 60H74M60 72H74"/><path class="shine" d="M35 44V62"/>`,
  },
  tub: {
    name: "tub", window: "M12 24H88V62Q88 86 64 86H36Q12 86 12 62Z", top: 25, bottom: 86,
    extra: `<path class="line" d="M6 24H94M30 87L26 95M70 87L74 95"/><path class="shine" d="M22 36V58"/>`,
  },
  gola: {
    name: "gola", down: true, top: 4, bottom: 72,
    window: "M50 6C58 3 67 8 70 14C78 17 83 25 81 33C86 41 83 51 76 56C73 65 63 71 50 70C37 71 27 65 24 56C17 51 14 41 19 33C17 25 22 17 30 14C33 8 42 3 50 6Z",
    under: `<path class="stick" d="M45 66H55V93Q55 97 50 97T45 93Z"/>`,
    ice: `<path class="ice-shade" d="M34 22l5 5M60 18l-4 6M28 42l6 2M66 38l6 4M46 36l6 5M38 56l5-4M60 56l5 3"/>`,
    extra: `<path class="ice" d="M37 25l5 5M63 21l-4 6M31 45l6 2M69 41l5 3M49 39l6 5M41 59l5-4"/>
      <path class="drip when-full" d="M66 68C66 68 60.5 76 60.5 80A5.5 5.5 0 0 0 71.5 80C71.5 76 66 68 66 68Z"/>
      <path class="sparkle when-full" d="M86 2L89 10L97 13L89 16L86 24L83 16L75 13L83 10Z"/>`,
  },
  machine: {
    name: "capsule machine", window: "M50 8A31 31 0 1 1 49.9 8Z", top: 10, bottom: 70, filling: capsules,
    extra: `<path class="base" d="M27 65H73L79 95H21Z"/><path class="line" d="M41 7H59"/><circle class="knob" cx="50" cy="79" r="7"/><path class="shine" d="M29 30Q32 21 40 17"/>`,
  },
  gem: {
    name: "gem", window: "M28 12H72L93 38L50 93L7 38Z", top: 14, bottom: 93,
    extra: `<path class="line thin" d="M7 38H93M28 12L36 38L50 93L64 38L72 12M36 38L50 12L64 38"/>`,
  },
};

const FOR_LOOK = { "look-lime": "bottle", "look-water": "tub", "look-gola": "gola", "look-arcade": "machine", "look-secret": "gem" };

const current = () => PICTURES[FOR_LOOK[getInUse().look]];
export const pictureName = () => current().name;

let count = 0; // every window needs its own id

// fill: 0 to 1. line: where to draw "Day counts", also 0 to 1. label: what a screen reader says
export function fillPicture(fill, { line = null, label = "" } = {}) {
  const { window: shape, top, bottom, filling = liquid, extra, down, under = "", ice = "" } = current();
  const id = `window-${count++}`;
  const y = down ? top + line * (bottom - top) : bottom - line * (bottom - top);
  // To fill from the top, we flip the same water upside down
  const place = down ? `translate(0 ${bottom + 8}) scale(1 -1)` : `translate(0 ${top - 6})`;
  return `
    <svg class="fill-picture ${fill >= 1 ? "full" : ""}" viewBox="0 0 100 100" style="--fill:${fill}; --tall:${bottom - top}px" ${label ? `role="img" aria-label="${label}"` : `aria-hidden="true"`}>
      <clipPath id="${id}"><path d="${shape}"/></clipPath>
      ${under}<path class="window" d="${shape}"/>${ice}
      <g clip-path="url(#${id})"><g transform="${place}"><g class="rise">${filling}</g></g>
        ${line === null ? "" : `<path class="goal" d="M0 ${y}H100"/>`}</g>
      <path class="edge" d="${shape}"/>${extra}
    </svg>`;
}

// Change how full a picture is. The "full" class switches on extras like the gola's drip.
export function setFill(place, fill) {
  const svg = place?.querySelector(".fill-picture");
  svg?.style.setProperty("--fill", fill);
  svg?.classList.toggle("full", fill >= 1);
}
