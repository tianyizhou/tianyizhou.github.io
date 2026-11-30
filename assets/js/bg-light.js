/* Animated background light (Tianyi Lab site).
   A fixed canvas behind the page draws one moving light: a spaceship (default), a wizard's wand,
   a candle or a visitor's torch. It wanders on its own and drifts toward the pointer when the pointer
   moves ("hybrid" motion). Visitors pick the effect, or turn it off, in the footer; the choice is kept
   in localStorage. Night (dark) theme only; off for "reduce motion" users and on small touch screens.
   Settings come from data-* attributes on the <script> tag (see _includes/header.liquid). */
(function () {
  "use strict";
  var me = document.currentScript || document.querySelector("script[data-bg-light]");
  var cfg = {
    def: (me && me.dataset.default) || "ship",
    bri: 0.3 + ((me && +me.dataset.brightness) || 90) / 100 * 1.3,
    size: 0.5 + ((me && +me.dataset.size) || 60) / 100 * 1.1,
  };
  var EFFECTS = [["ship", "Spaceship"], ["wand", "Wizard's wand"], ["candle", "Candle"], ["torch", "Torch"], ["off", "Off"]];
  var KEY = "bg-light-effect";
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var small = window.matchMedia && matchMedia("(max-width: 575px) and (pointer: coarse)").matches;

  function stored() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function store(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }
  var fx = stored() || cfg.def;
  if (!EFFECTS.some(function (e) { return e[0] === fx; })) fx = cfg.def;

  var cv = document.createElement("canvas");
  cv.id = "bg-light";
  cv.setAttribute("aria-hidden", "true");
  var cx = cv.getContext("2d");
  var W = 0, H = 0, stars = [], sparks = [], trail = [];

  function isDay() { return document.documentElement.getAttribute("data-theme") !== "dark"; }
  function resize() {
    W = cv.width = innerWidth; H = cv.height = innerHeight;
    var n = Math.round(W * H / 9000); stars = [];
    for (var i = 0; i < n; i++) stars.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() < 0.15 ? 1.4 : 0.8, p: Math.random() * 6 });
  }
  function wob(t, a) { return (Math.sin(t * 0.71 + a) + Math.sin(t * 1.37 + a * 2.1) * 0.6 + Math.sin(t * 2.93 + a * 0.7) * 0.3) / 1.9; }

  // random walk with eased moves and pauses
  var walk = { x: 0.35, y: 0.4, fx: 0.35, fy: 0.4, tx: 0.6, ty: 0.5, t0: 0, dur: 6, pause: 0 };
  function nextWaypoint(now) {
    walk.fx = walk.x; walk.fy = walk.y;
    walk.tx = 0.12 + Math.random() * 0.76; walk.ty = 0.12 + Math.random() * 0.76;
    var d = Math.hypot(walk.tx - walk.fx, walk.ty - walk.fy);
    walk.dur = (fx === "ship" || fx === "wand" ? 4 : 7) * (0.6 + d);
    walk.pause = fx === "torch" ? 0.8 + Math.random() * 2.2 : fx === "wand" ? Math.random() * 1.2 : 0;
    walk.t0 = now;
  }
  function walkPos(now) {
    var t = (now - walk.t0) / walk.dur;
    if (t >= 1 + walk.pause / walk.dur) nextWaypoint(now);
    var k = Math.min(1, Math.max(0, t)), e = k * k * (3 - 2 * k);
    walk.x = walk.fx + (walk.tx - walk.fx) * e; walk.y = walk.fy + (walk.ty - walk.fy) * e;
    var j = fx === "candle" ? 0.025 : 0.012;
    return [walk.x + wob(now * 0.6, 1) * j, walk.y + wob(now * 0.6, 4) * j];
  }

  var ptr = { x: 0.5, y: 0.45, last: -1e9 };
  function onPtr(e) { ptr.x = e.clientX / W; ptr.y = e.clientY / H; ptr.last = performance.now() / 1000; }
  var L = { x: 0.35, y: 0.4, vx: 0, vy: 0, w: 0 };

  function radius() { return Math.min(W, H) * ({ torch: 0.30, ship: 0.22, wand: 0.16 }[fx] || 0.20) * cfg.size; }
  function glow(x, y, r, rgb, a) {
    var g = cx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(" + rgb + "," + a + ")");
    g.addColorStop(0.35, "rgba(" + rgb + "," + a * 0.45 + ")");
    g.addColorStop(0.7, "rgba(" + rgb + "," + a * 0.12 + ")");
    g.addColorStop(1, "rgba(" + rgb + ",0)");
    cx.fillStyle = g; cx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function star4(x, y, s, color) {
    var k = s * 0.22;
    cx.fillStyle = color; cx.beginPath();
    cx.moveTo(x, y - s); cx.lineTo(x + k, y - k); cx.lineTo(x + s, y); cx.lineTo(x + k, y + k);
    cx.lineTo(x, y + s); cx.lineTo(x - k, y + k); cx.lineTo(x - s, y); cx.lineTo(x - k, y - k); cx.closePath(); cx.fill();
  }

  var prev = 0, running = false;
  function frame(ms) {
    if (fx === "off" || isDay()) { running = false; cx.clearRect(0, 0, W, H); return; }
    var now = ms / 1000, dt = Math.min(0.05, now - (prev || now)); prev = now;
    var wp = walkPos(now), active = now - ptr.last < 2.5;
    L.w += ((active ? 1 : 0) - L.w) * Math.min(1, dt * (active ? 2.5 : 0.6));
    var tx = wp[0] + (ptr.x - wp[0]) * L.w, ty = wp[1] + (ptr.y - wp[1]) * L.w;
    var fast = fx === "ship" || fx === "wand", k = fast ? 10 : 6, damp = fast ? 5 : 4.5;
    L.vx += ((tx - L.x) * k - L.vx * damp) * dt; L.vy += ((ty - L.y) * k - L.vy * damp) * dt;
    L.x += L.vx * dt; L.y += L.vy * dt;
    var px = L.x * W, py = L.y * H, R = radius(), day = isDay(), B = cfg.bri, i, a;

    cx.clearRect(0, 0, W, H);
    cx.globalCompositeOperation = day ? "multiply" : "lighter";

    if (fx === "candle") {
      var f = 1 + wob(now * 7, 2) * 0.10 + wob(now * 13, 5) * 0.05;
      a = 0.16 * B * (0.85 + 0.15 * wob(now * 5, 3));
      if (day) { glow(px, py, R * f * 1.6, "255,196,140", a * 1.1); glow(px, py - R * 0.04, R * f * 0.7, "255,214,170", a * 1.4); }
      else { glow(px, py, R * f * 1.6, "255,150,70", a * 0.45); glow(px + wob(now * 3, 9) * 4, py - R * 0.04, R * f * 0.7, "255,200,120", a); }
    } else if (fx === "torch") {
      a = 0.13 * B * (0.96 + 0.04 * wob(now * 2, 1));
      if (day) { glow(px, py, R * 1.5, "196,181,253", a * 1.2); glow(px, py, R * 0.8, "221,214,254", a * 1.3); }
      else { glow(px, py, R * 1.5, "180,170,255", a * 0.5); glow(px, py, R * 0.8, "230,228,255", a); }
    } else if (fx === "ship") {
      var r2 = R * R * 1.3;
      for (i = 0; i < stars.length; i++) {
        var s = stars[i], vis = 0.05 + 0.85 * Math.exp(-((s.x - px) * (s.x - px) + (s.y - py) * (s.y - py)) / r2) * B;
        var tw = 0.75 + 0.25 * Math.sin(now * 1.7 + s.p);
        cx.fillStyle = day ? "rgba(124,58,237," + (vis * tw * 0.7).toFixed(3) + ")" : "rgba(214,206,255," + (vis * tw).toFixed(3) + ")";
        cx.beginPath(); cx.arc(s.x, s.y, s.r, 0, 6.283); cx.fill();
      }
      glow(px, py, R * 1.2, day ? "221,214,254" : "124,58,237", (day ? 0.25 : 0.10) * B);
      trail.push([px, py]); if (trail.length > 70) trail.shift();
      for (i = 1; i < trail.length; i++) {
        var q = i / trail.length;
        cx.strokeStyle = "rgba(255,123,114," + (q * 0.45 * B).toFixed(3) + ")"; cx.lineWidth = 0.6 + q * 2.2;
        cx.beginPath(); cx.moveTo(trail[i - 1][0], trail[i - 1][1]); cx.lineTo(trail[i][0], trail[i][1]); cx.stroke();
      }
      glow(px, py, 26 * cfg.size, "255,123,114", 0.55 * Math.min(1, B));
      cx.fillStyle = day ? "#e0483c" : "#ffd9d5"; cx.beginPath(); cx.arc(px, py, 2.6, 0, 6.283); cx.fill();
    } else if (fx === "wand") {
      // sparks shed from the wand tip, more when it moves fast
      var speed = Math.hypot(L.vx * W, L.vy * H), n = 0.6 + Math.min(6, speed / 120);
      for (i = 0; i < n; i++) if (Math.random() < n / Math.ceil(n)) sparks.push({
        x: px + (Math.random() - 0.5) * 6, y: py + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 40 - L.vx * W * 0.08, vy: (Math.random() - 0.5) * 40 - L.vy * H * 0.08 + 10,
        life: 0, max: 0.9 + Math.random() * 1.3, s: 1.6 + Math.random() * 3.2, c: Math.random(), p: Math.random() * 6 });
      if (sparks.length > 220) sparks.splice(0, sparks.length - 220);
      glow(px, py, R * 1.1, day ? "233,213,255" : "167,139,250", (day ? 0.22 : 0.09) * B);
      for (i = sparks.length - 1; i >= 0; i--) {
        var p = sparks[i]; p.life += dt;
        if (p.life > p.max) { sparks.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 14 * dt; p.vx *= 0.985;
        var fade = 1 - p.life / p.max, twk = 0.6 + 0.4 * Math.sin(now * 14 + p.p), al = Math.min(1, fade * twk * B * 0.9);
        var col = day ? (p.c < 0.5 ? "rgba(124,58,237," : p.c < 0.8 ? "rgba(217,119,6," : "rgba(255,123,114,")
                      : (p.c < 0.45 ? "rgba(255,224,150," : p.c < 0.8 ? "rgba(196,181,253," : "rgba(255,255,255,");
        star4(p.x, p.y, p.s * (0.5 + fade * 0.5), col + al.toFixed(3) + ")");
      }
      glow(px, py, 16 * cfg.size, day ? "251,191,36" : "255,236,179", 0.6 * Math.min(1, B));
      star4(px, py, 5 + 1.5 * Math.sin(now * 9), day ? "#b45309" : "#fff7d6");
    }
    if (fx !== "ship") trail.length = 0;
    if (fx !== "wand") sparks.length = 0;
    cx.globalCompositeOperation = "source-over";
    requestAnimationFrame(frame);
  }
  function start() {
    if (running || fx === "off" || reduce || small || isDay()) return;
    running = true; prev = 0; requestAnimationFrame(frame);
  }

  // footer picker
  function picker() {
    var foot = document.querySelector("footer .container") || document.querySelector("footer");
    if (!foot || reduce || small) return;
    var box = document.createElement("div");
    box.className = "bg-light-picker";
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", "Background effect");
    var lab = document.createElement("span");
    lab.textContent = "Background:";
    box.appendChild(lab);
    EFFECTS.forEach(function (e) {
      var b = document.createElement("button");
      b.type = "button"; b.textContent = e[1]; b.dataset.v = e[0];
      b.setAttribute("aria-pressed", String(e[0] === fx));
      box.appendChild(b);
    });
    box.addEventListener("click", function (ev) {
      var b = ev.target.closest("button"); if (!b) return;
      fx = b.dataset.v; store(fx);
      box.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      nextWaypoint(performance.now() / 1000); start();
    });
    foot.appendChild(box);
    pickerBox = box; syncTheme();
  }

  // dark theme only: hide the picker and stop drawing in the light theme, resume on switching back
  var pickerBox = null;
  function syncTheme() {
    var day = isDay();
    if (pickerBox) pickerBox.hidden = day;
    if (day) cx.clearRect(0, 0, W, H); else start();
  }

  function init() {
    document.body.insertBefore(cv, document.body.firstChild);
    resize(); addEventListener("resize", resize);
    addEventListener("pointermove", onPtr, { passive: true });
    addEventListener("pointerdown", onPtr, { passive: true });
    nextWaypoint(performance.now() / 1000);
    picker(); start();
    new MutationObserver(syncTheme).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
