/* ════════════════════════════════════════════════════════════════
   WILDER ATLAS — hub.js
   one simple page: a portal of six destinations, each expedition
   running inside a single fullscreen iframe.
   ════════════════════════════════════════════════════════════════ */
(() => {
"use strict";

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;

const LOCS = [
  { id: "northern-lights", name: "NORTHERN LIGHTS", file: "locations/northern-lights.html", accent: "#6FE896" },
  { id: "antarctica", name: "ANTARCTICA", file: "locations/antarctica.html", accent: "#9EC5E4" },
  { id: "desert",     name: "DESERT",     file: "locations/desert.html",     accent: "#D9A05B" },
  { id: "forest",     name: "FOREST",     file: "locations/forest.html",     accent: "#8DA37B" },
  { id: "mountain",   name: "MOUNTAIN",   file: "locations/mountain.html",   accent: "#9EB4C8" },
  { id: "ocean",      name: "OCEAN",      file: "locations/ocean.html",      accent: "#9EC5E4" },
];

const portal = $("#portal");
const stage  = $("#stage");
const frame  = $("#locFrame");
const veil   = $("#veil");
const sbIdx  = $("#sbIdx");
const sbName = $("#sbName");

let current = -1;       // index of the open expedition
let busy = false;       // mid-transition guard

/* ────────────────────────────────────────────────
   STARFIELD backdrop
   ──────────────────────────────────────────────── */
(function stars() {
  const canvas = $("#hubStars");
  if (!canvas || REDUCED) return;
  const ctx = canvas.getContext("2d");
  let dots = [], w = 0, h = 0, raf = 0;
  function size() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dots = Array.from({ length: Math.round((w * h) / 7000) }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      r: Math.random() * 1.1 + .3,
      a: .1 + Math.random() * .7,
      tw: .008 + Math.random() * .022,
      dir: Math.random() < .5 ? 1 : -1,
    }));
  }
  function frameLoop() {
    ctx.clearRect(0, 0, w, h);
    for (const s of dots) {
      s.a += s.tw * s.dir;
      if (s.a <= .08 || s.a >= .85) s.dir *= -1;
      ctx.globalAlpha = s.a;
      ctx.fillStyle = "#EDE8DF";
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(frameLoop);
  }
  size(); frameLoop();
  addEventListener("resize", size);
})();

/* ────────────────────────────────────────────────
   PORTAL intro
   ──────────────────────────────────────────────── */
function portalIntro() {
  if (REDUCED) {
    $$(".hub-eyebrow").forEach(e => { e.style.opacity = 1; e.style.transform = "none"; });
    $$(".hs-line span").forEach(e => { e.style.transform = "none"; });
    $$(".dest-name, .dest-meta").forEach(e => { e.style.opacity = 1; e.style.transform = "none"; });
    return;
  }
  const tl = gsap.timeline({ delay: .15 });
  tl.to(".hub-eyebrow", { opacity: 1, y: 0, duration: .9, ease: "power3.out" }, 0)
    .fromTo(".ht-line",
      { yPercent: 110, autoAlpha: 0 },
      { yPercent: 0, autoAlpha: 1, duration: 1.3, stagger: .12, ease: "power4.out" }, .1)
    .fromTo(".hs-line span", { yPercent: 105 }, { yPercent: 0, duration: 1, stagger: .12, ease: "power3.out" }, "-=.8")
    .to(".dest-name", { opacity: 1, y: 0, duration: .9, stagger: .07, ease: "power3.out" }, "-=.7")
    .to(".dest-meta", { opacity: 1, y: 0, duration: .9, stagger: .07, ease: "power3.out" }, "<.12");
}

/* ────────────────────────────────────────────────
   OPEN / CLOSE an expedition
   ──────────────────────────────────────────────── */
function setBar(i) {
  const L = LOCS[i];
  document.documentElement.style.setProperty("--loc-accent", L.accent);
  sbIdx.textContent = String(i + 1).padStart(2, "0");
  sbName.textContent = L.name;
  document.title = `${L.name} — WILDER ATLAS`;
}

function veilWord(text) {
  veil.innerHTML = "";
  const w = document.createElement("span");
  w.className = "veil-word";
  w.textContent = text;
  veil.appendChild(w);
}

function openLoc(i, push = true) {
  if (busy || i === current) return;
  busy = true;
  current = i;
  const L = LOCS[i];
  setBar(i);
  veilWord(L.name);

  const finish = () => {
    stage.hidden = false;
    document.body.classList.add("is-expedition");
    if (push) history.pushState({ loc: L.id }, "", "#" + L.id);
    const go = () => {
      let lifted = false;
      const lift = () => {
        if (lifted) return;
        lifted = true;
        gsap.to(veil, { autoAlpha: 0, duration: REDUCED ? 0 : .65, delay: .15,
          onComplete() { veil.style.pointerEvents = "none"; busy = false; } });
      };
      frame.addEventListener("load", function once() {
        frame.removeEventListener("load", once);
        lift();
      });
      setTimeout(lift, 8000);   // never let a stalled load lock the hub
      frame.src = L.file;
    };

    if (portal.style.display === "none") { go(); return; }
    // fold the portal away, then start the load behind the veil
    gsap.to(veil, { autoAlpha: 1, duration: REDUCED ? 0 : .45 });
    gsap.to(portal, {
      autoAlpha: 0, y: -34, duration: REDUCED ? 0 : .7, ease: "power3.in",
      onComplete() {
        portal.style.display = "none";
        go();
      },
    });
  };
  finish();
}

function showPortal(push = true) {
  if (busy) return;
  busy = true;
  current = -1;
  if (push) history.pushState({ loc: null }, "", " ");
  document.title = "WILDER ATLAS — six expeditions, one page";
  veilWord("ATLAS");
  gsap.to(veil, {
    autoAlpha: 1, duration: REDUCED ? 0 : .4,
    onComplete() {
      document.body.classList.remove("is-expedition");
      stage.hidden = true;
      frame.src = "about:blank";
      portal.style.display = "";
      gsap.to(portal, { autoAlpha: 1, y: 0, duration: REDUCED ? 0 : .8, ease: "power3.out" });
      gsap.to(veil, { autoAlpha: 0, duration: REDUCED ? 0 : .6, delay: .25,
        onComplete() { veil.style.pointerEvents = "none"; busy = false; } });
    },
  });
}

/* ────────────────────────────────────────────────
   WIRING
   ──────────────────────────────────────────────── */
$$(".dest").forEach(btn =>
  btn.addEventListener("click", () => openLoc(parseInt(btn.dataset.loc, 10))));

$("#sbBrand").addEventListener("click", () => showPortal());
$("#sbAll").addEventListener("click", () => showPortal());
$("#sbPrev").addEventListener("click", () => openLoc((current - 1 + LOCS.length) % LOCS.length));
$("#sbNext").addEventListener("click", () => openLoc((current + 1) % LOCS.length));

addEventListener("message", e => {
  if (e.data && e.data.type === "wilder:atlas") showPortal();
});

addEventListener("keydown", e => {
  if (current < 0) return;
  if (e.key === "ArrowRight") openLoc((current + 1) % LOCS.length);
  else if (e.key === "ArrowLeft") openLoc((current - 1 + LOCS.length) % LOCS.length);
  else if (e.key === "Escape") showPortal();
});

addEventListener("popstate", e => {
  const hash = (location.hash || "").replace("#", "");
  const idx = LOCS.findIndex(L => L.id === hash);
  if (idx >= 0) openLoc(idx, false);
  else if (current >= 0) showPortal(false);
});

/* deep link: index.html#antarctica opens straight into it */
addEventListener("DOMContentLoaded", () => {
  const hash = (location.hash || "").replace("#", "");
  const idx = LOCS.findIndex(L => L.id === hash);
  if (idx >= 0) openLoc(idx, false);
  else portalIntro();
});
if (document.readyState !== "loading") {
  const hash = (location.hash || "").replace("#", "");
  if (LOCS.findIndex(L => L.id === hash) < 0) portalIntro();
}
})();
