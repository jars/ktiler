const svgNS = "http://www.w3.org/2000/svg";
const motionQuery = matchMedia("(prefers-reduced-motion: no-preference)");

function mountLogoAccessory() {
  const brand = document.querySelector(".site-header .brand");
  if (!brand || brand.querySelector(".st-patricks-hat")) return;
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("class", "st-patricks-hat");
  svg.setAttribute("viewBox", "0 0 48 40");
  svg.setAttribute("width", "38");
  svg.setAttribute("height", "32");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = `
    <path d="M12 29L15 8C19 6 29 6 33 8L36 29Z" fill="#1e8047" stroke="#1a3324" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M27 7.2L32.8 8L35.4 24.5L30.2 24.5Z" fill="#166336"/>
    <path d="M12.8 23.2H35.2L36 29H12Z" fill="#1a3324"/>
    <rect x="20" y="22.4" width="8" height="7.2" rx="1.2" fill="#eab326" stroke="#1a3324" stroke-width="1.2"/>
    <rect x="22.3" y="24.5" width="3.4" height="3" rx="0.5" fill="#1a3324"/>
    <path d="M5.5 29.8C13 26.8 35 26.8 42.5 29.8C44 30.5 43.8 33.4 41.4 34C33 31.8 15 31.8 6.6 34C4.2 33.4 4 30.5 5.5 29.8Z"
          fill="#249452" stroke="#1a3324" stroke-width="1.6" stroke-linejoin="round"/>
  `;
  brand.append(svg);
}

function mountHeaderGarland() {
  const header = document.querySelector(".site-header");
  if (!header || header.querySelector(".st-patricks-garland")) return;
  const host = document.createElement("div");
  host.className = "st-patricks-garland";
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
      wire += ` Q${mid.toFixed(1)} 10.2 ${x2.toFixed(1)} 1`;
      if (i % 2 === 0) {
        const green = i % 4 === 0 ? "#1f8549" : "#30a660";
        charms += `
          <g class="st-patricks-charm" data-phase="0" transform="translate(${mid.toFixed(1)} 5.6)">
            <line x1="0" y1="0" x2="0" y2="3" stroke="#1f5e39" stroke-width="1"/>
            <g transform="translate(0 7.4)">
              <circle cx="0" cy="-2.5" r="2.4" fill="${green}" stroke="#124a29" stroke-width="0.65"/>
              <circle cx="-2.4" cy="0.8" r="2.4" fill="${green}" stroke="#124a29" stroke-width="0.65"/>
              <circle cx="2.4" cy="0.8" r="2.4" fill="${green}" stroke="#124a29" stroke-width="0.65"/>
              <circle cx="0" cy="0" r="1.4" fill="${green}"/>
              <path d="M0 1.4C0 3.2 0.8 4.4 1.8 5" fill="none" stroke="#124a29" stroke-width="1" stroke-linecap="round"/>
            </g>
          </g>`;
      } else {
        charms += `
          <g class="st-patricks-charm" data-phase="1" transform="translate(${mid.toFixed(1)} 5.6)">
            <line x1="0" y1="0" x2="0" y2="2.6" stroke="#8a6510" stroke-width="1"/>
            <circle cx="0" cy="7.2" r="4.3" fill="#eab528" stroke="#946a0c" stroke-width="0.85"/>
            <circle cx="0" cy="7.2" r="2.7" fill="none" stroke="#fff3c4" stroke-width="0.7" opacity="0.8"/>
            <circle cx="-1.3" cy="5.7" r="0.8" fill="#ffffff" opacity="0.7"/>
          </g>`;
      }
    }
    host.innerHTML = `<svg viewBox="0 0 ${width} 24" aria-hidden="true">
      <path d="${wire}" fill="none" stroke="#25613e" stroke-width="1.2" stroke-linecap="round"/>
      ${charms}
    </svg>`;
  }

  renderGarland();
  if ("ResizeObserver" in window) {
    new ResizeObserver(renderGarland).observe(header);
  }
}

function mountAmbientCanvas() {
  if (document.querySelector(".st-patricks-ambient")) return;
  const canvas = document.createElement("canvas");
  canvas.className = "st-patricks-ambient";
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let items = [];
  let rafId = 0;
  let lastTime = 0;

  function makeItem(randomY = false) {
    const clover = Math.random() < 0.42;
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -14 - Math.random() * 24,
      r: clover ? 3.2 + Math.random() * 1.8 : 2.2 + Math.random() * 1.6,
      speed: 15 + Math.random() * 16,
      swayAmp: 10 + Math.random() * 18,
      swayFreq: 0.45 + Math.random() * 0.6,
      phase: Math.random() * Math.PI * 2,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.5,
      alpha: clover ? 0.28 + Math.random() * 0.2 : 0.32 + Math.random() * 0.22,
      clover,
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

  function drawClover(item, x) {
    const r = item.r;
    ctx.save();
    ctx.translate(x, item.y);
    ctx.rotate(item.angle);
    ctx.fillStyle = `rgba(34, 138, 76, ${item.alpha})`;
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 - Math.PI / 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = `rgba(23, 105, 58, ${item.alpha})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, r * 0.5);
    ctx.lineTo(r * 0.4, r * 1.6);
    ctx.stroke();
    ctx.restore();
  }

  function drawSparkle(item, x) {
    const r = item.r * 1.4;
    ctx.save();
    ctx.translate(x, item.y);
    ctx.rotate(item.angle);
    ctx.fillStyle = `rgba(218, 162, 28, ${item.alpha})`;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(r * 0.18, -r * 0.18, r, 0);
    ctx.quadraticCurveTo(r * 0.18, r * 0.18, 0, r);
    ctx.quadraticCurveTo(-r * 0.18, r * 0.18, -r, 0);
    ctx.quadraticCurveTo(-r * 0.18, -r * 0.18, 0, -r);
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
      } else if (item.clover) {
        drawClover(item, x);
      } else {
        drawSparkle(item, x);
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
  if (!brand || brand.parentElement?.querySelector(".st-patricks-greeting")) return;
  const greeting = document.createElement("p");
  greeting.className = "st-patricks-greeting";
  greeting.innerHTML = `<svg class="st-patricks-clover" viewBox="0 0 18 18" width="14" height="14" aria-hidden="true"><path class="clover-leaf" d="M9 9C6.8 6.4 6.5 2.4 9 1.6C11.5 2.4 11.2 6.4 9 9ZM9 9C6.4 6.8 2.4 6.5 1.6 9C2.4 11.5 6.4 11.2 9 9ZM9 9C11.6 6.8 15.6 6.5 16.4 9C15.6 11.5 11.6 11.2 9 9Z"/><path class="clover-stem" d="M9 9C9 12.2 10 14.6 11.8 16.2" fill="none" stroke-width="1.6" stroke-linecap="round"/></svg><span>Happy St. Patrick’s Day!</span>`;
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
