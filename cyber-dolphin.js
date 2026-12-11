/*!
 * Cyber Dolphin Canvas — Procedural 3D Low-Poly Hologram Dolphin (HTML5 Canvas 2D)
 * Copyright (c) 2026 C4U TECH (Saifuz Zaman) - https://c4utech.com
 * Licensed under the MIT License. Keep this copyright notice in copies.
 *
 * A real 3D mesh (lofted body, rostrum, melon, falcate dorsal fin, pectoral
 * fins and horizontal flukes) is generated at load, then projected, depth
 * sorted, lit and drawn every frame with plain Canvas 2D. No WebGL.
 *
 * Choreography:
 *   1. Dolphin rises from the deep ocean (small, dim, deep blue).
 *   2. Leaps through the shallows (large, bright cyan) over the target word.
 *   3. Returns and strikes the target word with its tail flukes.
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

  // ------------------------------------------------------------- helpers ----
  function clamp(x, a, b) {
    return x < a ? a : x > b ? b : x;
  }
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }
  function mix(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }
  function rgba(c, a) {
    return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + clamp(a, 0, 1).toFixed(3) + ')';
  }
  function cr(p0, p1, p2, p3, u) {
    return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u);
  }
  function crd(p0, p1, p2, p3, u) {
    return 0.5 * (-p0 + p2 + 2 * (2 * p0 - 5 * p1 + 4 * p2 - p3) * u + 3 * (-p0 + 3 * p1 - 3 * p2 + p3) * u * u);
  }
  function rng(seed) {
    return function () {
      seed = (seed + 0x6d2b79f5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------------------------------------------------------------- mesh ----
  var L = 240; // model length: nose at x = +L/2, tail stock at x = -L/2
  var TILT = 0.38; // camera looks slightly down onto the back
  var AMP = 0.12; // tail wiggle amplitude (fraction of body length)
  var OMEGA = 12; // tail wiggle speed (rad/s)

  // Body profile along u (0 = beak tip, 1 = tail stock): [u, top, bottom, halfWidth]
  var PROF = [
    [0.0, -0.004, 0.005, 0.004],
    [0.025, -0.009, 0.011, 0.009],
    [0.06, -0.012, 0.016, 0.014],
    [0.09, -0.02, 0.022, 0.021],
    [0.115, -0.042, 0.03, 0.032],
    [0.15, -0.066, 0.042, 0.047],
    [0.2, -0.086, 0.058, 0.062],
    [0.27, -0.1, 0.074, 0.074],
    [0.35, -0.106, 0.082, 0.079],
    [0.45, -0.1, 0.078, 0.073],
    [0.55, -0.087, 0.066, 0.06],
    [0.65, -0.067, 0.049, 0.044],
    [0.75, -0.046, 0.031, 0.027],
    [0.85, -0.028, 0.017, 0.013],
    [0.93, -0.017, 0.01, 0.007],
    [0.98, -0.011, 0.006, 0.005],
  ];
  function prof(u) {
    var n = PROF.length;
    if (u <= PROF[0][0]) return PROF[0];
    if (u >= PROF[n - 1][0]) return PROF[n - 1];
    var k = 0;
    while (u > PROF[k + 1][0]) k++;
    var a = PROF[Math.max(0, k - 1)];
    var b = PROF[k];
    var c = PROF[k + 1];
    var d = PROF[Math.min(n - 1, k + 2)];
    var t = (u - b[0]) / (c[0] - b[0]);
    return [u, cr(a[1], b[1], c[1], d[1], t), cr(a[2], b[2], c[2], d[2], t), cr(a[3], b[3], c[3], d[3], t)];
  }
  function midY(u) {
    var p = prof(u);
    return (p[1] + p[2]) / 2;
  }

  var MESH = (function () {
    var rand = rng(20261211);
    var V = []; // [x, y, z, u]
    var F = []; // [a, b, c, doubleSided]
    function vtx(u, y, z) {
      V.push([L * (0.5 - u), y * L, z * L, u]);
      return V.length - 1;
    }
    function bodyFace(a, b, c) {
      var A = V[a];
      var B = V[b];
      var C = V[c];
      var ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2];
      var vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
      var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      var gu = (A[3] + B[3] + C[3]) / 3;
      var gy = (A[1] + B[1] + C[1]) / 3 - midY(gu) * L;
      var gz = (A[2] + B[2] + C[2]) / 3;
      var gx = (A[0] + B[0] + C[0]) / 3 - L * (0.5 - gu);
      if (nx * gx + ny * gy + nz * gz < 0) F.push([a, c, b, 0]);
      else F.push([a, b, c, 0]);
    }

    // lofted body
    var R = 36;
    var M = 14;
    var rings = [];
    var i, j;
    for (i = 0; i < R; i++) {
      var u = 0.98 * Math.pow(i / (R - 1), 1.18);
      var p = prof(u);
      var c = (p[1] + p[2]) / 2;
      var hh = (p[2] - p[1]) / 2;
      var ring = [];
      for (j = 0; j < M; j++) {
        var th = (2 * Math.PI * (j + (i % 2) * 0.5)) / M;
        var jit = i > 1 && i < R - 2 ? 1 + (rand() - 0.5) * 0.08 : 1;
        ring.push(vtx(u, c - hh * Math.cos(th) * jit, p[3] * Math.sin(th) * jit));
      }
      rings.push(ring);
    }
    for (i = 0; i < R - 1; i++) {
      for (j = 0; j < M; j++) {
        var a = rings[i][j];
        var b = rings[i][(j + 1) % M];
        var c2 = rings[i + 1][j];
        var d = rings[i + 1][(j + 1) % M];
        if (i % 2 === 0) {
          bodyFace(a, b, c2);
          bodyFace(b, d, c2);
        } else {
          bodyFace(a, b, d);
          bodyFace(a, d, c2);
        }
      }
    }
    var noseTip = vtx(-0.006, midY(0), 0);
    var tailEnd = vtx(0.992, midY(0.98), 0);
    for (j = 0; j < M; j++) {
      bodyFace(noseTip, rings[0][j], rings[0][(j + 1) % M]);
      bodyFace(tailEnd, rings[R - 1][j], rings[R - 1][(j + 1) % M]);
    }
    var nBody = F.length;

    // thin fins: rows of [u, y, z] points stitched into a two-sided sheet
    function sheet(rows) {
      var ids = [];
      for (var k = 0; k < rows.length; k++) {
        ids.push([]);
        for (var m = 0; m < rows[k].length; m++) ids[k].push(vtx(rows[k][m][0], rows[k][m][1], rows[k][m][2]));
      }
      for (k = 0; k < rows.length - 1; k++) {
        for (m = 0; m < rows[k].length - 1; m++) {
          var a0 = ids[k][m], b0 = ids[k][m + 1], c0 = ids[k + 1][m], d0 = ids[k + 1][m + 1];
          F.push([a0, b0, d0, 1], [a0, d0, c0, 1]);
        }
      }
      return ids;
    }
    function row3(f, b, z0) {
      return [f, [(f[0] + b[0]) / 2, (f[1] + b[1]) / 2, z0 == null ? (f[2] + b[2]) / 2 : z0], b];
    }

    // dorsal fin (falcate, swept back)
    var rows = [];
    var K = 6;
    var dTipU = 0.64;
    var dTipY = prof(0.47)[1] - 0.112;
    var s;
    for (i = 0; i < K; i++) {
      s = i / (K - 1);
      var uF = lerp(0.4, dTipU, s * s);
      var uB = lerp(0.585, dTipU, s) - 0.045 * Math.sin(Math.PI * s);
      var yF = lerp(prof(0.4)[1] + 0.006, dTipY, Math.pow(s, 0.85));
      var yB = lerp(prof(0.585)[1] + 0.006, dTipY, s);
      rows.push(row3([uF, yF, 0], [uB, yB, 0], 0));
    }
    sheet(rows);

    // pectoral fins
    [1, -1].forEach(function (sg) {
      var pf = prof(0.215);
      var pb = prof(0.285);
      var pt = prof(0.25);
      var tip = [0.375, pt[2] + 0.075, sg * (pt[3] + 0.05)];
      var bf = [0.215, lerp((pf[1] + pf[2]) / 2, pf[2], 0.62), sg * pf[3] * 0.78];
      var bb = [0.285, lerp((pb[1] + pb[2]) / 2, pb[2], 0.62), sg * pb[3] * 0.78];
      var r2 = [];
      for (var k = 0; k < 5; k++) {
        var t = k / 4;
        var f = [lerp(bf[0], tip[0], Math.pow(t, 1.3)), lerp(bf[1], tip[1], t), lerp(bf[2], tip[2], t)];
        var b2 = [lerp(bb[0], tip[0], t) - 0.022 * Math.sin(Math.PI * t), lerp(bb[1], tip[1], Math.pow(t, 1.2)), lerp(bb[2], tip[2], t)];
        r2.push(row3(f, b2));
      }
      sheet(r2);
    });

    // horizontal tail flukes
    var tailY = midY(0.97);
    var notch = -1;
    [1, -1].forEach(function (sg) {
      var r3 = [];
      for (var k = 0; k < 6; k++) {
        var t = k / 5;
        var f = [0.945 + 0.13 * Math.pow(t, 1.4), tailY, sg * (0.006 + 0.13 * t)];
        var b3 = [1.035 + 0.04 * t - 0.028 * Math.sin(Math.PI * t), tailY, sg * 0.136 * t];
        r3.push(row3(f, b3));
      }
      var ids = sheet(r3);
      if (notch < 0) notch = ids[0][2];
    });

    // eyes + center reference
    var ep = prof(0.118);
    var eyeY = (ep[1] + ep[2]) / 2 - 0.003;
    var eyeR = vtx(0.118, eyeY, ep[3] * 0.93);
    var eyeL = vtx(0.118, eyeY, -ep[3] * 0.93);

    // edges with adjacency + "tangle" weight (dense lines at beak, fins, flukes)
    var map = {};
    var E = [];
    F.forEach(function (f, fi) {
      for (var k = 0; k < 3; k++) {
        var p0 = f[k];
        var p1 = f[(k + 1) % 3];
        var key = p0 < p1 ? p0 + '_' + p1 : p1 + '_' + p0;
        var e = map[key];
        if (!e) {
          var um = (V[p0][3] + V[p1][3]) / 2;
          var w = f[3] ? 1 : Math.max(clamp((0.2 - um) / 0.12, 0, 1), clamp((um - 0.86) / 0.1, 0, 1));
          e = map[key] = [p0, p1, fi, -1, w];
          E.push(e);
        } else {
          e[3] = fi;
        }
      }
    });

    // constellation segments and glowing nodes
    var nMesh = eyeR;
    var segs = [];
    var tries = 0;
    while (segs.length < 30 && tries++ < 4000) {
      var ia = (rand() * nMesh) | 0;
      var ib = (rand() * nMesh) | 0;
      var dx = V[ia][0] - V[ib][0], dy = V[ia][1] - V[ib][1], dz = V[ia][2] - V[ib][2];
      var dd = Math.sqrt(dx * dx + dy * dy + dz * dz) / L;
      if (dd > 0.05 && dd < 0.17) segs.push([ia, ib]);
    }
    var nodes = [];
    for (i = 0; i < 90; i++) nodes.push([(rand() * nMesh) | 0, rand() * 6.28, rand()]);

    return { v: V, f: F, e: E, nBody: nBody, segs: segs, nodes: nodes, eyeR: eyeR, eyeL: eyeL, tail: notch };
  })();

  var PALETTES = {
    dark: { edge: [45, 212, 237], node: [125, 238, 255], deep: [29, 78, 216], hot: [230, 253, 255], body: [8, 60, 80], fill: 0.05 },
    light: { edge: [14, 116, 144], node: [8, 145, 178], deep: [30, 64, 175], hot: [12, 74, 110], body: [186, 230, 253], fill: 0.08 },
  };
  var LV = (function () {
    var x = -0.35, y = -0.75, z = -0.55;
    var n = Math.sqrt(x * x + y * y + z * z);
    return [x / n, y / n, z / n];
  })();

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
    canvas.style.cssText =
      'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:' + (opts.zIndex == null ? 20 : opts.zIndex);
    container.appendChild(canvas);
    var ctx = canvas.getContext('2d');

    var NV = MESH.v.length;
    var NF = MESH.f.length;
    var SX = new Float32Array(NV);
    var SY = new Float32Array(NV);
    var SZ = new Float32Array(NV);
    var VIS = new Uint8Array(NV);
    var FRONT = new Uint8Array(NF);
    var DRAWN = new Uint8Array(NF);
    var DEPTH = new Float32Array(NF);
    var LIT = new Float32Array(NF);
    var RIM = new Float32Array(NF);
    var list = [];

    var W = 0;
    var H = 0;
    var dpr = 1;
    var Ls = 300;
    var P = [];
    var T = [];
    var iF = 5;
    var wRect = { left: 0, top: 0, right: 0, bottom: 0 };
    var runT = 0;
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
    function bend(u, t) {
      var k = u - 0.28;
      if (k <= 0) return 0;
      var g = (t - T[iF]) / 0.28;
      var flick = Math.exp(-g * g);
      return L * ((k * k) / 0.5184) * (AMP * Math.sin(OMEGA * t - 6.5 * u) - 0.2 * flick);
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
      var ang = Math.atan2(crd(a.y, b.y, c.y, d.y, u), crd(a.x, b.x, c.x, d.x, u));
      var flip = clamp(Math.cos(ang) * 2.5, -1, 1);
      var roll = Math.acos(flip) + TILT * flip;
      var depth = clamp(cr(a.d, b.d, c.d, d.d, u), 0, 1);
      return {
        x: cr(a.x, b.x, c.x, d.x, u),
        y: cr(a.y, b.y, c.y, d.y, u),
        ca: Math.cos(ang),
        sa: Math.sin(ang),
        cr: Math.cos(roll),
        sr: Math.sin(roll),
        depth: depth,
        sc: (Ls / L) * (1 - 0.55 * depth),
        t: t,
      };
    }

    function xf(i, p) {
      var v = MESH.v[i];
      var yb = v[1] + bend(v[3], p.t);
      var y2 = yb * p.cr - v[2] * p.sr;
      var z2 = yb * p.sr + v[2] * p.cr;
      SX[i] = p.x + p.sc * (v[0] * p.ca - y2 * p.sa);
      SY[i] = p.y + p.sc * (v[0] * p.sa + y2 * p.ca);
      SZ[i] = p.sc * z2;
    }

    function tailTip(p) {
      xf(MESH.tail, p);
      return { x: SX[MESH.tail], y: SY[MESH.tail] };
    }

    // ----------------------------------------------------------- layout ----
    function rel(el) {
      var c0 = container.getBoundingClientRect();
      var rects = el.getClientRects();
      var r = rects.length ? rects[0] : el.getBoundingClientRect();
      return { left: r.left - c0.left, top: r.top - c0.top, right: r.right - c0.left, bottom: r.bottom - c0.top, width: r.width, height: r.height };
    }

    function build() {
      var box = container.getBoundingClientRect();
      W = box.width;
      H = box.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
      Ls = clamp(W * 0.34, 170, 470);

      var wr = targetEl
        ? rel(targetEl)
        : { left: W * 0.25, top: H * 0.4, right: W * 0.45, bottom: H * 0.5, width: W * 0.2, height: H * 0.1 };
      wRect = wr;
      var wc = { x: wr.left + wr.width / 2, y: wr.top + wr.height / 2 };
      var st = stageEl ? rel(stageEl) : { left: W * 0.55, top: H * 0.1, width: W * 0.4, height: H * 0.8 };
      var sx = st.left + st.width / 2;
      var sy = st.top + st.height / 2;
      var minX = Ls * 0.35;

      P = [
        { x: sx + st.width * 0.35, y: H + Ls * 0.5, d: 1 },
        { x: sx + st.width * 0.05, y: sy + st.height * 0.25, d: 0.55 },
        { x: Math.max(minX, wc.x + Ls * 0.9), y: Math.max(Ls * 0.25, wr.top - Ls * 0.4), d: 0 },
        { x: Math.max(minX, wc.x - Ls * 0.5), y: wr.top + Ls * 0.05, d: 0 },
        { x: Math.max(minX, wc.x - Ls * 0.3), y: wr.bottom + Ls * 0.55, d: 0.1 },
        { x: wc.x + Ls * 0.5, y: wc.y + Ls * 0.15, d: 0 },
        { x: wc.x + Ls * 1.2, y: wr.top - Ls * 0.05, d: 0 },
        { x: sx + st.width * 0.2, y: sy + st.height * 0.45, d: 0.5 },
        { x: sx + st.width * 0.4, y: H + Ls * 0.6, d: 1 },
      ];
      iF = 5;
      var speed = Ls * 1.15;
      function times() {
        T = [0.2];
        for (var i = 1; i < P.length; i++) {
          var dx = P[i].x - P[i - 1].x;
          var dy = P[i].y - P[i - 1].y;
          T.push(T[i - 1] + Math.max(0.3, Math.sqrt(dx * dx + dy * dy) / speed));
        }
      }
      times();
      // nudge the touch waypoint so the real fluke tip lands on the word center
      for (var it = 0; it < 12; it++) {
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
      var i, f, a, b, c;
      var depth = p.depth;
      var V = MESH.v;
      var Fs = MESH.f;
      for (i = 0; i < NV; i++) xf(i, p);

      VIS.fill(0);
      list.length = 0;
      for (i = 0; i < NF; i++) {
        f = Fs[i];
        a = f[0];
        b = f[1];
        c = f[2];
        var ux = SX[b] - SX[a], uy = SY[b] - SY[a], uz = SZ[b] - SZ[a];
        var vx = SX[c] - SX[a], vy = SY[c] - SY[a], vz = SZ[c] - SZ[a];
        var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        var len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        nx /= len;
        ny /= len;
        nz /= len;
        FRONT[i] = nz < 0 ? 1 : 0;
        DRAWN[i] = FRONT[i] || f[3] ? 1 : 0;
        if (!DRAWN[i]) continue;
        if (nz > 0) {
          nx = -nx;
          ny = -ny;
          nz = -nz;
        }
        LIT[i] = Math.max(0, nx * LV[0] + ny * LV[1] + nz * LV[2]);
        RIM[i] = 1 - Math.abs(nz);
        DEPTH[i] = SZ[a] + SZ[b] + SZ[c];
        VIS[a] = VIS[b] = VIS[c] = 1;
        list.push(i);
      }
      list.sort(function (m, n) {
        return DEPTH[n] - DEPTH[m];
      });

      ctx.save();
      ctx.globalAlpha = 1 - 0.75 * Math.pow(depth, 1.3);
      ctx.lineJoin = 'round';
      var edgeCol = mix(pal.edge, pal.deep, depth);
      var hotCol = mix(pal.hot, pal.deep, depth * 0.8);
      var nodeCol = mix(pal.node, pal.deep, depth * 0.8);

      // hologram skin: lit facets + fresnel rim
      ctx.lineWidth = 0.6;
      for (var q = 0; q < list.length; q++) {
        i = list[q];
        f = Fs[i];
        var L0 = LIT[i];
        var rim = RIM[i];
        var col = mix(pal.body, edgeCol, clamp(0.2 + 0.5 * L0 + 0.6 * rim, 0, 1));
        var al = (pal.fill + 0.16 * L0 + 0.42 * rim * rim) * (f[3] ? 0.85 : 1);
        ctx.fillStyle = rgba(col, al);
        ctx.strokeStyle = rgba(col, al * 0.6);
        ctx.beginPath();
        ctx.moveTo(SX[f[0]], SY[f[0]]);
        ctx.lineTo(SX[f[1]], SY[f[1]]);
        ctx.lineTo(SX[f[2]], SY[f[2]]);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // wireframe: faint mesh + dense tangles at beak, fins and flukes + silhouette
      var E = MESH.e;
      var faint = new Path2D();
      var tangle = new Path2D();
      var sil = new Path2D();
      for (i = 0; i < E.length; i++) {
        var e = E[i];
        var d0 = DRAWN[e[2]];
        var d1 = e[3] >= 0 ? DRAWN[e[3]] : 0;
        if (!d0 && !d1) continue;
        var isSil = e[3] < 0 || (e[2] < MESH.nBody && e[3] < MESH.nBody && FRONT[e[2]] !== FRONT[e[3]]);
        var path = isSil ? sil : e[4] > 0.35 ? tangle : faint;
        path.moveTo(SX[e[0]], SY[e[0]]);
        path.lineTo(SX[e[1]], SY[e[1]]);
      }
      ctx.strokeStyle = rgba(edgeCol, 0.12);
      ctx.lineWidth = 0.7;
      ctx.stroke(faint);
      ctx.strokeStyle = rgba(mix(edgeCol, hotCol, 0.25), 0.5);
      ctx.lineWidth = 0.8;
      ctx.stroke(tangle);
      ctx.strokeStyle = rgba(edgeCol, 0.16);
      ctx.lineWidth = 5;
      ctx.stroke(sil);
      ctx.strokeStyle = rgba(mix(edgeCol, hotCol, 0.35), 0.9);
      ctx.lineWidth = 1.2;
      ctx.stroke(sil);

      // constellation segments
      var con = new Path2D();
      var S = MESH.segs;
      for (i = 0; i < S.length; i++) {
        if (!VIS[S[i][0]] || !VIS[S[i][1]]) continue;
        con.moveTo(SX[S[i][0]], SY[S[i][0]]);
        con.lineTo(SX[S[i][1]], SY[S[i][1]]);
      }
      ctx.strokeStyle = rgba(hotCol, 0.55);
      ctx.lineWidth = 0.9;
      ctx.stroke(con);

      // twinkling nodes
      var r0 = Math.max(0.9, 1.05 * p.sc);
      var N = MESH.nodes;
      for (i = 0; i < N.length; i++) {
        var vi = N[i][0];
        if (!VIS[vi]) continue;
        var tw = 0.5 + 0.5 * Math.sin(time * 2.6 + N[i][1]);
        var rr = r0 * (0.8 + N[i][2] * 0.9);
        if (N[i][2] > 0.7) {
          ctx.fillStyle = rgba(nodeCol, 0.18 * tw);
          ctx.beginPath();
          ctx.arc(SX[vi], SY[vi], rr * 4, 0, 6.2832);
          ctx.fill();
        }
        ctx.fillStyle = rgba(mix(nodeCol, hotCol, tw * 0.5), 0.55 + 0.45 * tw);
        ctx.beginPath();
        ctx.arc(SX[vi], SY[vi], rr, 0, 6.2832);
        ctx.fill();
      }

      // eye on the side facing the viewer
      var eye = SZ[MESH.eyeR] < SZ[MESH.eyeL] ? MESH.eyeR : MESH.eyeL;
      ctx.fillStyle = rgba(hotCol, 0.25);
      ctx.beginPath();
      ctx.arc(SX[eye], SY[eye], r0 * 4.5, 0, 6.2832);
      ctx.fill();
      ctx.fillStyle = rgba(hotCol, 1);
      ctx.beginPath();
      ctx.arc(SX[eye], SY[eye], r0 * 1.8, 0, 6.2832);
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
        var al = q.life / q.max;
        ctx.strokeStyle = rgba(pal.node, 0.6 * al);
        ctx.fillStyle = rgba(pal.node, q.kind === 'bubble' ? 0.08 * al : 0.9 * al);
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

      if (runT < end - 0.05) {
        drawDolphin(p, runT);
        var tip = { x: SX[MESH.tail], y: SY[MESH.tail] };
        if (p.depth > 0.2 && Math.random() < 0.35) {
          spawn(tip.x, tip.y, (Math.random() - 0.5) * 18, -22 - Math.random() * 30, 1.6, 1.5 + Math.random() * 2.5, 'bubble');
        }
        var pad = 14;
        if (!touched && tip.x > wRect.left - pad && tip.x < wRect.right + pad && tip.y > wRect.top - pad && tip.y < wRect.bottom + pad) {
          touched = true;
          touchUntil = now + touchHoldMs;
          onTouch(true);
          rings.push({ x: tip.x, y: tip.y, r: Ls * 0.45, life: 1.1, max: 1.1 });
          rings.push({ x: tip.x, y: tip.y, r: Ls * 0.25, life: 0.8, max: 0.8 });
          for (var s = 0; s < 18; s++) {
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
        ctx.clearRect(0, 0, W, H);
        if (loop && !destroyed) loopTimer = setTimeout(replay, loopDelayMs);
      }
    }

    function drawStatic() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      drawDolphin(pose(T[2]), 0);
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
        if (frozenAt !== null) api.renderAt(frozenAt);
        else if (reduced) drawStatic();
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

    if (opts.autoStart !== false) {
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(replay);
      else replay();
    }

    return api;
  }

  return createCyberDolphin;
});
