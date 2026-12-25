const svgNS = "http://www.w3.org/2000/svg";
const motionQuery = matchMedia("(prefers-reduced-motion: no-preference)");

const ELEMENT_KEYS = ["wood", "fire", "earth", "metal", "water"];
const ANIMAL_KEYS = [
  "rat", "ox", "tiger", "rabbit", "dragon", "snake",
  "horse", "goat", "monkey", "rooster", "dog", "pig",
];

const ELEMENTS = {
  wood: {
    label: "Wood",
    ring: "#2f9e66",
    glow: "#6ed9a0",
    coinRing: "#258756",
    cord: "#23734a",
    paperCut: "#f8fbf6",
    icon: `<path d="M9 14.6V7.5" stroke="#1e6b45" stroke-width="1.5" stroke-linecap="round"/><path d="M9 9.5C5.2 9.4 3 6.8 3.2 3.2C6.8 3 9.2 5.2 9 9.5Z" fill="#2c9660"/><path d="M9 7.8C12.4 7.7 14.6 5.4 14.4 2.2C11.2 2 9 4.2 9 7.8Z" fill="#1e6b45"/>`,
    primaryTints: ["214, 58, 72", "232, 118, 134"],
    secondaryTints: ["42, 146, 92", "86, 178, 122", "218, 168, 42"],
    shape: "leaf",
  },
  fire: {
    label: "Fire",
    ring: "#f2a92e",
    glow: "#ffad42",
    coinRing: "#d98218",
    cord: "#b57d14",
    paperCut: "#fdf9f3",
    icon: `<path d="M9 1.6C11.2 4.6 13.8 6.8 13.8 10.4C13.8 13.2 11.7 15.2 9 15.2C6.3 15.2 4.2 13.2 4.2 10.4C4.2 8.2 5.4 6.4 6.6 5C6.5 6.8 7.5 7.6 8.1 7.6C7.7 5.5 8.2 3.3 9 1.6Z" fill="#d63b1e"/><path d="M9 7.8C10.2 9.2 11.1 10.4 11.1 11.9C11.1 13.1 10.2 14 9 14C7.8 14 6.9 13.1 6.9 11.9C6.9 10.4 7.8 9.2 9 7.8Z" fill="#f7c948"/>`,
    primaryTints: ["214, 52, 62", "232, 114, 128", "242, 166, 174"],
    secondaryTints: ["232, 132, 34", "245, 194, 66"],
    shape: "ember",
  },
  earth: {
    label: "Earth",
    ring: "#d99b26",
    glow: "#f5c85c",
    coinRing: "#b87a14",
    cord: "#996a1c",
    paperCut: "#fbf8f1",
    icon: `<path d="M2 13.6L6.6 5.8L9.6 10.4L11.8 7.4L16 13.6Z" fill="#a66814"/><path d="M6.6 5.8L8.4 8.6L6.6 8.2L5.1 8.8Z" fill="#f5cd68"/>`,
    primaryTints: ["204, 138, 30", "226, 174, 54", "178, 96, 36"],
    secondaryTints: ["214, 152, 38", "184, 114, 42"],
    shape: "ginkgo",
  },
  metal: {
    label: "Metal",
    ring: "#d6dde8",
    glow: "#e6ecf7",
    coinRing: "#6c7b94",
    cord: "#78859c",
    paperCut: "#f8f9fb",
    icon: `<path d="M9 1.8L11.2 6.8L16.2 9L11.2 11.2L9 16.2L6.8 11.2L1.8 9L6.8 6.8Z" fill="#52627a"/><path d="M9 4.5L10.3 7.7L13.5 9L10.3 10.3L9 13.5L7.7 10.3L4.5 9L7.7 7.7Z" fill="#e8c468"/>`,
    primaryTints: ["112, 128, 152", "158, 170, 190"],
    secondaryTints: ["224, 180, 64", "194, 204, 220"],
    shape: "sparkle",
  },
  water: {
    label: "Water",
    ring: "#5cb2eb",
    glow: "#7bc8fa",
    coinRing: "#256aa3",
    cord: "#235c8f",
    paperCut: "#f5f9fc",
    icon: `<path d="M9 2C9 2 4.2 7.5 4.2 10.8C4.2 13.5 6.3 15.4 9 15.4C11.7 15.4 13.8 13.5 13.8 10.8C13.8 7.5 9 2 9 2Z" fill="#1f639c"/><path d="M7.1 10.5C7.1 11.9 7.9 13 9.2 13.3" fill="none" stroke="#b8e2ff" stroke-width="1.3" stroke-linecap="round"/>`,
    primaryTints: ["42, 114, 178", "96, 166, 224", "214, 72, 92"],
    secondaryTints: ["62, 146, 214", "134, 194, 240"],
    shape: "drop",
  },
};

const ANIMAL_LABELS = {
  rat: "Rat",
  ox: "Ox",
  tiger: "Tiger",
  rabbit: "Rabbit",
  dragon: "Dragon",
  snake: "Snake",
  horse: "Horse",
  goat: "Goat",
  monkey: "Monkey",
  rooster: "Rooster",
  dog: "Dog",
  pig: "Pig",
};

// Paper-cut gold & ivory Zodiac animal silhouettes centered inside the (23, 22) medallion.
const ANIMAL_ART = {
  rat: `
    <circle cx="15.5" cy="15.2" r="4.1" fill="#fff2cc" stroke="#471717" stroke-width="1"/>
    <circle cx="30.5" cy="15.2" r="4.1" fill="#fff2cc" stroke="#471717" stroke-width="1"/>
    <circle cx="15.7" cy="15.4" r="2.1" fill="#f0a290"/>
    <circle cx="30.3" cy="15.4" r="2.1" fill="#f0a290"/>
    <path d="M16 19.2C16 15.6 19 14.2 23 14.2C27 14.2 30 15.6 30 19.2C30 23.6 26.2 28.4 23 29.2C19.8 28.4 16 23.6 16 19.2Z" fill="#fff2cc" stroke="#471717" stroke-width="1"/>
    <circle cx="19.8" cy="21" r="1.2" fill="#321414"/>
    <circle cx="26.2" cy="21" r="1.2" fill="#321414"/>
    <circle cx="23" cy="28.3" r="1.6" fill="#d94545"/>
    <path d="M14.5 24.4L18.5 25M14.8 26.6L18.8 26.3M31.5 24.4L27.5 25M31.2 26.6L27.2 26.3" stroke="#471717" stroke-width="0.9" stroke-linecap="round"/>
  `,
  ox: `
    <path d="M15.6 17.5C12.2 15.8 11.4 12.6 13.4 10.6C13.8 12.8 15.4 14.2 17.8 14.8Z" fill="#f5c542" stroke="#471717" stroke-width="0.9" stroke-linejoin="round"/>
    <path d="M30.4 17.5C33.8 15.8 34.6 12.6 32.6 10.6C32.2 12.8 30.6 14.2 28.2 14.8Z" fill="#f5c542" stroke="#471717" stroke-width="0.9" stroke-linejoin="round"/>
    <ellipse cx="14.2" cy="19.8" rx="2.7" ry="1.6" transform="rotate(-18 14.2 19.8)" fill="#fff2cc" stroke="#471717" stroke-width="0.9"/>
    <ellipse cx="31.8" cy="19.8" rx="2.7" ry="1.6" transform="rotate(18 31.8 19.8)" fill="#fff2cc" stroke="#471717" stroke-width="0.9"/>
    <path d="M16.2 18.2C16.2 15 19 14 23 14C27 14 29.8 15 29.8 18.2L29 25.4C28.7 28 26.2 29.4 23 29.4C19.8 29.4 17.3 28 17 25.4Z" fill="#fff2cc" stroke="#471717" stroke-width="1"/>
    <ellipse cx="23" cy="26.2" rx="5.4" ry="3.2" fill="#f5d2a4" stroke="#471717" stroke-width="0.8"/>
    <circle cx="20.1" cy="20.4" r="1.2" fill="#321414"/>
    <circle cx="25.9" cy="20.4" r="1.2" fill="#321414"/>
    <circle cx="21" cy="25.8" r="0.8" fill="#471717"/>
    <circle cx="25" cy="25.8" r="0.8" fill="#471717"/>
    <circle cx="23" cy="29.4" r="2.1" fill="none" stroke="#f5c542" stroke-width="1.3"/>
  `,
  tiger: `
    <circle cx="15.8" cy="15.2" r="3" fill="#f5b83d" stroke="#471717" stroke-width="1"/>
    <circle cx="30.2" cy="15.2" r="3" fill="#f5b83d" stroke="#471717" stroke-width="1"/>
    <circle cx="23" cy="22.4" r="8.2" fill="#f5b83d" stroke="#471717" stroke-width="1"/>
    <ellipse cx="23" cy="25.6" rx="4.4" ry="3.2" fill="#fff4d6"/>
    <path d="M20.6 16.4H25.4M21.2 18.2H24.8M20.6 20H25.4M23 16.4V20" stroke="#471717" stroke-width="1" stroke-linecap="round"/>
    <path d="M15.4 21.5L17.8 22.1M15.6 24L18 24M30.6 21.5L28.2 22.1M30.4 24L28 24" stroke="#471717" stroke-width="1" stroke-linecap="round"/>
    <circle cx="19.6" cy="22.2" r="1.15" fill="#321414"/>
    <circle cx="26.4" cy="22.2" r="1.15" fill="#321414"/>
    <path d="M21.8 24.4H24.2L23 25.9Z" fill="#471717"/>
    <path d="M23 25.9C22.4 27 21.4 27.2 20.8 26.8M23 25.9C23.6 27 24.6 27.2 25.2 26.8" fill="none" stroke="#471717" stroke-width="0.85" stroke-linecap="round"/>
  `,
  rabbit: `
    <ellipse cx="19.2" cy="14.4" rx="2.4" ry="5.6" transform="rotate(-10 19.2 14.4)" fill="#fff5d9" stroke="#471717" stroke-width="1"/>
    <ellipse cx="26.8" cy="14.4" rx="2.4" ry="5.6" transform="rotate(10 26.8 14.4)" fill="#fff5d9" stroke="#471717" stroke-width="1"/>
    <ellipse cx="19.3" cy="14.6" rx="1.1" ry="3.4" transform="rotate(-10 19.3 14.6)" fill="#f29b9b"/>
    <ellipse cx="26.7" cy="14.6" rx="1.1" ry="3.4" transform="rotate(10 26.7 14.6)" fill="#f29b9b"/>
    <ellipse cx="23" cy="24.4" rx="7.6" ry="6.2" fill="#fff5d9" stroke="#471717" stroke-width="1"/>
    <circle cx="19.8" cy="23.4" r="1.2" fill="#321414"/>
    <circle cx="26.2" cy="23.4" r="1.2" fill="#321414"/>
    <ellipse cx="23" cy="25.5" rx="1.3" ry="0.9" fill="#d95264"/>
    <path d="M23 26.4C22.4 27.5 21.4 27.8 20.8 27.4M23 26.4C23.6 27.5 24.6 27.8 25.2 27.4" fill="none" stroke="#471717" stroke-width="0.85" stroke-linecap="round"/>
  `,
  dragon: `
    <path d="M18.2 15.5L15.4 10.6M16.8 13L14.2 13.2M27.8 15.5L30.6 10.6M29.2 13L31.8 13.2" stroke="#f5c542" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M14.2 19.2L16.5 16.5L19.5 14.5H26.5L29.5 16.5L31.8 19.2L30.2 22.8L31.6 25.4L28.5 26.2L26.5 29.2H19.5L17.5 26.2L14.4 25.4L15.8 22.8Z" fill="#f5c542" stroke="#471717" stroke-width="1" stroke-linejoin="round"/>
    <path d="M17.8 19.5C17.8 17 20 16 23 16C26 16 28.2 17 28.2 19.5L27.4 26.2C27.2 27.8 25.4 28.8 23 28.8C20.6 28.8 18.8 27.8 18.6 26.2Z" fill="#fff2cc" stroke="#471717" stroke-width="0.9"/>
    <path d="M18.8 19.4L21.5 20.6M27.2 19.4L24.5 20.6" stroke="#471717" stroke-width="1.1" stroke-linecap="round"/>
    <circle cx="20.4" cy="21.4" r="1.1" fill="#321414"/>
    <circle cx="25.6" cy="21.4" r="1.1" fill="#321414"/>
    <circle cx="21.4" cy="25.2" r="0.85" fill="#471717"/>
    <circle cx="24.6" cy="25.2" r="0.85" fill="#471717"/>
    <path d="M18.6 26.4C16 27.4 14.6 29.4 13.4 28.6M27.4 26.4C30 27.4 31.4 29.4 32.6 28.6" fill="none" stroke="#fff2cc" stroke-width="1.2" stroke-linecap="round"/>
  `,
  snake: `
    <path d="M15.8 29.2C14.2 26.4 17.4 24.4 23 24.4C28.8 24.4 31 22 29.4 19.4C27.8 16.8 20.5 18.4 19 15.6C17.8 13.4 20.8 11.4 24.6 12.2C27.4 12.8 28.4 14.6 26.4 15.8" fill="none" stroke="#471717" stroke-width="5.2" stroke-linecap="round"/>
    <path d="M15.8 29.2C14.2 26.4 17.4 24.4 23 24.4C28.8 24.4 31 22 29.4 19.4C27.8 16.8 20.5 18.4 19 15.6C17.8 13.4 20.8 11.4 24.6 12.2C27.4 12.8 28.4 14.6 26.4 15.8" fill="none" stroke="#f5c542" stroke-width="3.4" stroke-linecap="round"/>
    <ellipse cx="25.8" cy="14" rx="3.8" ry="2.6" fill="#fff2cc" stroke="#471717" stroke-width="0.9"/>
    <circle cx="26.4" cy="13.4" r="0.95" fill="#321414"/>
    <path d="M29.4 14.2L31.8 13.8M31.8 13.8L33 12.9M31.8 13.8L32.9 14.9" stroke="#ffdf7a" stroke-width="0.9" stroke-linecap="round"/>
    <path d="M18.2 29.2H28.8" stroke="#f5c542" stroke-width="2.6" stroke-linecap="round"/>
  `,
  horse: `
    <path d="M14.4 28.8C14.2 23.2 15.6 17.2 19.6 13.8L21.2 10.6L23.4 13.2L25.6 11L25.8 14.4C28.4 16 30.8 18.8 32 21.8C32.6 23.3 31.2 25 29.4 24.8L25.8 23.8L25.4 29.2Z" fill="#fff2cc" stroke="#471717" stroke-width="1" stroke-linejoin="round"/>
    <path d="M19.2 14.2C16.2 15.2 14.4 17.8 13.4 20.8C15.2 20.2 16.4 20.6 17.2 21.6C15.4 22.4 14.2 24.2 13.8 26.6" fill="none" stroke="#f5c542" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="25.4" cy="17.8" r="1.15" fill="#321414"/>
    <circle cx="30" cy="22.4" r="0.8" fill="#471717"/>
    <path d="M27.6 23.8L30.8 23.6" stroke="#471717" stroke-width="0.8" stroke-linecap="round"/>
  `,
  goat: `
    <path d="M19.2 15.4C17 11.4 13.4 11.2 12.4 14.4C14.2 13.8 16.2 14.6 17.4 16.6Z" fill="#f5c542" stroke="#471717" stroke-width="0.9" stroke-linejoin="round"/>
    <path d="M26.8 15.4C29 11.4 32.6 11.2 33.6 14.4C31.8 13.8 29.8 14.6 28.6 16.6Z" fill="#f5c542" stroke="#471717" stroke-width="0.9" stroke-linejoin="round"/>
    <ellipse cx="14.8" cy="19.6" rx="2.6" ry="1.4" transform="rotate(-24 14.8 19.6)" fill="#fff2cc" stroke="#471717" stroke-width="0.9"/>
    <ellipse cx="31.2" cy="19.6" rx="2.6" ry="1.4" transform="rotate(24 31.2 19.6)" fill="#fff2cc" stroke="#471717" stroke-width="0.9"/>
    <path d="M17.4 18.2C17.4 15.4 19.8 14.4 23 14.4C26.2 14.4 28.6 15.4 28.6 18.2L27.2 26.2C26.7 28.2 25 29.2 23 29.2C21 29.2 19.3 28.2 18.8 26.2Z" fill="#fff5d9" stroke="#471717" stroke-width="1"/>
    <path d="M21 29.1L23 32.6L25 29.1Z" fill="#f5c542" stroke="#471717" stroke-width="0.8" stroke-linejoin="round"/>
    <circle cx="20.4" cy="21" r="1.1" fill="#321414"/>
    <circle cx="25.6" cy="21" r="1.1" fill="#321414"/>
    <path d="M21.8 25.6L23 26.8L24.2 25.6" fill="none" stroke="#471717" stroke-width="0.9" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  monkey: `
    <circle cx="13.6" cy="21.4" r="3.2" fill="#f2b966" stroke="#471717" stroke-width="1"/>
    <circle cx="32.4" cy="21.4" r="3.2" fill="#f2b966" stroke="#471717" stroke-width="1"/>
    <circle cx="23" cy="21.8" r="8.2" fill="#d98934" stroke="#471717" stroke-width="1"/>
    <path d="M23 18C21.5 16 17.8 16.4 17.6 19.6C17.4 21.8 18.4 22.8 17.8 24.4C17.4 26.8 19.8 28.8 23 28.8C26.2 28.8 28.6 26.8 28.2 24.4C27.6 22.8 28.6 21.8 28.4 19.6C28.2 16.4 24.5 16 23 18Z" fill="#fff2cc"/>
    <circle cx="20.4" cy="20.4" r="1.15" fill="#321414"/>
    <circle cx="25.6" cy="20.4" r="1.15" fill="#321414"/>
    <path d="M20.2 25.2C21.6 26.7 24.4 26.7 25.8 25.2" fill="none" stroke="#471717" stroke-width="1" stroke-linecap="round"/>
  `,
  rooster: `
    <path d="M18.6 15.8C17.6 13.2 19.8 11.4 21.4 13.2C22 10.6 24.8 10.8 25 13.4C26.8 11.8 28.8 13.8 27 16Z" fill="#ffcf4d" stroke="#471717" stroke-width="0.9" stroke-linejoin="round"/>
    <path d="M16.2 29.2C15.8 24.8 16.8 18.8 19.8 16.4C22.4 14.4 27 15.4 28.4 19C29.2 21.2 28.4 24.6 26.4 26.2L26.8 29.2Z" fill="#fff5d9" stroke="#471717" stroke-width="1" stroke-linejoin="round"/>
    <path d="M28.2 18.8L33 20.6L28.2 22.2Z" fill="#f5b82e" stroke="#471717" stroke-width="0.9" stroke-linejoin="round"/>
    <path d="M27.4 22.4C28.6 23.6 28.2 26 26.6 25.8C25.6 25.6 25.8 23.8 26.6 22.6Z" fill="#e64545" stroke="#471717" stroke-width="0.8"/>
    <circle cx="25" cy="19.2" r="1.15" fill="#321414"/>
    <path d="M16.8 25.6L19.4 24.4L21.4 26.2L23.6 24.6L26 26" fill="none" stroke="#f5b82e" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  dog: `
    <path d="M15.8 16.8C12.8 18 11.8 22.6 13.2 26.4C14.4 27.6 16.4 26.4 17 24Z" fill="#d99345" stroke="#471717" stroke-width="1" stroke-linejoin="round"/>
    <path d="M30.2 16.8C33.2 18 34.2 22.6 32.8 26.4C31.6 27.6 29.6 26.4 29 24Z" fill="#d99345" stroke="#471717" stroke-width="1" stroke-linejoin="round"/>
    <circle cx="23" cy="21.8" r="7.8" fill="#fff2cc" stroke="#471717" stroke-width="1"/>
    <circle cx="19.8" cy="20.6" r="1.2" fill="#321414"/>
    <circle cx="26.2" cy="20.6" r="1.2" fill="#321414"/>
    <path d="M21.4 23.2H24.6L23 25Z" fill="#321414"/>
    <path d="M20.6 26.4C21.8 27.4 24.2 27.4 25.4 26.4" fill="none" stroke="#471717" stroke-width="0.95" stroke-linecap="round"/>
    <path d="M22 27.1C22 28.7 24 28.7 24 27.1Z" fill="#e65a6a"/>
  `,
  pig: `
    <path d="M15.2 18.6C13.6 15.2 15.2 12.6 18.6 14.4Z" fill="#ffd9cc" stroke="#471717" stroke-width="1" stroke-linejoin="round"/>
    <path d="M30.8 18.6C32.4 15.2 30.8 12.6 27.4 14.4Z" fill="#ffd9cc" stroke="#471717" stroke-width="1" stroke-linejoin="round"/>
    <circle cx="23" cy="22.4" r="8.2" fill="#ffe6dc" stroke="#471717" stroke-width="1"/>
    <circle cx="19.6" cy="20.2" r="1.2" fill="#321414"/>
    <circle cx="26.4" cy="20.2" r="1.2" fill="#321414"/>
    <ellipse cx="23" cy="24.6" rx="4.2" ry="2.8" fill="#f5a9a2" stroke="#471717" stroke-width="0.9"/>
    <ellipse cx="21.5" cy="24.6" rx="0.8" ry="1.2" fill="#471717"/>
    <ellipse cx="24.5" cy="24.6" rx="0.8" ry="1.2" fill="#471717"/>
  `,
};

function resolveZodiac() {
  const ds = document.documentElement.dataset;
  const year = /^\d{4}$/.test(ds.themeYear ?? "") ? Number(ds.themeYear) : new Date().getFullYear();
  const elementKey = Object.hasOwn(ELEMENTS, ds.themeElement)
    ? ds.themeElement
    : ELEMENT_KEYS[Math.floor((((year - 4) % 10 + 10) % 10) / 2)];
  const animalKey = Object.hasOwn(ANIMAL_ART, ds.themeAnimal)
    ? ds.themeAnimal
    : ANIMAL_KEYS[((year - 4) % 12 + 12) % 12];
  return {
    year,
    elementKey,
    animalKey,
    element: ELEMENTS[elementKey],
    animalLabel: ANIMAL_LABELS[animalKey],
  };
}

function mountLogoAccessory(zodiac) {
  const brand = document.querySelector(".site-header .brand");
  if (!brand || brand.querySelector(".chinese-new-year-crest")) return;
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("class", "chinese-new-year-crest");
  svg.setAttribute("viewBox", "0 0 46 48");
  svg.setAttribute("width", "40");
  svg.setAttribute("height", "42");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = `
    <circle cx="23" cy="4.2" r="2.2" fill="none" stroke="#eab328" stroke-width="1.5"/>
    <circle cx="23" cy="22" r="16.2" fill="#c92128" stroke="#321818" stroke-width="1.5"/>
    <circle cx="23" cy="22" r="13.8" fill="none" stroke="${zodiac.element.ring}" stroke-width="1.4" stroke-dasharray="3.2 1.8"/>
    ${ANIMAL_ART[zodiac.animalKey]}
    <rect x="19.5" y="37.2" width="7" height="2.4" rx="0.8" fill="#eab328" stroke="#321818" stroke-width="0.9"/>
    <path d="M23 39.6V46M21 39.8L20.1 45M25 39.8L25.9 45" stroke="#b31e24" stroke-width="1.4" stroke-linecap="round"/>
  `;
  brand.append(svg);
}

function mountHeaderGarland(zodiac) {
  const header = document.querySelector(".site-header");
  if (!header || header.querySelector(".chinese-new-year-garland")) return;
  const host = document.createElement("div");
  host.className = "chinese-new-year-garland";
  host.setAttribute("aria-hidden", "true");
  header.append(host);

  let lastWidth = 0;
  function renderGarland() {
    const width = Math.max(240, Math.round(header.clientWidth));
    if (width === lastWidth) return;
    lastWidth = width;
    const count = Math.max(6, Math.min(26, Math.round(width / 56)));
    const step = width / count;
    let wire = "M0 1";
    let charms = "";
    for (let i = 0; i < count; i++) {
      const x1 = i * step;
      const x2 = (i + 1) * step;
      const mid = (x1 + x2) / 2;
      wire += ` Q${mid.toFixed(1)} 10.4 ${x2.toFixed(1)} 1`;
      if (i % 2 === 0) {
        const phase = i % 4;
        charms += `
          <g transform="translate(${mid.toFixed(1)} 5.7)">
            <g class="chinese-new-year-charm" data-phase="${phase}">
              <circle class="chinese-new-year-glow" cx="0" cy="8.5" r="7.4" fill="${zodiac.element.glow}"/>
              <line x1="0" y1="0" x2="0" y2="2.6" stroke="${zodiac.element.cord}" stroke-width="0.95"/>
              <rect x="-2.4" y="2.4" width="4.8" height="1.7" rx="0.6" fill="#eab328" stroke="#7c4e08" stroke-width="0.5"/>
              <ellipse cx="0" cy="8.2" rx="5.2" ry="4.4" fill="#d1242b" stroke="#7d1217" stroke-width="0.75"/>
              <ellipse cx="0" cy="8.2" rx="2.6" ry="4.2" fill="none" stroke="#f5cb5c" stroke-width="0.65"/>
              <rect x="-2.1" y="12.2" width="4.2" height="1.5" rx="0.5" fill="#eab328" stroke="#7c4e08" stroke-width="0.5"/>
              <path d="M0 13.7V17.4M-1.2 13.8L-1.7 16.8M1.2 13.8L1.7 16.8" stroke="#b31e24" stroke-width="0.85" stroke-linecap="round"/>
            </g>
          </g>`;
      } else {
        const phase = i % 4;
        charms += `
          <g transform="translate(${mid.toFixed(1)} 5.7)">
            <g class="chinese-new-year-charm" data-phase="${phase}">
              <line x1="0" y1="0" x2="0" y2="3" stroke="${zodiac.element.cord}" stroke-width="1"/>
              <circle cx="0" cy="7.6" r="4.6" fill="#eab528" stroke="${zodiac.element.coinRing}" stroke-width="1"/>
              <circle cx="0" cy="7.6" r="3" fill="none" stroke="#fff0bd" stroke-width="0.6" opacity="0.85"/>
              <rect x="-1.4" y="6.2" width="2.8" height="2.8" fill="${zodiac.element.paperCut}" stroke="${zodiac.element.coinRing}" stroke-width="0.65"/>
            </g>
          </g>`;
      }
    }
    host.innerHTML = `<svg viewBox="0 0 ${width} 28" aria-hidden="true">
      <path d="${wire}" fill="none" stroke="${zodiac.element.cord}" stroke-width="1.25" stroke-linecap="round"/>
      ${charms}
    </svg>`;
  }

  renderGarland();
  if ("ResizeObserver" in window) {
    new ResizeObserver(renderGarland).observe(header);
  }
}

function mountAmbientCanvas(zodiac) {
  if (document.querySelector(".chinese-new-year-ambient")) return;
  const canvas = document.createElement("canvas");
  canvas.className = "chinese-new-year-ambient";
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const { primaryTints, secondaryTints, shape } = zodiac.element;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let items = [];
  let rafId = 0;
  let lastTime = 0;

  function makeItem(randomY = false) {
    const primary = Math.random() < 0.44;
    const rises = shape === "ember" && !primary;
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : (rises ? height + 14 + Math.random() * 24 : -14 - Math.random() * 24),
      r: primary ? 3.8 + Math.random() * 2 : 2.8 + Math.random() * 1.9,
      speed: (rises ? -1 : 1) * (14 + Math.random() * 16),
      swayAmp: 12 + Math.random() * 18,
      swayFreq: 0.42 + Math.random() * 0.58,
      phase: Math.random() * Math.PI * 2,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.65,
      alpha: primary ? 0.28 + Math.random() * 0.2 : 0.32 + Math.random() * 0.22,
      tint: primary
        ? primaryTints[Math.floor(Math.random() * primaryTints.length)]
        : secondaryTints[Math.floor(Math.random() * secondaryTints.length)],
      primary,
    };
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const target = Math.max(14, Math.min(34, Math.round(width / 42)));
    while (items.length < target) items.push(makeItem(true));
    if (items.length > target) items.length = target;
  }

  function drawPlumBlossom(item, x) {
    const r = item.r;
    ctx.save();
    ctx.translate(x, item.y);
    ctx.rotate(item.angle);
    ctx.fillStyle = `rgba(${item.tint}, ${item.alpha})`;
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58, r * 0.44, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = `rgba(242, 198, 72, ${Math.min(1, item.alpha + 0.3)})`;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawElementParticle(item, x, t) {
    const r = item.r;
    ctx.save();
    ctx.translate(x, item.y);
    ctx.fillStyle = `rgba(${item.tint}, ${item.alpha})`;
    if (shape === "leaf") {
      ctx.rotate(item.angle);
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.25);
      ctx.quadraticCurveTo(r * 0.72, -r * 0.1, 0, r * 1.25);
      ctx.quadraticCurveTo(-r * 0.72, -r * 0.1, 0, -r * 1.25);
      ctx.fill();
    } else if (shape === "ginkgo") {
      ctx.rotate(item.angle);
      ctx.beginPath();
      ctx.moveTo(0, r * 0.85);
      ctx.lineTo(-r * 1.05, -r * 0.45);
      ctx.quadraticCurveTo(0, -r * 1.2, r * 1.05, -r * 0.45);
      ctx.closePath();
      ctx.fill();
    } else if (shape === "sparkle") {
      ctx.rotate(item.angle);
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.3);
      ctx.quadraticCurveTo(r * 0.2, -r * 0.2, r * 1.3, 0);
      ctx.quadraticCurveTo(r * 0.2, r * 0.2, 0, r * 1.3);
      ctx.quadraticCurveTo(-r * 0.2, r * 0.2, -r * 1.3, 0);
      ctx.quadraticCurveTo(-r * 0.2, -r * 0.2, 0, -r * 1.3);
      ctx.fill();
    } else if (shape === "drop") {
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.15);
      ctx.quadraticCurveTo(r * 0.9, r * 0.2, 0, r * 1.05);
      ctx.quadraticCurveTo(-r * 0.9, r * 0.2, 0, -r * 1.15);
      ctx.fill();
    } else {
      const flutter = Math.max(0.32, Math.abs(Math.cos(t * 2.2 + item.phase)));
      ctx.rotate(item.angle);
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.15);
      ctx.lineTo(r * 0.72 * flutter, 0);
      ctx.lineTo(0, r * 1.15);
      ctx.lineTo(-r * 0.72 * flutter, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function tick(now) {
    rafId = 0;
    if (!canAnimate()) return;
    const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.05) : 0.016;
    lastTime = now;
    ctx.clearRect(0, 0, width, height);
    const t = now / 1000;
    for (const item of items) {
      item.y += item.speed * dt;
      item.angle += item.spin * dt;
      const x = item.x + Math.sin(t * item.swayFreq + item.phase) * item.swayAmp;
      const offscreen = item.speed > 0 ? item.y > height + 16 : item.y < -16;
      if (offscreen) {
        Object.assign(item, makeItem(false));
      } else if (item.primary) {
        drawPlumBlossom(item, x);
      } else {
        drawElementParticle(item, x, t);
      }
    }
    rafId = requestAnimationFrame(tick);
  }

  const canAnimate = () => motionQuery.matches && !document.hidden;
  function update() {
    if (canAnimate()) {
      if (!rafId) {
        lastTime = 0;
        rafId = requestAnimationFrame(tick);
      }
      return;
    }
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    ctx.clearRect(0, 0, width, height);
  }

  resize();
  window.addEventListener("resize", resize);
  motionQuery.addEventListener("change", update);
  document.addEventListener("visibilitychange", update);
  update();
}

function mountHeaderGreeting(zodiac) {
  const brand = document.querySelector(".site-header .brand");
  if (!brand || brand.parentElement?.querySelector(".chinese-new-year-greeting")) return;
  const greeting = document.createElement("p");
  greeting.className = "chinese-new-year-greeting";
  greeting.innerHTML = `<svg class="chinese-new-year-lantern-icon" viewBox="0 0 18 20" width="14" height="15" aria-hidden="true"><rect class="cny-icon-gold" x="6" y="1.4" width="6" height="2.2" rx="0.7"/><ellipse class="cny-icon-body" cx="9" cy="8.8" rx="6.6" ry="5.4"/><ellipse class="cny-icon-rib" cx="9" cy="8.8" rx="3.4" ry="5.1"/><rect class="cny-icon-gold" x="6.4" y="13.6" width="5.2" height="2" rx="0.6"/><path class="cny-icon-tassel" d="M9 15.6V19M7.2 15.8L6.6 18.4M10.8 15.8L11.4 18.4"/></svg><span>Happy Chinese New Year!</span><span class="chinese-new-year-sep" aria-hidden="true">·</span><span class="chinese-new-year-zodiac"><svg class="chinese-new-year-element-icon" viewBox="0 0 18 18" width="13" height="13" aria-hidden="true">${zodiac.element.icon}</svg><span>Year of the ${zodiac.element.label} ${zodiac.animalLabel}</span></span>`;
  brand.after(greeting);
}

function init() {
  const zodiac = resolveZodiac();
  mountHeaderGreeting(zodiac);
  mountLogoAccessory(zodiac);
  mountHeaderGarland(zodiac);
  mountAmbientCanvas(zodiac);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init, { once: true });
} else {
  init();
}
