const svgNS = "http://www.w3.org/2000/svg";
const motionQuery = matchMedia("(prefers-reduced-motion: no-preference)");

function mountLogoAccessory() {
  const brand = document.querySelector(".site-header .brand");
  if (!brand || brand.querySelector(".persian-new-year-emblem")) return;
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("class", "persian-new-year-emblem");
  svg.setAttribute("viewBox", "0 0 46 42");
  svg.setAttribute("width", "38");
  svg.setAttribute("height", "35");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = `
    <g stroke="#eab328" stroke-width="1.6" stroke-linecap="round">
      <line x1="23" y1="2.5" x2="23" y2="7"/>
      <line x1="12.5" y1="6.5" x2="15.5" y2="10"/>
      <line x1="33.5" y1="6.5" x2="30.5" y2="10"/>
      <line x1="7" y1="15.5" x2="11.2" y2="17"/>
      <line x1="39" y1="15.5" x2="34.8" y2="17"/>
    </g>
    <path d="M16 33C10 29.5 7.5 23.5 9.5 19.5C13.8 21.5 17.5 25.5 20 31.5Z"
          fill="#2d8a52" stroke="#162e35" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M30 33C36 29.5 38.5 23.5 36.5 19.5C32.2 21.5 28.5 25.5 26 31.5Z"
          fill="#1b878c" stroke="#162e35" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M23 32.5C15.5 32.5 12 25.8 13.8 14.8C17.2 16 19.8 18.6 21.2 21.2L23 11.2L24.8 21.2C26.2 18.6 28.8 16 32.2 14.8C34 25.8 30.5 32.5 23 32.5Z"
          fill="#c9324b" stroke="#162e35" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M19.8 23.5C20.4 18.4 21.6 14.2 23 11.5C24.4 14.2 25.6 18.4 26.2 23.5C24.8 26.2 21.2 26.2 19.8 23.5Z"
          fill="#e64d63"/>
    <circle cx="23" cy="33.5" r="2.6" fill="#eab328" stroke="#162e35" stroke-width="1.3"/>
  `;
  brand.append(svg);
}

function mountHeaderGarland() {
  const header = document.querySelector(".site-header");
  if (!header || header.querySelector(".persian-new-year-garland")) return;
  const host = document.createElement("div");
  host.className = "persian-new-year-garland";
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
      const kind = i % 3;
      if (kind === 0) {
        charms += `
          <g transform="translate(${mid.toFixed(1)} 5.7)">
            <g class="persian-new-year-charm" data-phase="0">
              <circle class="persian-new-year-glow" cx="0" cy="8.2" r="7" fill="#5fd4d9"/>
              <line x1="0" y1="0" x2="0" y2="3" stroke="#176d75" stroke-width="0.95"/>
              <g transform="translate(0 8.2)">
                <rect x="-3.4" y="-3.4" width="6.8" height="6.8" fill="#138491" stroke="#084c56" stroke-width="0.65"/>
                <rect x="-3.4" y="-3.4" width="6.8" height="6.8" transform="rotate(45)" fill="#1ca3ad" stroke="#084c56" stroke-width="0.65"/>
                <circle cx="0" cy="0" r="1.7" fill="#f0bd3a"/>
                <circle cx="0" cy="0" r="0.65" fill="#fff8de"/>
              </g>
            </g>
          </g>`;
      } else if (kind === 1) {
        charms += `
          <g transform="translate(${mid.toFixed(1)} 5.7)">
            <g class="persian-new-year-charm" data-phase="1">
              <line x1="0" y1="0" x2="0" y2="3.2" stroke="#2d7a47" stroke-width="1"/>
              <path d="M0 12.2C-3.4 12.2 -4.6 8.8 -3.6 4.4C-2.1 5 -1.1 6.1 -0.6 7.1L0 3.2L0.6 7.1C1.1 6.1 2.1 5 3.6 4.4C4.6 8.8 3.4 12.2 0 12.2Z"
                    fill="#cc334d" stroke="#7d192b" stroke-width="0.7" stroke-linejoin="round"/>
              <path d="M-2.2 11.4C-1 12.5 1 12.5 2.2 11.4" fill="none" stroke="#2d7a47" stroke-width="1.1" stroke-linecap="round"/>
            </g>
          </g>`;
      } else {
        charms += `
          <g transform="translate(${mid.toFixed(1)} 5.7)">
            <g class="persian-new-year-charm" data-phase="2">
              <circle class="persian-new-year-glow" cx="0" cy="8.2" r="6.8" fill="#ffd96b"/>
              <line x1="0" y1="0" x2="0" y2="3" stroke="#996d12" stroke-width="0.95"/>
              <g transform="translate(0 8.2)">
                <circle cx="0" cy="0" r="4.1" fill="#eab528" stroke="#94680c" stroke-width="0.75"/>
                <path d="M0 -2.6L0.7 -0.7L2.6 0L0.7 0.7L0 2.6L-0.7 0.7L-2.6 0L-0.7 -0.7Z" fill="#0c6975"/>
                <circle cx="0" cy="0" r="0.85" fill="#fff9e3"/>
              </g>
            </g>
          </g>`;
      }
    }
    host.innerHTML = `<svg viewBox="0 0 ${width} 26" aria-hidden="true">
      <path d="${wire}" fill="none" stroke="#2d7a47" stroke-width="1.2" stroke-linecap="round"/>
      ${charms}
    </svg>`;
  }

  renderGarland();
  if ("ResizeObserver" in window) {
    new ResizeObserver(renderGarland).observe(header);
  }
}

function mountAmbientCanvas() {
  if (document.querySelector(".persian-new-year-ambient")) return;
  const canvas = document.createElement("canvas");
  canvas.className = "persian-new-year-ambient";
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const petalTints = [
    "226, 134, 152",
    "242, 182, 192",
    "48, 162, 168",
    "88, 174, 122",
  ];

  let width = 0;
  let height = 0;
  let dpr = 1;
  let items = [];
  let rafId = 0;
  let lastTime = 0;

  function makeItem(randomY = false) {
    const star = Math.random() < 0.34;
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -14 - Math.random() * 24,
      r: star ? 3.4 + Math.random() * 1.8 : 2.8 + Math.random() * 2,
      speed: 14 + Math.random() * 16,
      swayAmp: 12 + Math.random() * 18,
      swayFreq: 0.42 + Math.random() * 0.56,
      phase: Math.random() * Math.PI * 2,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.55,
      alpha: star ? 0.32 + Math.random() * 0.22 : 0.26 + Math.random() * 0.2,
      tint: petalTints[Math.floor(Math.random() * petalTints.length)],
      star,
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

  function drawSunSpark(item, x) {
    const r = item.r;
    ctx.save();
    ctx.translate(x, item.y);
    ctx.rotate(item.angle);
    ctx.fillStyle = `rgba(224, 168, 34, ${item.alpha})`;
    for (let i = 0; i < 2; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-r * 0.65, -r * 0.65, r * 1.3, r * 1.3);
    }
    ctx.fillStyle = `rgba(255, 248, 220, ${Math.min(1, item.alpha + 0.28)})`;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPetal(item, x) {
    const r = item.r;
    ctx.save();
    ctx.translate(x, item.y);
    ctx.rotate(item.angle);
    ctx.fillStyle = `rgba(${item.tint}, ${item.alpha})`;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.1);
    ctx.quadraticCurveTo(r * 0.85, -r * 0.15, 0, r * 1.05);
    ctx.quadraticCurveTo(-r * 0.85, -r * 0.15, 0, -r * 1.1);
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
      } else if (item.star) {
        drawSunSpark(item, x);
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
  if (!brand || brand.parentElement?.querySelector(".persian-new-year-greeting")) return;
  const greeting = document.createElement("p");
  greeting.className = "persian-new-year-greeting";
  greeting.innerHTML = `<svg class="persian-new-year-star-icon" viewBox="0 0 18 18" width="14" height="14" aria-hidden="true"><rect class="pny-star-outer" x="4" y="4" width="10" height="10" rx="0.6"/><rect class="pny-star-outer" x="4" y="4" width="10" height="10" rx="0.6" transform="rotate(45 9 9)"/><circle class="pny-star-inner" cx="9" cy="9" r="3.2"/><circle class="pny-star-dot" cx="9" cy="9" r="1.2"/></svg><span>Happy Nowruz!</span>`;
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
