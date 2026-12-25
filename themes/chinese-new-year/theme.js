const svgNS = "http://www.w3.org/2000/svg";
const motionQuery = matchMedia("(prefers-reduced-motion: no-preference)");

function mountLogoAccessory() {
  const brand = document.querySelector(".site-header .brand");
  if (!brand || brand.querySelector(".chinese-new-year-lantern")) return;
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("class", "chinese-new-year-lantern");
  svg.setAttribute("viewBox", "0 0 46 46");
  svg.setAttribute("width", "38");
  svg.setAttribute("height", "38");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = `
    <path d="M23 3.5V9" stroke="#996b0e" stroke-width="1.8" stroke-linecap="round"/>
    <circle cx="23" cy="4.2" r="2.2" fill="none" stroke="#d9a120" stroke-width="1.5"/>
    <rect x="16.2" y="8.5" width="13.6" height="4" rx="1.2" fill="#eab328" stroke="#321818" stroke-width="1.4"/>
    <ellipse cx="23" cy="22.5" rx="14.2" ry="11.2" fill="#cc2329" stroke="#321818" stroke-width="1.5"/>
    <ellipse cx="23" cy="22.5" rx="8.8" ry="10.8" fill="none" stroke="#f2c44e" stroke-width="1.2"/>
    <ellipse cx="23" cy="22.5" rx="3.8" ry="10.8" fill="none" stroke="#f2c44e" stroke-width="1"/>
    <path d="M23 18.2L26.8 22.5L23 26.8L19.2 22.5Z" fill="#f5c542" stroke="#871419" stroke-width="0.9"/>
    <rect x="16.8" y="32.5" width="12.4" height="3.8" rx="1.1" fill="#eab328" stroke="#321818" stroke-width="1.4"/>
    <path d="M23 36.3V43.5M20.6 36.5L19.6 42.4M25.4 36.5L26.4 42.4" stroke="#b31e24" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="23" cy="38.2" r="1.5" fill="#eab328"/>
  `;
  brand.append(svg);
}

function mountHeaderGarland() {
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
        const phase = (i / 2) % 2;
        charms += `
          <g class="chinese-new-year-charm" data-phase="${phase}" transform="translate(${mid.toFixed(1)} 5.7)">
            <circle class="chinese-new-year-glow" cx="0" cy="8.5" r="7.4" fill="#ffb84d"/>
            <line x1="0" y1="0" x2="0" y2="2.6" stroke="#a67312" stroke-width="0.95"/>
            <rect x="-2.4" y="2.4" width="4.8" height="1.7" rx="0.6" fill="#eab328" stroke="#7c4e08" stroke-width="0.5"/>
            <ellipse cx="0" cy="8.2" rx="5.2" ry="4.4" fill="#d1242b" stroke="#7d1217" stroke-width="0.75"/>
            <ellipse cx="0" cy="8.2" rx="2.6" ry="4.2" fill="none" stroke="#f5cb5c" stroke-width="0.65"/>
            <rect x="-2.1" y="12.2" width="4.2" height="1.5" rx="0.5" fill="#eab328" stroke="#7c4e08" stroke-width="0.5"/>
            <path d="M0 13.7V17.4M-1.2 13.8L-1.7 16.8M1.2 13.8L1.7 16.8" stroke="#b31e24" stroke-width="0.85" stroke-linecap="round"/>
          </g>`;
      } else {
        charms += `
          <g transform="translate(${mid.toFixed(1)} 5.7)">
            <g class="chinese-new-year-charm" data-phase="2">
              <line x1="0" y1="0" x2="0" y2="3" stroke="#9e2026" stroke-width="1"/>
              <circle cx="0" cy="7.6" r="4.5" fill="#eab528" stroke="#8f630a" stroke-width="0.85"/>
              <circle cx="0" cy="7.6" r="3.2" fill="none" stroke="#fff0bd" stroke-width="0.6" opacity="0.85"/>
              <rect x="-1.4" y="6.2" width="2.8" height="2.8" fill="#fdf9f3" stroke="#8f630a" stroke-width="0.6"/>
            </g>
          </g>`;
      }
    }
    host.innerHTML = `<svg viewBox="0 0 ${width} 28" aria-hidden="true">
      <path d="${wire}" fill="none" stroke="#b57d14" stroke-width="1.25" stroke-linecap="round"/>
      ${charms}
    </svg>`;
  }

  renderGarland();
  if ("ResizeObserver" in window) {
    new ResizeObserver(renderGarland).observe(header);
  }
}

function mountAmbientCanvas() {
  if (document.querySelector(".chinese-new-year-ambient")) return;
  const canvas = document.createElement("canvas");
  canvas.className = "chinese-new-year-ambient";
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const blossomTints = [
    "214, 52, 62",
    "232, 114, 128",
    "242, 166, 174",
  ];
  const goldTints = [
    "224, 166, 36",
    "242, 196, 78",
  ];

  let width = 0;
  let height = 0;
  let dpr = 1;
  let items = [];
  let rafId = 0;
  let lastTime = 0;

  function makeItem(randomY = false) {
    const blossom = Math.random() < 0.45;
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -14 - Math.random() * 24,
      r: blossom ? 3.8 + Math.random() * 2 : 2.6 + Math.random() * 1.8,
      speed: 14 + Math.random() * 16,
      swayAmp: 12 + Math.random() * 18,
      swayFreq: 0.42 + Math.random() * 0.58,
      phase: Math.random() * Math.PI * 2,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.65,
      alpha: blossom ? 0.28 + Math.random() * 0.2 : 0.34 + Math.random() * 0.22,
      tint: blossom
        ? blossomTints[Math.floor(Math.random() * blossomTints.length)]
        : goldTints[Math.floor(Math.random() * goldTints.length)],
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

  function drawGoldFleck(item, x, t) {
    const s = item.r;
    const flutter = Math.max(0.32, Math.abs(Math.cos(t * 2.2 + item.phase)));
    ctx.save();
    ctx.translate(x, item.y);
    ctx.rotate(item.angle);
    ctx.fillStyle = `rgba(${item.tint}, ${item.alpha})`;
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.15);
    ctx.lineTo(s * 0.72 * flutter, 0);
    ctx.lineTo(0, s * 1.15);
    ctx.lineTo(-s * 0.72 * flutter, 0);
    ctx.closePath();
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
        drawPlumBlossom(item, x);
      } else {
        drawGoldFleck(item, x, t);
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

function mountHeroGreeting() {
  const heading = document.querySelector("#hero-title");
  if (!heading || heading.parentElement?.querySelector(".chinese-new-year-greeting")) return;
  const greeting = document.createElement("p");
  greeting.className = "chinese-new-year-greeting";
  greeting.innerHTML = `<svg class="chinese-new-year-lantern-icon" viewBox="0 0 18 20" width="16" height="18" aria-hidden="true"><rect class="cny-icon-gold" x="6" y="1.4" width="6" height="2.2" rx="0.7"/><ellipse class="cny-icon-body" cx="9" cy="8.8" rx="6.6" ry="5.4"/><ellipse class="cny-icon-rib" cx="9" cy="8.8" rx="3.4" ry="5.1"/><rect class="cny-icon-gold" x="6.4" y="13.6" width="5.2" height="2" rx="0.6"/><path class="cny-icon-tassel" d="M9 15.6V19M7.2 15.8L6.6 18.4M10.8 15.8L11.4 18.4"/></svg><span>Happy Chinese New Year!</span>`;
  heading.before(greeting);
}

function init() {
  mountHeroGreeting();
  mountLogoAccessory();
  mountHeaderGarland();
  mountAmbientCanvas();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init, { once: true });
} else {
  init();
}
