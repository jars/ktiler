const svgNS = "http://www.w3.org/2000/svg";
const motionQuery = matchMedia("(prefers-reduced-motion: no-preference)");

function mountLogoAccessory() {
  const brand = document.querySelector(".site-header .brand");
  if (!brand || brand.querySelector(".halloween-hat")) return;
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("class", "halloween-hat");
  svg.setAttribute("viewBox", "0 0 54 42");
  svg.setAttribute("width", "44");
  svg.setAttribute("height", "34");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = `
    <path d="M13 30L20 12C22 6.5 29 3 34 5.5C30.5 7 30 10.5 32.5 14.5L40 30Z"
          fill="#2d1f42" stroke="#1a1226" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M27.5 8.5L32.4 14.6L38.4 27L33 27Z" fill="#412d5e"/>
    <path d="M14.5 25.2H38.5L40 30H13Z" fill="#e06514" stroke="#1a1226" stroke-width="1.2" stroke-linejoin="round"/>
    <rect x="23" y="24.5" width="7" height="6" rx="1" fill="#f0b83a" stroke="#1a1226" stroke-width="1.1"/>
    <rect x="25" y="26.2" width="3" height="2.6" rx="0.4" fill="#2d1f42"/>
    <path d="M3.5 32.5C13 28 41 28 50.5 32.5C52 33.3 51.5 36.2 48.5 36.6C37.5 33.8 16.5 33.8 5.5 36.6C2.5 36.2 2 33.3 3.5 32.5Z"
          fill="#35254d" stroke="#1a1226" stroke-width="1.6" stroke-linejoin="round"/>
  `;
  brand.append(svg);
}

function mountHeaderGarland() {
  const header = document.querySelector(".site-header");
  if (!header || header.querySelector(".halloween-garland")) return;
  const host = document.createElement("div");
  host.className = "halloween-garland";
  host.setAttribute("aria-hidden", "true");
  header.append(host);

  let lastWidth = 0;
  function renderGarland() {
    const width = Math.max(240, Math.round(header.clientWidth));
    if (width === lastWidth) return;
    lastWidth = width;
    const count = Math.max(6, Math.min(24, Math.round(width / 58)));
    const step = width / count;
    let wire = "M0 1";
    let charms = "";
    for (let i = 0; i < count; i++) {
      const x1 = i * step;
      const x2 = (i + 1) * step;
      const mid = (x1 + x2) / 2;
      wire += ` Q${mid.toFixed(1)} 10.6 ${x2.toFixed(1)} 1`;
      const kind = i % 3;
      if (kind === 0) {
        charms += `
          <g class="halloween-charm" data-phase="0" transform="translate(${mid.toFixed(1)} 5.8)">
            <circle class="halloween-glow" cx="0" cy="8.4" r="7.2" fill="#ff943d"/>
            <path d="M0 1.2C0.2 2.4 0.6 3.2 0 4.2" fill="none" stroke="#3c6b2b" stroke-width="1.3" stroke-linecap="round"/>
            <ellipse cx="0" cy="8.2" rx="5.2" ry="4.2" fill="#e66a17" stroke="#8c3605" stroke-width="0.75"/>
            <path d="M-2.6 7.5L-1.6 6.2L-0.6 7.5ZM0.6 7.5L1.6 6.2L2.6 7.5ZM-2.2 9.5C-1 10.7 1 10.7 2.2 9.5Z" fill="#2b1830"/>
          </g>`;
      } else if (kind === 1) {
        charms += `
          <g transform="translate(${mid.toFixed(1)} 5.8)">
            <g class="halloween-charm" data-phase="2">
              <line x1="0" y1="0" x2="0" y2="5.4" stroke="#533d6e" stroke-width="0.9"/>
              <path d="M0 6.2L-1.6 4.8L-2.4 6.6C-4.8 5.2 -7.4 6.2 -8.2 8.2C-6.2 7.8 -4.4 8.6 -3.4 9.8C-2.2 8.8 -1 8.8 0 9.8C1 8.8 2.2 8.8 3.4 9.8C4.4 8.6 6.2 7.8 8.2 8.2C7.4 6.2 4.8 5.2 2.4 6.6L1.6 4.8Z"
                    fill="#3a2852" stroke="#1d132b" stroke-width="0.6" stroke-linejoin="round"/>
              <circle cx="-1" cy="7.2" r="0.55" fill="#f7c85c"/>
              <circle cx="1" cy="7.2" r="0.55" fill="#f7c85c"/>
            </g>
          </g>`;
      } else {
        charms += `
          <g class="halloween-charm" data-phase="1" transform="translate(${mid.toFixed(1)} 5.8)">
            <circle class="halloween-glow" cx="0" cy="8" r="6.8" fill="#b478f0"/>
            <rect x="-1.8" y="0" width="3.6" height="2.6" rx="0.7" fill="#2b1e3d"/>
            <path d="M-2 2.4C-3.2 5 -3.1 8.6 0 11.2C3.1 8.6 3.2 5 2 2.4Z" fill="#7d47b8" stroke="#47236e" stroke-width="0.75"/>
            <ellipse cx="-0.8" cy="5.6" rx="0.6" ry="1.5" fill="#f4e6ff" opacity="0.65"/>
          </g>`;
      }
    }
    host.innerHTML = `<svg viewBox="0 0 ${width} 26" aria-hidden="true">
      <path d="${wire}" fill="none" stroke="#3c2b52" stroke-width="1.25" stroke-linecap="round"/>
      ${charms}
    </svg>`;
  }

  renderGarland();
  if ("ResizeObserver" in window) {
    new ResizeObserver(renderGarland).observe(header);
  }
}

function mountAmbientCanvas() {
  if (document.querySelector(".halloween-ambient")) return;
  const canvas = document.createElement("canvas");
  canvas.className = "halloween-ambient";
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const leafTints = [
    "214, 96, 26",
    "222, 146, 36",
    "118, 68, 168",
    "168, 66, 38",
  ];

  let width = 0;
  let height = 0;
  let dpr = 1;
  let items = [];
  let rafId = 0;
  let lastTime = 0;

  function makeItem(randomPos = false) {
    const bat = Math.random() < 0.22;
    return {
      x: randomPos ? Math.random() * width : (bat ? -24 : Math.random() * width),
      y: randomPos ? Math.random() * height : (bat ? 60 + Math.random() * Math.max(120, height * 0.5) : -14 - Math.random() * 24),
      size: bat ? 6.5 + Math.random() * 3.5 : 3.4 + Math.random() * 2.4,
      speed: bat ? 24 + Math.random() * 20 : 16 + Math.random() * 18,
      swayAmp: bat ? 10 + Math.random() * 14 : 14 + Math.random() * 22,
      swayFreq: bat ? 1.1 + Math.random() * 0.8 : 0.45 + Math.random() * 0.6,
      phase: Math.random() * Math.PI * 2,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.65,
      alpha: bat ? 0.22 + Math.random() * 0.16 : 0.26 + Math.random() * 0.2,
      tint: leafTints[Math.floor(Math.random() * leafTints.length)],
      bat,
    };
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const target = Math.max(14, Math.min(32, Math.round(width / 44)));
    while (items.length < target) items.push(makeItem(true));
    if (items.length > target) items.length = target;
  }

  function drawBat(item, t) {
    const s = item.size;
    const flap = Math.sin(t * 7 + item.phase) * 0.35;
    const y = item.y + Math.sin(t * item.swayFreq + item.phase) * item.swayAmp;
    ctx.save();
    ctx.translate(item.x, y);
    ctx.fillStyle = `rgba(48, 32, 68, ${item.alpha})`;
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.2);
    ctx.quadraticCurveTo(-s * 0.6, -s * (0.75 + flap), -s * 1.15, -s * (0.1 - flap));
    ctx.quadraticCurveTo(-s * 0.55, s * 0.15, 0, s * 0.35);
    ctx.quadraticCurveTo(s * 0.55, s * 0.15, s * 1.15, -s * (0.1 - flap));
    ctx.quadraticCurveTo(s * 0.6, -s * (0.75 + flap), 0, -s * 0.2);
    ctx.fill();
    ctx.restore();
  }

  function drawLeaf(item, x) {
    const s = item.size;
    ctx.save();
    ctx.translate(x, item.y);
    ctx.rotate(item.angle);
    ctx.fillStyle = `rgba(${item.tint}, ${item.alpha})`;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.quadraticCurveTo(s * 0.85, -s * 0.15, 0, s);
    ctx.quadraticCurveTo(-s * 0.85, -s * 0.15, 0, -s);
    ctx.fill();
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
      if (item.bat) {
        item.x += item.speed * dt;
        if (item.x > width + 26) Object.assign(item, makeItem(false));
        else drawBat(item, t);
      } else {
        item.y += item.speed * dt;
        item.angle += item.spin * dt;
        const x = item.x + Math.sin(t * item.swayFreq + item.phase) * item.swayAmp;
        if (item.y > height + 16) Object.assign(item, makeItem(false));
        else drawLeaf(item, x);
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

function mountHeaderGreeting() {
  const brand = document.querySelector(".site-header .brand");
  if (!brand || brand.parentElement?.querySelector(".halloween-greeting")) return;
  const greeting = document.createElement("p");
  greeting.className = "halloween-greeting";
  greeting.innerHTML = `<svg class="halloween-pumpkin" viewBox="0 0 18 16" width="15" height="13" aria-hidden="true"><path class="pumpkin-stem" d="M9 4.2C9.1 2.4 10 1.4 11.4 1.2" fill="none" stroke-width="1.6" stroke-linecap="round"/><ellipse class="pumpkin-body" cx="9" cy="9.6" rx="7.2" ry="5.4"/><path class="pumpkin-face" d="M5.4 8.6L6.8 6.8L8.1 8.6ZM9.9 8.6L11.2 6.8L12.6 8.6ZM5.7 11.1L7.1 12.1L8.3 11.2L9.7 12.1L10.9 11.2L12.3 11.1C11.4 13 6.6 13 5.7 11.1Z"/></svg><span>Happy Halloween!</span>`;
  brand.after(greeting);
}

function init() {
  mountHeaderGreeting();
  mountLogoAccessory();
  mountHeaderGarland();
  mountAmbientCanvas();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init, { once: true });
} else {
  init();
}
