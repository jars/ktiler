const svgNS = "http://www.w3.org/2000/svg";
const motionQuery = matchMedia("(prefers-reduced-motion: no-preference)");

function mountLogoAccessory() {
  const brand = document.querySelector(".site-header .brand");
  if (!brand || brand.querySelector(".valentines-badge")) return;
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("class", "valentines-badge");
  svg.setAttribute("viewBox", "0 0 48 40");
  svg.setAttribute("width", "38");
  svg.setAttribute("height", "32");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = `
    <path d="M5 32L41 8" stroke="#c68638" stroke-width="2" stroke-linecap="round"/>
    <path d="M42.5 7L35.5 7.2L39.5 13Z" fill="#c68638" stroke="#381e2c" stroke-width="1" stroke-linejoin="round"/>
    <path d="M4.5 28.5L9.5 29L6 34.5" fill="none" stroke="#c68638" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M23.5 13.5C21.2 9.4 15.2 8.2 12 11.4C8.8 14.6 9.3 19.8 13.4 23.6L23.5 32.5L33.6 23.6C37.7 19.8 38.2 14.6 35 11.4C31.8 8.2 25.8 9.4 23.5 13.5Z"
          fill="#c92c54" stroke="#381e2c" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M15.4 13.8C13.6 15.2 13.4 17.5 14.6 19.4" fill="none" stroke="#ffd8e4" stroke-width="1.7" stroke-linecap="round"/>
  `;
  brand.append(svg);
}

function mountHeaderGarland() {
  const header = document.querySelector(".site-header");
  if (!header || header.querySelector(".valentines-garland")) return;
  const host = document.createElement("div");
  host.className = "valentines-garland";
  host.setAttribute("aria-hidden", "true");
  header.append(host);

  const colors = [
    { fill: "#c92c54", stroke: "#7a1632" },
    { fill: "#e87898", stroke: "#9e3b59" },
    { fill: "#f2b2c5", stroke: "#ad5d77" },
    { fill: "#d99a4a", stroke: "#8c5c1f" },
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
      wire += ` Q${mid.toFixed(1)} 10.4 ${x2.toFixed(1)} 1`;
      const color = colors[i % colors.length];
      charms += `
        <g transform="translate(${mid.toFixed(1)} 5.7)">
          <g class="valentines-pendant" data-phase="${i % 3}">
            <line x1="0" y1="0" x2="0" y2="2.6" stroke="#8a4b63" stroke-width="1"/>
            <path d="M0 4.4C-1.4 2.4 -4.6 2.5 -4.6 5.2C-4.6 7.6 -1.5 9.6 0 11.1C1.5 9.6 4.6 7.6 4.6 5.2C4.6 2.5 1.4 2.4 0 4.4Z"
                  fill="${color.fill}" stroke="${color.stroke}" stroke-width="0.75" stroke-linejoin="round"/>
            <circle cx="-1.7" cy="4.9" r="0.7" fill="#ffffff" opacity="0.58"/>
          </g>
        </g>`;
    }
    host.innerHTML = `<svg viewBox="0 0 ${width} 24" aria-hidden="true">
      <path d="${wire}" fill="none" stroke="#995b73" stroke-width="1.2" stroke-linecap="round"/>
      ${charms}
    </svg>`;
  }

  renderGarland();
  if ("ResizeObserver" in window) {
    new ResizeObserver(renderGarland).observe(header);
  }
}

function mountAmbientCanvas() {
  if (document.querySelector(".valentines-ambient")) return;
  const canvas = document.createElement("canvas");
  canvas.className = "valentines-ambient";
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const tints = [
    "201, 44, 84",
    "227, 118, 151",
    "240, 168, 190",
    "208, 146, 72",
  ];

  let width = 0;
  let height = 0;
  let dpr = 1;
  let items = [];
  let rafId = 0;
  let lastTime = 0;

  function makeItem(randomY = false) {
    const heart = Math.random() < 0.45;
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : height + 14 + Math.random() * 24,
      size: heart ? 4.4 + Math.random() * 2.8 : 2.6 + Math.random() * 2,
      speed: 14 + Math.random() * 16,
      swayAmp: 10 + Math.random() * 18,
      swayFreq: 0.45 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
      angle: (Math.random() - 0.5) * 0.5,
      spin: (Math.random() - 0.5) * 0.35,
      alpha: heart ? 0.28 + Math.random() * 0.2 : 0.24 + Math.random() * 0.18,
      tint: tints[Math.floor(Math.random() * tints.length)],
      heart,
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

  function drawHeart(item, x) {
    const s = item.size;
    ctx.save();
    ctx.translate(x, item.y);
    ctx.rotate(item.angle);
    ctx.fillStyle = `rgba(${item.tint}, ${item.alpha})`;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.28);
    ctx.bezierCurveTo(-s * 0.55, -s * 0.45, -s * 1.15, s * 0.25, 0, s * 1.05);
    ctx.bezierCurveTo(s * 1.15, s * 0.25, s * 0.55, -s * 0.45, 0, s * 0.28);
    ctx.fill();
    ctx.restore();
  }

  function drawPetal(item, x) {
    ctx.save();
    ctx.translate(x, item.y);
    ctx.rotate(item.angle);
    ctx.fillStyle = `rgba(${item.tint}, ${item.alpha})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, item.size * 0.9, item.size * 0.52, 0, 0, Math.PI * 2);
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
      item.y -= item.speed * dt;
      item.angle += item.spin * dt;
      const x = item.x + Math.sin(t * item.swayFreq + item.phase) * item.swayAmp;
      if (item.y < -16) {
        Object.assign(item, makeItem(false));
      } else if (item.heart) {
        drawHeart(item, x);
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
  if (!brand || brand.parentElement?.querySelector(".valentines-greeting")) return;
  const greeting = document.createElement("p");
  greeting.className = "valentines-greeting";
  greeting.innerHTML = `<svg class="valentines-hearts" viewBox="0 0 22 14" width="18" height="12" aria-hidden="true"><path class="heart-back" d="M15.4 3.4c-1.1 0-2 .6-2.4 1.4-.4-.8-1.3-1.4-2.4-1.4-1.5 0-2.6 1.2-2.6 2.7 0 2.5 3.4 4.4 5 5.7 1.6-1.3 5-3.2 5-5.7 0-1.5-1.1-2.7-2.6-2.7Z"/><path class="heart-front" d="M10.4 2.2c-1.3 0-2.3.7-2.8 1.6-.5-.9-1.5-1.6-2.8-1.6-1.8 0-3.1 1.4-3.1 3.2 0 3 4 5.2 5.9 6.7 1.9-1.5 5.9-3.7 5.9-6.7 0-1.8-1.3-3.2-3.1-3.2Z"/></svg><span>Happy Valentine’s Day!</span>`;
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
