const svgNS = "http://www.w3.org/2000/svg";
const motionQuery = matchMedia("(prefers-reduced-motion: no-preference)");

function mountSantaHat() {
  const brand = document.querySelector(".site-header .brand");
  if (!brand || brand.querySelector(".christmas-hat")) return;
  const hat = document.createElementNS(svgNS, "svg");
  hat.setAttribute("class", "christmas-hat");
  hat.setAttribute("viewBox", "0 0 50 38");
  hat.setAttribute("width", "40");
  hat.setAttribute("height", "30");
  hat.setAttribute("aria-hidden", "true");
  hat.innerHTML = `
    <path d="M13 26.5C14 19.5 16 14.5 19.2 12C14.2 12.2 9.8 15.2 7.2 19.6L14.2 21.4C15.2 18.8 16.8 17 18.8 16.2"
          fill="#a11e27" stroke="#1e3142" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M40.5 26.5C39.6 13.5 31.8 5.2 21.6 6C13.4 6.6 7.8 12.2 6.2 18.8C9.8 19.2 13 17.6 15.6 15.2C14 18.2 13.2 22 13 26.5Z"
          fill="#c92d36" stroke="#1e3142" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M25.5 7.4C32.4 8.2 37.4 14.4 38.6 24.8L34.2 24.8C33.4 16.5 29.8 10.6 25.5 7.4Z"
          fill="#a82129"/>
    <circle cx="6.2" cy="19.6" r="4.3" fill="#ffffff" stroke="#1e3142" stroke-width="1.5"/>
    <path d="M11 26.5C17.4 23.6 35.8 23.6 42.2 26.5C44.1 27.4 43.9 31.7 41.4 32.4C34.2 30.2 19 30.2 11.8 32.4C9.3 31.7 9.1 27.4 11 26.5Z"
          fill="#ffffff" stroke="#1e3142" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M12.6 30.8C19.6 29 33.6 29 40.6 30.8" fill="none" stroke="#d5e2ee" stroke-width="1.4" stroke-linecap="round"/>
  `;
  brand.append(hat);
}

function mountHeaderLights() {
  const header = document.querySelector(".site-header");
  if (!header || header.querySelector(".christmas-lights")) return;
  const host = document.createElement("div");
  host.className = "christmas-lights";
  host.setAttribute("aria-hidden", "true");
  header.append(host);

  const palette = [
    { fill: "#d63740", glow: "#ff6b72", stroke: "#8f1f26" },
    { fill: "#e6a622", glow: "#ffd666", stroke: "#9e6b0c" },
    { fill: "#238b52", glow: "#52d189", stroke: "#145934" },
    { fill: "#2d7ec2", glow: "#74beff", stroke: "#1a5180" },
  ];

  let lastWidth = 0;
  function renderStrand() {
    const width = Math.max(240, Math.round(header.clientWidth));
    if (width === lastWidth) return;
    lastWidth = width;
    const count = Math.max(6, Math.min(28, Math.round(width / 54)));
    const step = width / count;
    let wire = "M0 0.8";
    let bulbs = "";
    for (let i = 0; i < count; i++) {
      const x1 = i * step;
      const x2 = (i + 1) * step;
      const mid = (x1 + x2) / 2;
      wire += ` Q${mid.toFixed(1)} 10.6 ${x2.toFixed(1)} 0.8`;
      const color = palette[i % palette.length];
      const tilt = i % 2 === 0 ? -4 : 4;
      const y = 5.7;
      bulbs += `
        <g class="christmas-bulb" data-phase="${i % 4}" transform="translate(${mid.toFixed(1)} ${y}) rotate(${tilt})">
          <circle class="christmas-bulb-glow" cx="0" cy="7.5" r="7.2" fill="${color.glow}"/>
          <rect x="-2" y="-0.6" width="4" height="3" rx="0.8" fill="#27473a"/>
          <path class="christmas-bulb-body" d="M-2.2 2.2C-3.4 4.8 -3.3 8.8 0 11.4C3.3 8.8 3.4 4.8 2.2 2.2Z"
                fill="${color.fill}" stroke="${color.stroke}" stroke-width="0.75"/>
          <ellipse cx="-0.9" cy="5.5" rx="0.65" ry="1.6" fill="#ffffff" opacity="0.62"/>
        </g>`;
    }
    host.innerHTML = `<svg viewBox="0 0 ${width} 24" aria-hidden="true">
      <path d="${wire}" fill="none" stroke="#2c4d3f" stroke-width="1.25" stroke-linecap="round"/>
      ${bulbs}
    </svg>`;
  }

  renderStrand();
  if ("ResizeObserver" in window) {
    new ResizeObserver(renderStrand).observe(header);
  }
}

function mountSnowfall() {
  if (document.querySelector(".christmas-snow")) return;
  const canvas = document.createElement("canvas");
  canvas.className = "christmas-snow";
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let flakes = [];
  let rafId = 0;
  let lastTime = 0;

  function makeFlake(randomY = false) {
    const crystal = Math.random() < 0.34;
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -12 - Math.random() * 24,
      r: crystal ? 3.8 + Math.random() * 2.4 : 1.5 + Math.random() * 1.8,
      speed: crystal ? 16 + Math.random() * 14 : 20 + Math.random() * 22,
      swayAmp: 8 + Math.random() * 16,
      swayFreq: 0.45 + Math.random() * 0.65,
      phase: Math.random() * Math.PI * 2,
      angle: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.55,
      alpha: crystal ? 0.42 + Math.random() * 0.24 : 0.32 + Math.random() * 0.26,
      crystal,
    };
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const target = Math.max(18, Math.min(46, Math.round(width / 32)));
    while (flakes.length < target) flakes.push(makeFlake(true));
    if (flakes.length > target) flakes.length = target;
  }

  function drawCrystal(flake, x) {
    ctx.save();
    ctx.translate(x, flake.y);
    ctx.rotate(flake.angle);
    ctx.strokeStyle = `rgba(98, 144, 188, ${flake.alpha})`;
    ctx.lineWidth = 1;
    ctx.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(flake.r, 0);
      if (flake.r > 4.6) {
        const b = flake.r * 0.62;
        const arm = flake.r * 0.26;
        ctx.moveTo(b, 0);
        ctx.lineTo(b + arm * 0.7, -arm * 0.7);
        ctx.moveTo(b, 0);
        ctx.lineTo(b + arm * 0.7, arm * 0.7);
      }
      ctx.stroke();
    }
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, flake.alpha + 0.32)})`;
    ctx.beginPath();
    ctx.arc(0, 0, 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawDot(flake, x) {
    const gradient = ctx.createRadialGradient(x, flake.y, 0, x, flake.y, flake.r * 1.4);
    gradient.addColorStop(0, `rgba(255, 255, 255, ${Math.min(1, flake.alpha + 0.35)})`);
    gradient.addColorStop(0.55, `rgba(148, 184, 218, ${flake.alpha * 0.85})`);
    gradient.addColorStop(1, "rgba(148, 184, 218, 0)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, flake.y, flake.r * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  function tick(now) {
    rafId = 0;
    if (!canAnimate()) return;
    const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.05) : 0.016;
    lastTime = now;
    ctx.clearRect(0, 0, width, height);
    const t = now / 1000;
    for (const flake of flakes) {
      flake.y += flake.speed * dt;
      flake.angle += flake.spin * dt;
      const x = flake.x + Math.sin(t * flake.swayFreq + flake.phase) * flake.swayAmp;
      if (flake.y > height + 12) {
        Object.assign(flake, makeFlake(false));
      } else if (flake.crystal) {
        drawCrystal(flake, x);
      } else {
        drawDot(flake, x);
      }
    }
    rafId = requestAnimationFrame(tick);
  }

  const canAnimate = () => motionQuery.matches && !document.hidden;

  function updateSnow() {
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
  motionQuery.addEventListener("change", updateSnow);
  document.addEventListener("visibilitychange", updateSnow);
  updateSnow();
}

function mountHeaderGreeting() {
  const brand = document.querySelector(".site-header .brand");
  if (!brand || brand.parentElement?.querySelector(".christmas-greeting")) return;
  const greeting = document.createElement("p");
  greeting.className = "christmas-greeting";
  greeting.innerHTML = `<svg class="christmas-holly" viewBox="0 0 22 14" width="18" height="12" aria-hidden="true"><path class="holly-leaf" d="M11 8C8.5 3.5 4.2 2.2 1.2 4.2c1.2 1.6 1 3.2-.2 4.6 2.5.3 4.1 1.6 4.7 3.7 2.2-.8 3.9-2.2 5.3-4.5Zm0 0c2.5-4.5 6.8-5.8 9.8-3.8-1.2 1.6-1 3.2.2 4.6-2.5.3-4.1 1.6-4.7 3.7-2.2-.8-3.9-2.2-5.3-4.5Z"/><circle class="holly-berry" cx="11" cy="7.6" r="2.1"/><circle class="holly-berry" cx="8.6" cy="9.7" r="1.7"/><circle class="holly-berry" cx="13.4" cy="9.7" r="1.7"/></svg><span>Merry Christmas!</span>`;
  brand.after(greeting);
}

function init() {
  mountHeaderGreeting();
  mountSantaHat();
  mountHeaderLights();
  mountSnowfall();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init, { once: true });
} else {
  init();
}
