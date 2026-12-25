const svgNS = "http://www.w3.org/2000/svg";
const motionQuery = matchMedia("(prefers-reduced-motion: no-preference)");

function mountLogoAccessory() {
  const brand = document.querySelector(".site-header .brand");
  if (!brand || brand.querySelector(".easter-ears")) return;
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("class", "easter-ears");
  svg.setAttribute("viewBox", "0 0 46 34");
  svg.setAttribute("width", "34");
  svg.setAttribute("height", "25");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = `
    <path d="M12 31C8.2 22 6 11 9.5 4.2C11.2 1.2 15.2 2 16.8 6.5C18.6 11.8 18.8 22 18.5 31Z"
          fill="#ffffff" stroke="#2a2440" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M13.5 27C11.3 20.5 10 12.2 11.7 7.2C12.7 5.5 14.3 6.2 15.1 9C16.2 13 16.3 20.5 16.2 27Z"
          fill="#f4b2c7"/>
    <path d="M27.2 31C26.4 22.5 27.6 12.2 31.8 6.6C34.2 3.4 39.2 4.6 39.6 8.4C40 12.2 37.8 15.4 34.8 15.8C34.2 21 33.4 26 32.8 31Z"
          fill="#ffffff" stroke="#2a2440" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M29.4 27C29 20.8 30 13.4 33 9.4C34.4 7.6 36.8 8.4 36.6 10.6C36.4 12.6 34.6 14 32.6 14.2C32 18.5 31.5 22.8 31.2 27Z"
          fill="#f4b2c7"/>
  `;
  brand.append(svg);
}

function mountHeaderGarland() {
  const header = document.querySelector(".site-header");
  if (!header || header.querySelector(".easter-garland")) return;
  const host = document.createElement("div");
  host.className = "easter-garland";
  host.setAttribute("aria-hidden", "true");
  header.append(host);

  const eggs = [
    { fill: "#ec92ab", stripe: "#fff4f8", stroke: "#a84c68" },
    { fill: "#7bc2e6", stripe: "#eef9ff", stroke: "#3e7fa3" },
    { fill: "#f2cd5c", stripe: "#fffbe6", stroke: "#ab871f" },
    { fill: "#ad92e3", stripe: "#f5f0ff", stroke: "#694fa1" },
    { fill: "#76ccaa", stripe: "#edfff7", stroke: "#388568" },
  ];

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
      wire += ` Q${mid.toFixed(1)} 10.2 ${x2.toFixed(1)} 1`;
      const egg = eggs[i % eggs.length];
      const pattern = i % 2 === 0
        ? `<path d="M-3.1 7.6L-1.4 6.1L0 7.6L1.4 6.1L3.1 7.6" fill="none" stroke="${egg.stripe}" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/>`
        : `<circle cx="-1.5" cy="7" r="0.85" fill="${egg.stripe}"/><circle cx="1.5" cy="7" r="0.85" fill="${egg.stripe}"/><circle cx="0" cy="9.4" r="0.85" fill="${egg.stripe}"/>`;
      charms += `
        <g transform="translate(${mid.toFixed(1)} 5.6)">
          <g class="easter-egg-charm" data-phase="${i % 3}">
            <line x1="0" y1="0" x2="0" y2="2.3" stroke="#6f877b" stroke-width="1"/>
            <path d="M0 2.2C-2.5 2.2 -4.1 5.6 -4.1 8.4C-4.1 10.7 -2.3 12.2 0 12.2C2.3 12.2 4.1 10.7 4.1 8.4C4.1 5.6 2.5 2.2 0 2.2Z"
                  fill="${egg.fill}" stroke="${egg.stroke}" stroke-width="0.75"/>
            ${pattern}
          </g>
        </g>`;
    }
    host.innerHTML = `<svg viewBox="0 0 ${width} 24" aria-hidden="true">
      <path d="${wire}" fill="none" stroke="#6c8f7d" stroke-width="1.2" stroke-linecap="round"/>
      ${charms}
    </svg>`;
  }

  renderGarland();
  if ("ResizeObserver" in window) {
    new ResizeObserver(renderGarland).observe(header);
  }
}

function mountAmbientCanvas() {
  if (document.querySelector(".easter-ambient")) return;
  const canvas = document.createElement("canvas");
  canvas.className = "easter-ambient";
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const tints = [
    "232, 140, 168",
    "162, 134, 218",
    "114, 186, 224",
    "236, 198, 78",
    "108, 196, 162",
  ];

  let width = 0;
  let height = 0;
  let dpr = 1;
  let items = [];
  let rafId = 0;
  let lastTime = 0;

  function makeItem(randomY = false) {
    const blossom = Math.random() < 0.34;
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -14 - Math.random() * 24,
      r: blossom ? 3.8 + Math.random() * 1.8 : 2.6 + Math.random() * 2,
      speed: 14 + Math.random() * 16,
      swayAmp: 12 + Math.random() * 20,
      swayFreq: 0.4 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.5,
      alpha: blossom ? 0.3 + Math.random() * 0.2 : 0.28 + Math.random() * 0.22,
      tint: tints[Math.floor(Math.random() * tints.length)],
      blossom,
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

  function drawBlossom(item, x) {
    const r = item.r;
    ctx.save();
    ctx.translate(x, item.y);
    ctx.rotate(item.angle);
    ctx.fillStyle = `rgba(${item.tint}, ${item.alpha})`;
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * r * 0.65, Math.sin(a) * r * 0.65, r * 0.48, r * 0.32, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = `rgba(240, 204, 82, ${Math.min(1, item.alpha + 0.25)})`;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPetal(item, x) {
    ctx.save();
    ctx.translate(x, item.y);
    ctx.rotate(item.angle);
    ctx.fillStyle = `rgba(${item.tint}, ${item.alpha})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, item.r * 1.15, item.r * 0.58, 0, 0, Math.PI * 2);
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
      item.y += item.speed * dt;
      item.angle += item.spin * dt;
      const x = item.x + Math.sin(t * item.swayFreq + item.phase) * item.swayAmp;
      if (item.y > height + 16) {
        Object.assign(item, makeItem(false));
      } else if (item.blossom) {
        drawBlossom(item, x);
      } else {
        drawPetal(item, x);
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
  if (!brand || brand.parentElement?.querySelector(".easter-greeting")) return;
  const greeting = document.createElement("p");
  greeting.className = "easter-greeting";
  greeting.innerHTML = `<svg class="easter-egg-icon" viewBox="0 0 16 18" width="12" height="14" aria-hidden="true"><path class="egg-shell" d="M8 1.2C4.6 1.2 2.2 6.6 2.2 10.8C2.2 14.4 4.8 16.8 8 16.8C11.2 16.8 13.8 14.4 13.8 10.8C13.8 6.6 11.4 1.2 8 1.2Z"/><path class="egg-stripe" d="M2.9 10.2L5.4 8.2L8 10.2L10.6 8.2L13.1 10.2" fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><circle class="egg-dot" cx="5.8" cy="13.2" r="1"/><circle class="egg-dot" cx="10.2" cy="13.2" r="1"/><circle class="egg-dot" cx="8" cy="5.4" r="1"/></svg><span>Happy Easter!</span>`;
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
