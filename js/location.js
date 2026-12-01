/* ════════════════════════════════════════════════════════════════
   WILDER ATLAS — location.js
   one engine, six expeditions.
   page config comes from the HTML: body[data-fx][data-fx2],
   #meter[data-from|to|decimals|prefix|suffix], #hudLive[data-*]
   ════════════════════════════════════════════════════════════════ */
(() => {
"use strict";

gsap.registerPlugin(ScrollTrigger, SplitText);
gsap.defaults({ ease: "power3.out" });
gsap.ticker.lagSmoothing(500, 33);
ScrollTrigger.config({ ignoreMobileResize: true });

const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
const isCoarse = matchMedia("(hover: none), (pointer: coarse)").matches;
const EMBEDDED = window.parent !== window;      // living inside the atlas iframe
const FAST = EMBEDDED || new URLSearchParams(location.search).has("fast");
const $  = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);

/* ────────────────────────────────────────────────
   SMOOTH SCROLL — Lenis + GSAP ticker marriage
   ──────────────────────────────────────────────── */
const lenis = new Lenis({
  duration: 1.35,
  easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
  smoothWheel: true,
  touchMultiplier: 1.6,
});
lenis.on("scroll", ScrollTrigger.update);
gsap.ticker.add(time => lenis.raf(time * 1000));
gsap.ticker.lagSmoothing(false);
lenis.stop(); // held shut until the preloader lifts

$$('a[href^="#"]').forEach(a => {
  a.addEventListener("click", e => {
    const target = $(a.getAttribute("href"));
    if (!target) return;
    e.preventDefault();
    lenis.scrollTo(target, { offset: 0, duration: 1.8 });
  });
});

/* ────────────────────────────────────────────────
   EMBEDDED MODE — talk to the atlas hub
   ──────────────────────────────────────────────── */
if (EMBEDDED) {
  document.body.classList.add("is-embedded");
  $$("[data-atlas]").forEach(a => a.addEventListener("click", e => {
    e.preventDefault();
    window.parent.postMessage({ type: "wilder:atlas" }, "*");
  }));
  addEventListener("keydown", e => {
    if (e.key === "Escape") window.parent.postMessage({ type: "wilder:atlas" }, "*");
  });
}

/* ────────────────────────────────────────────────
   PRELOADER — starfield canvas + counter
   ──────────────────────────────────────────────── */
const loader = {
  el: $("#preloader"),
  canvas: $("#loader-starfield"),
  pct: $("#loader-pct"),
  fill: $("#loader-fill"),
  count: $("#loader-count"),
};

const loaderMessages = [
  "plotting coordinates…",
  "checking the light…",
  "packing the lens…",
  "waiting for weather…",
  "reading the field guide…",
  "almost there…",
];

function starfield(canvas) {
  const ctx = canvas.getContext("2d");
  let stars = [], w = 0, h = 0, raf = 0, alive = true;
  function size() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    stars = Array.from({ length: Math.round((w * h) / 6500) }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      r: rand(.3, 1.4), a: rand(.1, .8), tw: rand(.008, .03), dir: Math.random() < .5 ? 1 : -1,
    }));
  }
  function frame() {
    if (!alive) return;
    ctx.clearRect(0, 0, w, h);
    for (const s of stars) {
      s.a += s.tw * s.dir;
      if (s.a <= .08 || s.a >= .85) s.dir *= -1;
      ctx.globalAlpha = s.a;
      ctx.fillStyle = "#EDE8DF";
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(frame);
  }
  size(); frame();
  addEventListener("resize", size);
  return () => { alive = false; cancelAnimationFrame(raf); };
}

let killLoaderStars = REDUCED ? null : starfield(loader.canvas);
if (REDUCED) loader.canvas && loader.canvas.remove();

function runPreloader() {
  if (REDUCED) {
    gsap.set(loader.el, { autoAlpha: 0, display: "none" });
    lenis.start();
    heroIntro(true);
    return;
  }
  const LOAD_DUR = FAST ? 1.0 : 2.6;      // quick when hopping between expeditions
  const state = { p: 0 };
  const tl = gsap.timeline();
  tl.to(state, {
    p: 100, duration: LOAD_DUR, ease: "power2.inOut",
    onUpdate() {
      const v = Math.round(state.p);
      loader.pct.textContent = String(v).padStart(2, "0");
      loader.fill.style.width = state.p + "%";
      loader.count.textContent = loaderMessages[Math.min(
        loaderMessages.length - 1, Math.floor(state.p / 100 * loaderMessages.length)
      )];
    },
  })
  .to(".loader-slot", {
    y: -46, autoAlpha: 0, duration: FAST ? .4 : .7, ease: "power3.in",
  }, "+=0.15")
  .to(loader.el, {
    clipPath: "inset(0 0 100% 0)", duration: FAST ? .7 : 1.05, ease: "power4.inOut",
    onStart() { heroIntro(false); },
    onComplete() {
      killLoaderStars && killLoaderStars();
      loader.el.style.display = "none";
      lenis.start();
      ScrollTrigger.refresh();
    },
  }, "-=0.15");
}

/* ────────────────────────────────────────────────
   HERO — mask intro + parallax
   ──────────────────────────────────────────────── */
function heroIntro(instant) {
  if (instant) return;
  gsap.set(".hero-title .w", { y: 0, yPercent: 110, rotate: 6 });
  gsap.set(".hero-sub-line span", { y: 0, yPercent: 105 });
  gsap.set(".hero-eyebrow", { opacity: 0 });
  gsap.set(".lochead", { y: -18, autoAlpha: 0 });
  const n = $$(".hero-title .w").length;
  const tl = gsap.timeline({ delay: FAST ? .2 : .35 });
  tl.fromTo(".hero-img", { scale: 1.3, y: 0, yPercent: 0 }, { scale: 1.18, duration: 3.2, ease: "power2.out" }, 0)
  .fromTo(".hero-title .w",
    { y: 0, yPercent: 110, rotate: 6 },
    { y: 0, yPercent: 0, rotate: 0, duration: 1.5, stagger: Math.min(.085, 0.5 / n), ease: "power4.out", immediateRender: false }, .1)
  .fromTo(".hero-sub-line span",
    { y: 0, yPercent: 105 },
    { y: 0, yPercent: 0, duration: 1.1, stagger: .12, ease: "power3.out", immediateRender: false }, "-=.9")
  .to(".hero-eyebrow", { opacity: 1, duration: 1 }, "-=.7")
  .to(".lochead", { y: 0, autoAlpha: 1, duration: 1.1 }, "-=.8");
}

function heroParallax() {
  gsap.to(".hero-img", {
    yPercent: 17, scale: 1.02,
    ease: "none",
    scrollTrigger: { trigger: ".loc-hero", start: "top top", end: "bottom top", scrub: true },
  });
  gsap.to(".hero-inner", {
    yPercent: -34, autoAlpha: 0,
    ease: "none",
    scrollTrigger: { trigger: ".loc-hero", start: "top top", end: "75% top", scrub: true },
  });
  gsap.to(".hero-foot", {
    autoAlpha: 0,
    ease: "none",
    scrollTrigger: { trigger: ".loc-hero", start: "top top", end: "18% top", scrub: true },
  });
  gsap.to(".lochead", {
    autoAlpha: 0,
    ease: "none",
    scrollTrigger: { trigger: ".loc-hero", start: "4% top", end: "18% top", scrub: true },
  });
}

/* ────────────────────────────────────────────────
   REVEALS — data-reveal generic
   ──────────────────────────────────────────────── */
function reveals() {
  $$("[data-reveal]").forEach(el => {
    ScrollTrigger.create({
      trigger: el, start: "top 88%", once: true,
      onEnter: () => el.closest(".panel, .loc-wander, .loc-stats")?.classList.add("is-inview"),
    });
  });
  $$(".stats-grid .stat").forEach((el, i) => {
    gsap.fromTo(el, { y: 44, autoAlpha: 0 }, {
      y: 0, autoAlpha: 1, duration: 1, ease: "power3.out",
      scrollTrigger: { trigger: el, start: "top 88%", once: true },
      delay: (i % 4) * 0.09,
    });
  });
}

/* ────────────────────────────────────────────────
   SPLIT LINES — headings
   ──────────────────────────────────────────────── */
function splitHeadings() {
  $$("[data-split]").forEach(el => {
    let split = null;
    try {
      split = new SplitText(el, { type: "words", wordsClass: "wch" });
    } catch (e) { return; }
    if (!split || !split.words || !split.words.length) return;
    for (const w of split.words) {
      const mask = document.createElement("span");
      mask.className = "wmask";
      w.parentNode.insertBefore(mask, w);
      mask.appendChild(w);
    }
    gsap.fromTo(split.words, { yPercent: 118, rotate: 5 }, {
      yPercent: 0, rotate: 0, duration: 1.15, stagger: .045, ease: "power4.out",
      scrollTrigger: { trigger: el, start: "top 86%", once: true },
    });
  });
}

/* ────────────────────────────────────────────────
   COUNTERS
   ──────────────────────────────────────────────── */
function counters() {
  $$("[data-count-to]").forEach(el => {
    const to = parseFloat(el.dataset.countTo);
    const dec = parseInt(el.dataset.decimals || "0", 10);
    const obj = { v: 0 };
    ScrollTrigger.create({
      trigger: el, start: "top 88%", once: true,
      onEnter: () => gsap.to(obj, {
        v: to, duration: 2, ease: "power2.out",
        onUpdate: () => el.textContent = dec ? obj.v.toFixed(dec) : Math.round(obj.v).toLocaleString("en-US"),
      }),
    });
  });
}

/* ────────────────────────────────────────────────
   PARALLAX LAYERS + notes drift
   ──────────────────────────────────────────────── */
function layerParallax() {
  $$("[data-speed]").forEach(el => {
    const sp = parseFloat(el.dataset.speed);
    gsap.to(el, {
      yPercent: sp * -100, ease: "none",
      scrollTrigger: {
        trigger: el.closest(".panel") || el.parentElement,
        start: "top bottom", end: "bottom top", scrub: true,
      },
    });
  });
  gsap.fromTo(".loc-polaroid", { y: 90, rotate: 10 }, {
    y: 0, rotate: 3.5, ease: "power2.out",
    scrollTrigger: { trigger: ".loc-notes", start: "top 70%", end: "center center", scrub: 1 },
  });
  gsap.to(".loc-bg", {
    xPercent: -16, ease: "none",
    scrollTrigger: { trigger: ".loc-notes", start: "top bottom", end: "bottom top", scrub: true },
  });
}

/* ────────────────────────────────────────────────
   WANDER — horizontal scroll gallery
   ──────────────────────────────────────────────── */
function wander() {
  const track = $("#wanderTrack");
  if (!track) return;
  const getDist = () => track.scrollWidth - innerWidth;

  const st = gsap.to(track, {
    x: () => -getDist(), ease: "none",
    scrollTrigger: {
      trigger: ".loc-wander", start: "top top",
      end: () => "+=" + getDist(),
      scrub: 1.1, pin: ".wander-pin", anticipatePin: 1, invalidateOnRefresh: true,
    },
  });

  $$("[data-speed-x]").forEach(img => {
    const sp = parseFloat(img.dataset.speedX);
    gsap.fromTo(img, { xPercent: sp * -60 }, {
      xPercent: sp * 60, ease: "none",
      scrollTrigger: { trigger: img, containerAnimation: st, start: "left right", end: "right left", scrub: true },
    });
  });

  $$(".wander-card").forEach(card => {
    gsap.fromTo(card, { y: 70, autoAlpha: 0 }, {
      y: 0, autoAlpha: 1, duration: 1, ease: "power3.out",
      scrollTrigger: { trigger: card, containerAnimation: st, start: "left 92%", once: true },
    });
  });

  if (!isCoarse) {
    $$(".wander-card").forEach(card => {
      const img = $(".wander-img", card);
      card.addEventListener("mousemove", e => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - .5;
        const py = (e.clientY - r.top) / r.height - .5;
        gsap.to(img, { rotateY: px * -7, rotateX: py * 5, transformPerspective: 900, duration: .5 });
      });
      card.addEventListener("mouseleave", () =>
        gsap.to(img, { rotateY: 0, rotateX: 0, duration: .7, ease: "elastic.out(1,.6)" }));
    });
  }
}

/* ────────────────────────────────────────────────
   DEEP — scrubbed meter + copy drift + telemetry
   ──────────────────────────────────────────────── */
function meter() {
  const el = $("#meter");
  if (!el) return;
  const from = parseFloat(el.dataset.from || "0");
  const to = parseFloat(el.dataset.to || "100");
  const dec = parseInt(el.dataset.decimals || "0", 10);
  const prefix = el.dataset.prefix || "";
  const suffix = el.dataset.suffix || "";
  const fmt = v => prefix + (dec
    ? v.toFixed(dec)
    : Math.round(v).toLocaleString("en-US")) + suffix;
  el.textContent = fmt(from);
  const state = { v: from };
  gsap.to(state, {
    v: to, ease: "none",
    scrollTrigger: { trigger: ".loc-deep", start: "top top", end: "bottom bottom", scrub: true },
    onUpdate: () => { el.textContent = fmt(state.v); },
  });
  gsap.to(".deep-copy", {
    yPercent: -18, autoAlpha: .1, ease: "none",
    scrollTrigger: { trigger: ".loc-deep", start: "center center", end: "bottom bottom", scrub: true },
  });
}

function telemetry() {
  const el = $("#hudLive");
  if (!el) return;
  const min = parseFloat(el.dataset.min || "0");
  const max = parseFloat(el.dataset.max || "100");
  const round = parseInt(el.dataset.round || "0", 10);
  const step = parseFloat(el.dataset.step || "1");
  const label = el.dataset.label || "";
  const unit = el.dataset.unit || "";
  let v = (min + max) / 2;
  const render = () => { el.textContent = label + "  " + v.toFixed(round) + unit; };
  render();
  setInterval(() => {
    v = clamp(v + rand(-step, step), min, max);
    render();
  }, 1800);
}

/* ────────────────────────────────────────────────
   MARQUEE — velocity-reactive
   ──────────────────────────────────────────────── */
function marquee() {
  const track = $("#marqueeTrack");
  if (!track) return;
  const tween = gsap.to(track, { xPercent: -33.333, repeat: -1, duration: 22, ease: "none" });
  ScrollTrigger.create({
    trigger: ".marquee", start: "top bottom", end: "bottom top",
    onUpdate: self => {
      const v = clamp(Math.abs(self.getVelocity()) / 900, 0, 2.4);
      gsap.to(tween, { timeScale: 1 + v, duration: .3, overwrite: true });
      gsap.to(track, { skewX: clamp(self.getVelocity() / -220, -8, 8), duration: .3, overwrite: "auto" });
    },
    onLeave: () => gsap.to(tween, { timeScale: 1, duration: .6 }),
    onLeaveBack: () => gsap.to(tween, { timeScale: 1, duration: .6 }),
  });
}

/* ────────────────────────────────────────────────
   MAGNETIC BUTTONS
   ──────────────────────────────────────────────── */
function magnetic() {
  if (isCoarse) return;
  $$(".magnetic").forEach(btn => {
    const strength = 26;
    btn.addEventListener("mousemove", e => {
      const r = btn.getBoundingClientRect();
      gsap.to(btn, {
        x: ((e.clientX - r.left) / r.width - .5) * strength * 2,
        y: ((e.clientY - r.top) / r.height - .5) * strength,
        duration: .5, ease: "power3.out",
      });
    });
    btn.addEventListener("mouseleave", () =>
      gsap.to(btn, { x: 0, y: 0, duration: .8, ease: "elastic.out(1,.45)" }));
  });
}

/* ────────────────────────────────────────────────
   CUSTOM CURSOR
   ──────────────────────────────────────────────── */
function cursor() {
  if (isCoarse) return;
  const dot = $("#cursorDot"), ring = $("#cursorRing");
  const label = document.createElement("span");
  label.className = "cursor-label";
  ring.appendChild(label);

  let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my;
  addEventListener("mousemove", e => { mx = e.clientX; my = e.clientY; });
  gsap.ticker.add(() => {
    rx = lerp(rx, mx, .16); ry = lerp(ry, my, .16);
    dot.style.transform  = `translate(${mx}px,${my}px) translate(-50%,-50%)`;
    ring.style.transform = `translate(${rx}px,${ry}px) translate(-50%,-50%)`;
  });
  const show = () => gsap.to([dot, ring], { opacity: 1, duration: .4 });
  addEventListener("mousemove", show, { once: true });

  $$("[data-cursor]").forEach(el => {
    el.addEventListener("mouseenter", () => {
      label.textContent = el.dataset.cursor;
      ring.classList.add("is-active");
    });
    el.addEventListener("mouseleave", () => ring.classList.remove("is-active"));
  });
}

/* ────────────────────────────────────────────────
   HERO CLOCK (UTC)
   ──────────────────────────────────────────────── */
function clock() {
  const el = $("#heroClock");
  if (!el) return;
  const tick = () => {
    const d = new Date();
    el.textContent = [d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()]
      .map(n => String(n).padStart(2, "0")).join(":") + " UTC";
  };
  tick(); setInterval(tick, 1000);
}

/* ───────────────────────────────────────────────═══
   CANVAS PARTICLE SYSTEMS — one per climate
   body[data-fx] → hero + deep · body[data-fx2] → colophon
   snow · northern-lights · sand · pollen · bubbles · mist · fireflies
   ───────────────────────────────────────────────═══ */
function particleCanvas(canvasId, factory) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const host = canvas.parentElement;
  const ctx = canvas.getContext("2d");
  let w, h, parts = [], raf = 0, running = false;

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = host.clientWidth; h = host.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    parts = factory(w, h);
  }

  function frame() {
    if (!running) return;
    ctx.clearRect(0, 0, w, h);
    for (const p of parts) { p.step(ctx, w, h); }
    raf = requestAnimationFrame(frame);
  }

  const io = new IntersectionObserver(entries => {
    for (const en of entries) {
      if (en.isIntersecting && !running) { running = true; frame(); }
      else if (!en.isIntersecting && running) { running = false; cancelAnimationFrame(raf); }
    }
  }, { rootMargin: "80px" });
  io.observe(host);
  addEventListener("resize", resize);
  resize();
  if (REDUCED) { running = false; }
}

/* — snowfall (antarctica) — */
const FX_SNOW = (w, h) =>
  Array.from({ length: Math.round(w / 24) }, () => ({
    x: rand(0, w), y: rand(0, h), r: rand(.7, 2.8),
    vy: rand(.35, 1.5), t: rand(0, 6.28), drift: rand(.2, .8), a: rand(.25, .85),
    step(ctx, W, H) {
      this.t += .012;
      this.y += this.vy;
      this.x += Math.sin(this.t) * this.drift;
      if (this.y > H + 4) { this.y = -4; this.x = rand(0, W); }
      ctx.globalAlpha = this.a;
      ctx.fillStyle = "#EAF2F8";
      ctx.beginPath(); ctx.arc(this.x, this.y, this.r, 0, 6.283); ctx.fill();
    },
  }));

/* — starfield for reuse inside fx canvases — */
const FX_STARS = (w, h, n) =>
  Array.from({ length: n || Math.round((w * h) / 9000) }, () => ({
    x: rand(0, w), y: rand(0, h), r: rand(.3, 1.3),
    a: rand(.1, .8), tw: rand(.006, .025), dir: Math.random() < .5 ? 1 : -1,
    step(ctx) {
      this.a += this.tw * this.dir;
      if (this.a <= .08 || this.a >= .85) this.dir *= -1;
      ctx.globalAlpha = this.a;
      ctx.fillStyle = "#EDE8DF";
      ctx.beginPath(); ctx.arc(this.x, this.y, this.r, 0, 6.283); ctx.fill();
    },
  }));

/* — northern lights: stars + slow green/violet glow curtains — */
const FX_NORTHERN_LIGHTS = (w, h) => {
  const parts = FX_STARS(w, h, Math.round((w * h) / 11000));
  const colors = [
    ["111,232,150", "#6FE896"],   // green
    ["167,143,232", "#A78FE8"],   // violet
    ["111,232,150", "#6FE896"],   // green again
  ];
  colors.forEach((c, i) => parts.push({
    kind: "curtain",
    bx: rand(.15, .85), amp: rand(.05, .13), freq: rand(.004, .009),
    sp: rand(.0016, .0034) * (i % 2 ? -1 : 1),
    ylen: rand(.34, .52), rad: rand(70, 130), a: rand(.05, .1),
    t: rand(0, 100), rgb: c[0],
    step(ctx, W, H) {
      this.t += this.sp * 60;
      const L = this.ylen * H;
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 14; i++) {
        const yy = (i / 14) * L;
        const xx = this.bx * W + Math.sin(yy * this.freq * 40 + this.t) * this.amp * W;
        const fade = Math.pow(1 - i / 14, 1.6);
        const g = ctx.createRadialGradient(xx, yy, 0, xx, yy, this.rad);
        g.addColorStop(0, `rgba(${this.rgb},${this.a * fade})`);
        g.addColorStop(1, `rgba(${this.rgb},0)`);
        ctx.globalAlpha = 1;
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(xx, yy, this.rad, 0, 6.283); ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";
    },
  }));
  return parts;
};

/* — blowing sand (desert) — */
const FX_SAND = (w, h) =>
  Array.from({ length: Math.round(w / 26) }, () => ({
    x: rand(0, w), y: rand(0, h), r: rand(.6, 1.8),
    vx: rand(.5, 1.9), t: rand(0, 6.28), vy: rand(.05, .3), a: rand(.1, .4),
    step(ctx, W, H) {
      this.t += .02;
      this.x += this.vx;
      this.y += Math.sin(this.t) * this.vy;
      if (this.x > W + 4) { this.x = -4; this.y = rand(0, H); }
      ctx.globalAlpha = this.a;
      ctx.fillStyle = "#E8C589";
      ctx.beginPath(); ctx.arc(this.x, this.y, this.r, 0, 6.283); ctx.fill();
    },
  }));

/* — forest pollen — */
const FX_POLLEN = (w, h) =>
  Array.from({ length: Math.round(w / 22) }, () => ({
    x: rand(0, w), y: rand(0, h), r: rand(.7, 2.4),
    t: rand(0, 6.28), sp: rand(.002, .008), drift: rand(.1, .35),
    a: rand(.12, .5),
    step(ctx, W, H) {
      this.t += this.sp;
      this.x += Math.sin(this.t) * .5 + this.drift * .18;
      this.y -= this.drift;
      if (this.y < -4) { this.y = H + 4; this.x = rand(0, W); }
      ctx.globalAlpha = this.a * (0.55 + 0.45 * Math.sin(this.t * 1.7));
      ctx.fillStyle = "#e8ecda";
      ctx.beginPath(); ctx.arc(this.x, this.y, this.r, 0, 6.283); ctx.fill();
    },
  }));

/* — ocean bubbles rising — */
const FX_BUBBLES = (w, h) =>
  Array.from({ length: Math.round(w / 34) }, () => ({
    x: rand(0, w), y: rand(0, h), r: rand(1, 4),
    vy: rand(.35, 1.1), wob: rand(0, 6.28), a: rand(.08, .3),
    step(ctx, W, H) {
      this.wob += .03;
      this.y -= this.vy;
      this.x += Math.sin(this.wob) * .35;
      if (this.y < -6) { this.y = H + 6; this.x = rand(0, W); }
      ctx.globalAlpha = this.a;
      ctx.strokeStyle = "#bfe3ff";
      ctx.lineWidth = .8;
      ctx.beginPath(); ctx.arc(this.x, this.y, this.r, 0, 6.283); ctx.stroke();
    },
  }));

/* — drifting cloud mist (mountain) — */
const FX_MIST = (w, h) => {
  const mists = Array.from({ length: Math.round(w / 160) + 3 }, () => {
    const glow = document.createElement("canvas");
    glow.width = glow.height = 256;
    const g = glow.getContext("2d");
    const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, "rgba(221,230,238,.16)");
    grad.addColorStop(1, "rgba(221,230,238,0)");
    g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
    return {
      x: rand(0, w), y: rand(h * .3, h * 1.05),
      s: rand(220, 560), vx: rand(.12, .4), t: rand(0, 6.28),
      step(ctx, W) {
        this.t += .004;
        this.x += this.vx;
        if (this.x - this.s > W) this.x = -this.s;
        const yy = this.y + Math.sin(this.t) * 26;
        ctx.globalAlpha = 1;
        ctx.drawImage(glow, this.x - this.s / 2, yy - this.s / 2, this.s, this.s);
      },
    };
  });
  return mists;
};

/* — fireflies — */
const FX_FIREFLIES = (w, h, count) =>
  Array.from({ length: count || 55 }, () => {
    const glow = document.createElement("canvas");
    glow.width = glow.height = 32;
    const g = glow.getContext("2d");
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, "rgba(196,255,138,.9)");
    grad.addColorStop(.35, "rgba(154,226,90,.38)");
    grad.addColorStop(1, "rgba(154,226,90,0)");
    g.fillStyle = grad; g.fillRect(0, 0, 32, 32);
    return {
      x: rand(0, w), y: rand(0, h),
      ax: rand(-.24, .24), ay: rand(-.18, .18),
      t: rand(0, 6.28), blinkSpeed: rand(.006, .022), phase: rand(0, 6.28),
      step(ctx, W, H) {
        this.t += this.blinkSpeed;
        this.ax += rand(-.012, .012); this.ay += rand(-.012, .012);
        this.ax = clamp(this.ax, -.4, .4); this.ay = clamp(this.ay, -.34, .34);
        this.x += this.ax; this.y += this.ay;
        if (this.x < 0) this.x = W; if (this.x > W) this.x = 0;
        if (this.y < 0) this.y = H; if (this.y > H) this.y = 0;
        const a = Math.max(0, Math.sin(this.t + this.phase)) ** 2.1;
        if (a > .02) {
          ctx.globalAlpha = a;
          const s = 10 + a * 14;
          ctx.drawImage(glow, this.x - s / 2, this.y - s / 2, s, s);
        }
      },
    };
  });

/* — northern-lights shimmer for colophon (fewer, slower) — */
const FX_SHIMMER = (w, h) => {
  const parts = FX_STARS(w, h, Math.round((w * h) / 14000));
  parts.push(...FX_NORTHERN_LIGHTS(w, h).filter(p => p.kind === "curtain"));
  return parts;
};

const FX = {
  snow: FX_SNOW,
  "northern-lights": FX_NORTHERN_LIGHTS,
  sand: FX_SAND,
  pollen: FX_POLLEN,
  bubbles: FX_BUBBLES,
  mist: FX_MIST,
  fireflies: FX_FIREFLIES,
  shimmer: FX_SHIMMER,
};

/* ───────────────────────────────────────────────═══
   BOOT
   ───────────────────────────────────────────────═══ */
function boot() {
  heroParallax();
  reveals();
  splitHeadings();
  counters();
  layerParallax();
  wander();
  meter();
  telemetry();
  marquee();
  magnetic();
  cursor();
  clock();
  if (!REDUCED) {
    const fx = document.body.dataset.fx;
    const fx2 = document.body.dataset.fx2;
    if (fx && FX[fx]) { particleCanvas("heroFx", FX[fx]); particleCanvas("deepFx", FX[fx]); }
    if (fx2 && FX[fx2]) particleCanvas("ctaFx", FX[fx2]);
  }
  runPreloader();
}

function deferBoot() {
  const timeout = new Promise(r => setTimeout(r, 2000));
  const loads = (document.fonts && document.fonts.load)
    ? Promise.all([
        document.fonts.load('300 1em Fraunces'),
        document.fonts.load('italic 400 1em Fraunces'),
        document.fonts.load('400 1em "Space Grotesk"'),
      ]).catch(() => {})
    : Promise.resolve();
  Promise.race([Promise.all([loads, document.fonts.ready || Promise.resolve()]), timeout]).then(boot);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", deferBoot);
} else {
  deferBoot();
}
})();
