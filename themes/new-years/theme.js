const svgNS = "http://www.w3.org/2000/svg";
const motionQuery = matchMedia("(prefers-reduced-motion: no-preference)");

function mountLogoAccessory() {
  const brand = document.querySelector(".site-header .brand");
  if (!brand || brand.querySelector(".new-years-hat")) return;
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("class", "new-years-hat");
  svg.setAttribute("viewBox", "0 0 46 42");
  svg.setAttribute("width", "38");
  svg.setAttribute("height", "34");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = `
    <path d="M9 34L22.5 8L37 34Z" fill="#1c3d72" stroke="#14233d" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M16.5 19.8L29.5 19.8L31.4 23.4L14.6 23.4Z" fill="#eab83e"/>
    <circle cx="22.5" cy="14.6" r="1.6" fill="#fff2c2"/>
    <circle cx="17.5" cy="28.2" r="1.6" fill="#eab83e"/>
    <circle cx="27.5" cy="28.2" r="1.6" fill="#fff2c2"/>
    <circle cx="22.5" cy="6.2" r="3.8" fill="#f0c146" stroke="#14233d" stroke-width="1.4"/>
    <circle cx="21.4" cy="5.2" r="1" fill="#fff8dc"/>
    <path d="M7.8 33.4C14 31.2 32 31.2 38.2 33.4C39.6 34 39.4 37.2 37 37.6C30.4 35.8 15.6 35.8 9 37.6C6.6 37.2 6.4 34 7.8 33.4Z"
          fill="#f0c146" stroke="#14233d" stroke-width="1.5" stroke-linejoin="round"/>
  `;
  brand.append(svg);
}

function mountHeaderGarland() {
  const header = document.querySelector(".site-header");
  if (!header || header.querySelector(".new-years-garland")) return;
  const host = document.createElement("div");
  host.className = "new-years-garland";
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
        const fill = i % 4 === 0 ? "#eab636" : "#f5d473";
        charms += `
          <g class="new-years-star" data-phase="${i % 3}" transform="translate(${mid.toFixed(1)} 5.7)">
            <circle class="new-years-glow" cx="0" cy="7.5" r="7" fill="#ffd96b"/>
            <line x1="0" y1="0" x2="0" y2="2.6" stroke="#997626" stroke-width="0.9"/>
            <path d="M0 2.2L1.5 6L5.3 7.5L1.5 9L0 12.8L-1.5 9L-5.3 7.5L-1.5 6Z"
                  fill="${fill}" stroke="#8f660e" stroke-width="0.7" stroke-linejoin="round"/>
            <circle cx="0" cy="7.5" r="1.1" fill="#fffaf0"/>
          </g>`;
      } else {
        charms += `
          <g class="new-years-star" data-phase="${i % 3}" transform="translate(${mid.toFixed(1)} 5.7)">
            <line x1="0" y1="0" x2="0" y2="2.4" stroke="#5c6e8f" stroke-width="0.9"/>
            <path d="M-3.8 2.4H3.8L0 11.4Z" fill="#1f4178" stroke="#13264a" stroke-width="0.75" stroke-linejoin="round"/>
            <circle cx="0" cy="5.6" r="1" fill="#f0c146"/>
          </g>`;
      }
    }
    host.innerHTML = `<svg viewBox="0 0 ${width} 24" aria-hidden="true">
      <path d="${wire}" fill="none" stroke="#a68129" stroke-width="1.2" stroke-linecap="round"/>
      ${charms}
    </svg>`;
  }

  renderGarland();
  if ("ResizeObserver" in window) {
    new ResizeObserver(renderGarland).observe(header);
  }
}

function mountAmbientCanvas() {
  if (document.querySelector(".new-years-ambient")) return;
  const canvas = document.createElement("canvas");
  canvas.className = "new-years-ambient";
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const tints = [
    "214, 158, 34",
    "236, 194, 82",
    "44, 78, 134",
    "132, 154, 188",
  ];

  let width = 0;
  let height = 0;
  let dpr = 1;
  let items = [];
  let rafId = 0;
  let lastTime = 0;

  function makeItem(randomY = false) {
    const star = Math.random() < 0.36;
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -14 - Math.random() * 24,
      size: star ? 3.8 + Math.random() * 2.2 : 2.6 + Math.random() * 2.4,
      speed: 16 + Math.random() * 18,
      swayAmp: 10 + Math.random() * 18,
      swayFreq: 0.45 + Math.random() * 0.65,
      phase: Math.random() * Math.PI * 2,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.85,
      alpha: star ? 0.34 + Math.random() * 0.24 : 0.28 + Math.random() * 0.22,
      tint: tints[Math.floor(Math.random() * tints.length)],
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
    const target = Math.max(16, Math.min(38, Math.round(width / 38)));
    while (items.length < target) items.push(makeItem(true));
    if (items.length > target) items.length = target;
  }

  function drawStar(item, x) {
    const r = item.size;
    ctx.save();
    ctx.translate(x, item.y);
    ctx.rotate(item.angle);
    ctx.fillStyle = `rgba(${item.tint}, ${item.alpha})`;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(r * 0.2, -r * 0.2, r, 0);
    ctx.quadraticCurveTo(r * 0.2, r * 0.2, 0, r);
    ctx.quadraticCurveTo(-r * 0.2, r * 0.2, -r, 0);
    ctx.quadraticCurveTo(-r * 0.2, -r * 0.2, 0, -r);
    ctx.fill();
    ctx.restore();
  }

  function drawConfetti(item, x, t) {
    const s = item.size;
    const flutter = Math.max(0.28, Math.abs(Math.cos(t * 2.4 + item.phase)));
    ctx.save();
    ctx.translate(x, item.y);
    ctx.rotate(item.angle);
    ctx.fillStyle = `rgba(${item.tint}, ${item.alpha})`;
    ctx.fillRect(-s * 0.8, -s * 0.35 * flutter, s * 1.6, s * 0.7 * flutter);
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
        drawStar(item, x);
      } else {
        drawConfetti(item, x, t);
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
  if (!brand || brand.parentElement?.querySelector(".new-years-greeting")) return;
  const greeting = document.createElement("p");
  greeting.className = "new-years-greeting";
  greeting.innerHTML = `<svg class="new-years-sparkle" viewBox="0 0 18 16" width="14" height="13" aria-hidden="true"><path class="sparkle-main" d="M7.5 1.2L8.9 5.9L13.6 7.3L8.9 8.7L7.5 13.4L6.1 8.7L1.4 7.3L6.1 5.9Z"/><path class="sparkle-accent" d="M14.2 1.6L14.9 3.6L16.9 4.3L14.9 5L14.2 7L13.5 5L11.5 4.3L13.5 3.6Z"/><circle class="sparkle-dot" cx="14" cy="12" r="1.2"/></svg><span>Happy New Year!</span>`;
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
