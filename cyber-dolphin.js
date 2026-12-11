/*!
 * Cyber Dolphin Canvas
 * Zero-dependency procedural low-poly HTML5 Canvas dolphin hero animation.
 * Design & Animation by C4U TECH (Saifuz Zaman) - https://c4utech.com
 * MIT License
 *
 * Choreography:
 *   1. Dolphin rises from the deep ocean (small, dim, deep blue).
 *   2. Leaps through the shallows (large, bright cyan) over the target word.
 *   3. Turns back and flicks its tail through the target word.
 *      onTargetTouch(true) fires, then onTargetTouch(false) after `touchHoldMs`.
 *   4. Dives back down to the deep ocean and fades out.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.createCyberDolphin = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------------------------------------------------------------- mesh ----
  var L = 220; // local dolphin length (nose +L/2 -> tail tip -L/2)

  // Hand-placed low-poly dolphin (reference sketch coords, facing right).
  var SK = {
    tail: [90, 162],
    back: [[118, 152], [151, 142], [188, 134], [232, 131], [273, 134], [314, 141], [353, 155], [390, 175], [419, 199]],
    nose: [452, 232],
    belly: [[450, 239], [434, 239], [407, 240], [372, 242], [331, 238], [292, 224], [255, 202], [219, 180], [180, 166], [146, 160], [118, 160]],
    inner: [[150, 150], [184, 148], [224, 158], [265, 166], [303, 185], [343, 193], [381, 211], [333, 148], [400, 232], [436, 224], [120, 156], [262, 146], [300, 160], [350, 172], [388, 196]],
    dorsal: [304, 87],
    pect: [300, 269],
    fluke: [[74, 120], [47, 215]],
    eye: [412, 214],
  };

  var MESH = (function () {
    var s = L / 405;
    function loc(p) {
      return [(p[0] - 250) * s, (p[1] - 165) * s];
    }
    var pts = [];
    var outline = [];
    function add(p) {
      pts.push(loc(p));
      return pts.length - 1;
    }
    outline.push(add(SK.tail));
    SK.back.forEach(function (p) { outline.push(add(p)); });
    outline.push(add(SK.nose));
    SK.belly.forEach(function (p) { outline.push(add(p)); });
    SK.inner.forEach(function (p) { add(p); });
    var nBody = pts.length;
    var dorsal = add(SK.dorsal);
    var pect = add(SK.pect);
    var fu = add(SK.fluke[0]);
    var fd = add(SK.fluke[1]);
    var eye = add(SK.eye);

    function inPoly(x, y) {
      var inside = false;
      for (var i = 0, j = outline.length - 1; i < outline.length; j = i++) {
        var a = pts[outline[i]];
        var b = pts[outline[j]];
        if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
      }
      return inside;
    }
    // brute-force Delaunay over body points, clipped to the outline
    var tris = [];
    for (var i = 0; i < nBody; i++) {
      for (var j = i + 1; j < nBody; j++) {
        for (var k = j + 1; k < nBody; k++) {
          var A = pts[i], B = pts[j], C = pts[k];
          var d = 2 * (A[0] * (B[1] - C[1]) + B[0] * (C[1] - A[1]) + C[0] * (A[1] - B[1]));
          if (Math.abs(d) < 1) continue;
          var a2 = A[0] * A[0] + A[1] * A[1], b2 = B[0] * B[0] + B[1] * B[1], c2 = C[0] * C[0] + C[1] * C[1];
          var ux = (a2 * (B[1] - C[1]) + b2 * (C[1] - A[1]) + c2 * (A[1] - B[1])) / d;
          var uy = (a2 * (C[0] - B[0]) + b2 * (A[0] - C[0]) + c2 * (B[0] - A[0])) / d;
          var r2 = (A[0] - ux) * (A[0] - ux) + (A[1] - uy) * (A[1] - uy);
          var ok = true;
          for (var m = 0; m < nBody && ok; m++) {
            if (m === i || m === j || m === k) continue;
            var dx = pts[m][0] - ux, dy = pts[m][1] - uy;
            if (dx * dx + dy * dy < r2 - 1e-6) ok = false;
          }
          if (!ok) continue;
          var cx = (A[0] + B[0] + C[0]) / 3, cy = (A[1] + B[1] + C[1]) / 3;
          if (!inPoly(cx, cy)) continue;
          var mids = [[(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], [(B[0] + C[0]) / 2, (B[1] + C[1]) / 2], [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2]];
          if (!mids.every(function (q) { return inPoly(q[0], q[1]) || true; })) continue;
          tris.push([i, j, k]);
        }
      }
    }
    // fins and flukes
    function nearest(p) {
      var q = loc(p);
      var best = 0, bd = 1e9;
      for (var n = 0; n < nBody; n++) {
        var dd = (pts[n][0] - q[0]) * (pts[n][0] - q[0]) + (pts[n][1] - q[1]) * (pts[n][1] - q[1]);
        if (dd < bd) { bd = dd; best = n; }
      }
      return best;
    }
    var bi = function (n) { return outline[1 + n]; };
    tris.push([dorsal, nearest([273, 134]), nearest([333, 148])]);
    tris.push([pect, nearest([292, 224]), nearest([331, 238])]);
    tris.push([fu, outline[0], outline[1]]);
    tris.push([fd, outline[0], outline[outline.length - 1]]);
    tris.push([fu, outline[0], fd]);
    // unique edges
    var seen = {};
    var edges = [];
    tris.forEach(function (t) {
      for (var q = 0; q < 3; q++) {
        var p = t[q];
        var r = t[(q + 1) % 3];
        var key = p < r ? p + '_' + r : r + '_' + p;
        if (!seen[key]) {
          seen[key] = 1;
          edges.push([p, r]);
        }
      }
    });
    return { v: pts, tris: tris, edges: edges, eye: eye };
  })();

  // ------------------------------------------------------------- helpers ----
  function clamp(x, a, b) {
    return x < a ? a : x > b ? b : x;
  }
  function mix(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }
  function rgba(c, a) {
    return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a.toFixed(3) + ')';
  }
  function cr(p0, p1, p2, p3, u) {
    return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u);
  }
  function crd(p0, p1, p2, p3, u) {
    return 0.5 * ((-p0 + p2) + 2 * (2 * p0 - 5 * p1 + 4 * p2 - p3) * u + 3 * (-p0 + 3 * p1 - 3 * p2 + p3) * u * u);
  }

  var PALETTES = {
    dark: { edge: [34, 211, 238], node: [103, 232, 249], deep: [37, 99, 235], hot: [236, 254, 255], fill: 0.06 },
    light: { edge: [14, 116, 144], node: [8, 145, 178], deep: [30, 64, 175], hot: [15, 23, 42], fill: 0.07 },
  };

  // --------------------------------------------------------------- factory --
  function createCyberDolphin(opts) {
    opts = opts || {};
    var container = opts.container;
    if (!container) throw new Error('createCyberDolphin: `container` is required');
    var stageEl = opts.stageEl || null;
    var targetEl = opts.targetEl || null;
    var onTouch = opts.onTargetTouch || function () {};
    var touchHoldMs = opts.touchHoldMs == null ? 1000 : opts.touchHoldMs;
    var loop = !!opts.loop;
    var loopDelayMs = opts.loopDelayMs == null ? 5000 : opts.loopDelayMs;
    var theme = opts.theme === 'light' ? 'light' : 'dark';
    var pal = PALETTES[theme];
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
    var canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:' + (opts.zIndex == null ? 20 : opts.zIndex);
    container.appendChild(canvas);
    var ctx = canvas.getContext('2d');

    var W = 0;
    var H = 0;
    var dpr = 1;
    var Ls = 200;
    var P = [];
    var T = [];
    var iF = 5;
    var wc = { x: 0, y: 0 };
    var wRect = { left: 0, top: 0, right: 0, bottom: 0 };
    var runT = 0;
    var running = false;
    var lastNow = 0;
    var raf = 0;
    var loopTimer = 0;
    var touched = false;
    var touchUntil = 0;
    var particles = [];
    var rings = [];
    var destroyed = false;
    var frozenAt = null;

    // ------------------------------------------------------------ pose ----
    function bendAt(x, t) {
      var u = Math.max(0, (L / 2 - x) / L);
      var g = (t - T[iF]) / 0.35;
      var flick = Math.exp(-g * g);
      return 8 * u * u * Math.sin(9 * t - 5 * u) - 22 * flick * u * u;
    }

    function pose(t) {
      var n = P.length;
      t = clamp(t, 0, T[n - 1] - 1e-4);
      var k = 0;
      while (k < n - 2 && t >= T[k + 1]) k++;
      var u = (t - T[k]) / (T[k + 1] - T[k]);
      var a = P[Math.max(0, k - 1)];
      var b = P[k];
      var c = P[k + 1];
      var d = P[Math.min(n - 1, k + 2)];
      if (k === 0) a = { x: 2 * b.x - c.x, y: 2 * b.y - c.y, d: 2 * b.d - c.d };
      if (k + 2 > n - 1) d = { x: 2 * c.x - b.x, y: 2 * c.y - b.y, d: 2 * c.d - b.d };
      var vx = crd(a.x, b.x, c.x, d.x, u);
      var vy = crd(a.y, b.y, c.y, d.y, u);
      var depth = clamp(cr(a.d, b.d, c.d, d.d, u), 0, 1);
      var ang = Math.atan2(vy, vx);
      return {
        x: cr(a.x, b.x, c.x, d.x, u),
        y: cr(a.y, b.y, c.y, d.y, u),
        ang: ang,
        flip: clamp(Math.cos(ang) * 4, -1, 1),
        depth: depth,
        sc: (Ls / L) * (1 - 0.5 * depth),
        t: t,
      };
    }

    function toScreen(lx, ly, p) {
      var x = lx * p.sc;
      var y = (ly + bendAt(lx, p.t)) * p.sc * p.flip;
      var ca = Math.cos(p.ang);
      var sa = Math.sin(p.ang);
      return { x: p.x + x * ca - y * sa, y: p.y + x * sa + y * ca };
    }

    function tailTip(p) {
      return toScreen(-L / 2, 0, p);
    }

    // ----------------------------------------------------------- layout ----
    function rel(el) {
      var cr0 = container.getBoundingClientRect();
      var rects = el.getClientRects();
      var r = rects.length ? rects[0] : el.getBoundingClientRect();
      return { left: r.left - cr0.left, top: r.top - cr0.top, right: r.right - cr0.left, bottom: r.bottom - cr0.top, width: r.width, height: r.height };
    }

    function build() {
      var box = container.getBoundingClientRect();
      W = box.width;
      H = box.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
      Ls = clamp(W * 0.24, 140, 300);

      var wr = targetEl ? rel(targetEl) : { left: W * 0.25, top: H * 0.4, right: W * 0.45, bottom: H * 0.5, width: W * 0.2, height: H * 0.1 };
      wRect = wr;
      wc = { x: wr.left + wr.width / 2, y: wr.top + wr.height / 2 };
      var st = stageEl ? rel(stageEl) : { left: W * 0.55, top: H * 0.1, width: W * 0.4, height: H * 0.8 };
      var sx = st.left + st.width / 2;
      var sy = st.top + st.height / 2;
      var minX = Ls * 0.3;

      P = [
        { x: sx + st.width * 0.35, y: H + Ls * 0.5, d: 1 },
        { x: sx + st.width * 0.05, y: sy + st.height * 0.25, d: 0.55 },
        { x: Math.max(minX, wc.x + Ls * 1.0), y: Math.max(Ls * 0.2, wr.top - Ls * 0.45), d: 0 },
        { x: Math.max(minX, wc.x - Ls * 0.7), y: wr.top + Ls * 0.1, d: 0 },
        { x: Math.max(minX, wc.x - Ls * 0.4), y: wr.bottom + Ls * 0.7, d: 0.1 },
        { x: wc.x + Ls * 0.45, y: wc.y + Ls * 0.2, d: 0 },
        { x: wc.x + Ls * 1.3, y: wr.top - Ls * 0.1, d: 0 },
        { x: sx + st.width * 0.2, y: sy + st.height * 0.45, d: 0.5 },
        { x: sx + st.width * 0.4, y: H + Ls * 0.6, d: 1 },
      ];
      iF = 5;
      var speed = Ls * 1.25;
      function times() {
        T = [0.2];
        for (var i = 1; i < P.length; i++) {
          var dx = P[i].x - P[i - 1].x;
          var dy = P[i].y - P[i - 1].y;
          T.push(T[i - 1] + Math.max(0.3, Math.sqrt(dx * dx + dy * dy) / speed));
        }
      }
      times();
      // nudge touch waypoint so the real tail tip lands on the word center
      for (var it = 0; it < 10; it++) {
        var tip = tailTip(pose(T[iF]));
        P[iF].x += (wc.x - tip.x) * 0.9;
        P[iF].y += (wc.y - tip.y) * 0.9;
        times();
      }
    }

    // ----------------------------------------------------------- render ----
    function spawn(x, y, vx, vy, life, r, kind) {
      particles.push({ x: x, y: y, vx: vx, vy: vy, life: life, max: life, r: r, kind: kind });
    }

    function drawDolphin(p, time) {
      var depth = p.depth;
      var col = mix(pal.edge, pal.deep, depth);
      var nodeCol = mix(pal.node, pal.deep, depth * 0.8);
      var alpha = 1 - 0.78 * Math.pow(depth, 1.3);
      var v = MESH.v;
      var S = new Array(v.length);
      for (var i = 0; i < v.length; i++) S[i] = toScreen(v[i][0], v[i][1], p);

      ctx.save();
      ctx.globalAlpha = alpha;
      // facets
      for (var f = 0; f < MESH.tris.length; f++) {
        var t = MESH.tris[f];
        var shade = 0.5 + 0.5 * Math.sin(f * 1.7 + time * 1.2);
        ctx.fillStyle = rgba(col, pal.fill * (0.5 + shade));
        ctx.beginPath();
        ctx.moveTo(S[t[0]].x, S[t[0]].y);
        ctx.lineTo(S[t[1]].x, S[t[1]].y);
        ctx.lineTo(S[t[2]].x, S[t[2]].y);
        ctx.closePath();
        ctx.fill();
      }
      // wire edges
      ctx.strokeStyle = rgba(col, 0.6);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      for (var e = 0; e < MESH.edges.length; e++) {
        var ed = MESH.edges[e];
        ctx.moveTo(S[ed[0]].x, S[ed[0]].y);
        ctx.lineTo(S[ed[1]].x, S[ed[1]].y);
      }
      ctx.stroke();
      // nodes
      var r0 = Math.max(1.1, 1.7 * p.sc * 1.5);
      ctx.fillStyle = rgba(nodeCol, 0.95);
      ctx.beginPath();
      for (var n = 0; n < S.length; n++) {
        ctx.moveTo(S[n].x + r0, S[n].y);
        ctx.arc(S[n].x, S[n].y, r0, 0, 6.2832);
      }
      ctx.fill();
      // glowing key nodes
      for (var g = 0; g < S.length; g += 4) {
        var tw = 0.55 + 0.45 * Math.sin(time * 3 + g);
        ctx.fillStyle = rgba(nodeCol, 0.14 * tw);
        ctx.beginPath();
        ctx.arc(S[g].x, S[g].y, r0 * 4.2, 0, 6.2832);
        ctx.fill();
      }
      // eye
      var ey = S[MESH.eye];
      ctx.fillStyle = rgba(mix(pal.hot, pal.deep, depth), 1);
      ctx.beginPath();
      ctx.arc(ey.x, ey.y, r0 * 1.7, 0, 6.2832);
      ctx.fill();
      ctx.restore();
    }

    function drawFx(dt) {
      var i;
      for (i = rings.length - 1; i >= 0; i--) {
        var rg = rings[i];
        rg.life -= dt;
        if (rg.life <= 0) {
          rings.splice(i, 1);
          continue;
        }
        var k = 1 - rg.life / rg.max;
        ctx.strokeStyle = rgba(pal.edge, 0.55 * (1 - k));
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(rg.x, rg.y, rg.r * (0.2 + k), rg.r * (0.2 + k) * 0.45, 0, 0, 6.2832);
        ctx.stroke();
      }
      for (i = particles.length - 1; i >= 0; i--) {
        var q = particles[i];
        q.life -= dt;
        if (q.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        if (q.kind === 'bubble') q.vx += Math.sin(q.life * 6) * 6 * dt;
        else q.vy += 140 * dt;
        var a = q.life / q.max;
        ctx.strokeStyle = rgba(pal.node, 0.6 * a);
        ctx.fillStyle = rgba(pal.node, q.kind === 'bubble' ? 0.08 * a : 0.9 * a);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(q.x, q.y, q.r, 0, 6.2832);
        if (q.kind === 'bubble') ctx.stroke();
        ctx.fill();
      }
    }

    function release() {
      if (touched && touchUntil !== 0) {
        touchUntil = 0;
        onTouch(false);
      }
    }

    function frame(now) {
      raf = 0;
      if (destroyed) return;
      var dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      runT += dt;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      var end = T[T.length - 1];
      var p = pose(runT);
      var tip = tailTip(p);

      if (runT < end - 0.05) {
        // bubbles while in the deep
        if (p.depth > 0.2 && Math.random() < 0.35) {
          spawn(tip.x, tip.y, (Math.random() - 0.5) * 18, -22 - Math.random() * 30, 1.6, 1.5 + Math.random() * 2.5, 'bubble');
        }
        drawDolphin(p, runT);
        // tail touch detection (real geometry)
        var pad = 14;
        if (!touched && tip.x > wRect.left - pad && tip.x < wRect.right + pad && tip.y > wRect.top - pad && tip.y < wRect.bottom + pad) {
          touched = true;
          touchUntil = now + touchHoldMs;
          onTouch(true);
          rings.push({ x: tip.x, y: tip.y, r: Ls * 0.45, life: 1.1, max: 1.1 });
          rings.push({ x: tip.x, y: tip.y, r: Ls * 0.25, life: 0.8, max: 0.8 });
          for (var s = 0; s < 16; s++) {
            var an = Math.random() * 6.2832;
            var sp = 40 + Math.random() * 120;
            spawn(tip.x, tip.y, Math.cos(an) * sp, Math.sin(an) * sp - 60, 0.7 + Math.random() * 0.5, 1 + Math.random() * 1.6, 'spark');
          }
        }
      }
      if (touchUntil && now >= touchUntil) release();
      drawFx(dt);

      var busy = runT < end + 0.2 || particles.length || rings.length || touchUntil;
      if (busy) {
        raf = requestAnimationFrame(frame);
      } else {
        running = false;
        ctx.clearRect(0, 0, W, H);
        if (loop && !destroyed) loopTimer = setTimeout(replay, loopDelayMs);
      }
    }

    function drawStatic() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      drawDolphin(pose(T[1]), 0);
    }

    function replay() {
      if (destroyed) return;
      clearTimeout(loopTimer);
      frozenAt = null;
      release();
      touched = false;
      touchUntil = 0;
      particles.length = 0;
      rings.length = 0;
      build();
      if (reduced) {
        drawStatic();
        return;
      }
      runT = 0;
      lastNow = performance.now();
      running = true;
      if (!raf) raf = requestAnimationFrame(frame);
    }

    var ro = null;
    var rzTimer = 0;
    function onResize() {
      clearTimeout(rzTimer);
      rzTimer = setTimeout(function () {
        if (destroyed) return;
        var keep = runT;
        build();
        runT = keep;
        if (frozenAt !== null) api.renderAt(frozenAt);
        else if (reduced) drawStatic();
      }, 120);
    }
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(onResize);
      ro.observe(container);
    } else {
      window.addEventListener('resize', onResize);
    }

    if (opts.autoStart !== false) {
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(replay);
      else replay();
    }

    var api = {
      replay: replay,
      renderAt: function (sec) {
        clearTimeout(loopTimer);
        cancelAnimationFrame(raf);
        raf = 0;
        frozenAt = sec;
        build();
        runT = sec;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        drawDolphin(pose(sec), sec);
      },
      setTheme: function (next) {
        theme = next === 'light' ? 'light' : 'dark';
        pal = PALETTES[theme];
        if (reduced) drawStatic();
      },
      destroy: function () {
        destroyed = true;
        cancelAnimationFrame(raf);
        clearTimeout(loopTimer);
        clearTimeout(rzTimer);
        if (ro) ro.disconnect();
        else window.removeEventListener('resize', onResize);
        release();
        if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      },
    };
    return api;
  }

  return createCyberDolphin;
});
