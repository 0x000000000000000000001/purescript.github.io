/**
 * PureScript Crystal Geometry & Target Language Emblems
 *
 * Pure math helpers + vector silhouettes for:
 * - The triangulated PureScript crystal mark (< ≡ >) from img/logo.svg
 * - The target language emblems (JS, Go, Erlang, Ruby, Rust, Java, .NET/C#, C++, Python, Lua)
 * - 3D angular mineral crystal shards and internal glyph diamond facets
 */
(function () {
  'use strict';

  const LOGO_BOUNDS = {
    minX: 6.809,
    maxX: 89.59,
    minY: 6.575,
    maxY: 57.627,
    cx: 48.2,
    cy: 32.101,
    w: 82.781,
    h: 51.052,
  };

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpRgb(c1, c2, t) {
    return [
      c1[0] + (c2[0] - c1[0]) * t,
      c1[1] + (c2[1] - c1[1]) * t,
      c1[2] + (c2[2] - c1[2]) * t,
    ];
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function hexToRgb(hex) {
    const n = parseInt(hex.replace('#', ''), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function hash2(x, y) {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }

  function normalize3(x, y, z) {
    const len = Math.hypot(x, y, z) || 1;
    return [x / len, y / len, z / len];
  }

  /**
   * Subdivide a convex quad into diamond-beveled crystal triangles along a central ridge.
   */
  function triangulateCrystalRibbon(p0, p1, p2, p3, segments, pieceId, baseTilt) {
    const facets = [];
    const topPts = [];
    const botPts = [];
    const midPts = [];

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const tx = lerp(p0[0], p1[0], t);
      const ty = lerp(p0[1], p1[1], t);
      const bx = lerp(p3[0], p2[0], t);
      const by = lerp(p3[1], p2[1], t);
      topPts.push([tx, ty]);
      botPts.push([bx, by]);
      midPts.push([(tx + bx) * 0.5, (ty + by) * 0.5]);
    }

    const dx = p1[0] - p0[0];
    const dy = p1[1] - p0[1];
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;

    const px = p3[0] - p0[0];
    const py = p3[1] - p0[1];
    const plen = Math.hypot(px, py) || 1;
    const nx = px / plen;
    const ny = py / plen;

    function pushFacet(a, b, c, side, segIdx) {
      const cx = (a[0] + b[0] + c[0]) / 3;
      const cy = (a[1] + b[1] + c[1]) / 3;
      const jitter = (hash2(cx * 0.7 + segIdx, cy * 0.7 + pieceId) - 0.5) * 0.28;
      facets.push({
        pts: [a, b, c],
        cx,
        cy,
        normal: normalize3(
          nx * side * 0.58 + ux * jitter + baseTilt[0],
          ny * side * 0.58 + uy * jitter + baseTilt[1],
          0.78
        ),
        side,
        phase: hash2(cx, cy) * Math.PI * 2,
      });
    }

    for (let i = 0; i < segments; i++) {
      pushFacet(topPts[i], topPts[i + 1], midPts[i], -1, i);
      pushFacet(topPts[i + 1], midPts[i + 1], midPts[i], -0.55, i + 0.5);
      pushFacet(midPts[i], midPts[i + 1], botPts[i], 0.55, i);
      pushFacet(midPts[i + 1], botPts[i + 1], botPts[i], 1, i + 0.5);
    }

    return facets;
  }

  /**
   * Decompose the official PureScript emblem (< ≡ >) from img/logo.svg
   * into 116 precision-cut diamond crystal facets.
   */
  function buildPureScriptLogoFacets() {
    const facets = [];

    // Three horizontal chamfered bars
    facets.push(
      ...triangulateCrystalRibbon(
        [30.777, 13.96], [59.156, 13.96], [65.617, 19.997], [37.238, 19.997],
        4, 1, [0, -0.15]
      ),
      ...triangulateCrystalRibbon(
        [37.238, 29.085], [65.619, 29.085], [59.156, 35.12], [30.775, 35.12],
        4, 2, [0.05, 0]
      ),
      ...triangulateCrystalRibbon(
        [30.775, 44.206], [59.156, 44.206], [65.619, 50.241], [37.238, 50.241],
        4, 3, [0, 0.15]
      )
    );

    // Left chevron `<`
    const lOuterTop = [7.689, 37.53];
    const lApex = [6.809, 39.664];
    const lOuterBot = [7.689, 41.797];
    const lInner = [14.094, 39.663];

    facets.push(
      ...triangulateCrystalRibbon(
        lOuterTop, [23.519, 21.699], [27.789, 25.97], lInner,
        4, 4, [-0.22, -0.18]
      ),
      ...triangulateCrystalRibbon(
        lInner, [27.789, 53.36], [23.519, 57.627], lOuterBot,
        4, 4, [-0.22, 0.18]
      ),
      {
        pts: [lApex, lOuterTop, lInner],
        cx: (lApex[0] + lOuterTop[0] + lInner[0]) / 3,
        cy: (lApex[1] + lOuterTop[1] + lInner[1]) / 3,
        normal: normalize3(-0.65, -0.35, 0.7),
        side: -1,
        phase: 0.4,
      },
      {
        pts: [lApex, lInner, lOuterBot],
        cx: (lApex[0] + lInner[0] + lOuterBot[0]) / 3,
        cy: (lApex[1] + lInner[1] + lOuterBot[1]) / 3,
        normal: normalize3(-0.65, 0.35, 0.7),
        side: 1,
        phase: 1.2,
      }
    );

    // Right chevron `>`
    const rOuterTop = [88.705, 22.407];
    const rApex = [89.59, 24.538];
    const rOuterBot = [88.705, 26.677];
    const rInner = [82.301, 24.54];

    facets.push(
      ...triangulateCrystalRibbon(
        [72.881, 6.575], rOuterTop, rInner, [68.613, 10.844],
        4, 5, [0.22, -0.18]
      ),
      ...triangulateCrystalRibbon(
        [68.613, 38.235], rInner, rOuterBot, [72.881, 42.504],
        4, 5, [0.22, 0.18]
      ),
      {
        pts: [rApex, rInner, rOuterTop],
        cx: (rApex[0] + rInner[0] + rOuterTop[0]) / 3,
        cy: (rApex[1] + rInner[1] + rOuterTop[1]) / 3,
        normal: normalize3(0.65, -0.35, 0.7),
        side: -1,
        phase: 2.1,
      },
      {
        pts: [rApex, rOuterBot, rInner],
        cx: (rApex[0] + rOuterBot[0] + rInner[0]) / 3,
        cy: (rApex[1] + rOuterBot[1] + rInner[1]) / 3,
        normal: normalize3(0.65, 0.35, 0.7),
        side: 1,
        phase: 2.9,
      }
    );

    return facets;
  }

  /**
   * Build crisp geometric target language emblem Path2D objects in normalized [-1, 1] space.
   */
  function buildTargetEmblemPaths() {
    const cache = {};

    function chamferRect(p, s, cut) {
      p.moveTo(-s + cut, -s);
      p.lineTo(s - cut, -s);
      p.lineTo(s, -s + cut);
      p.lineTo(s, s - cut);
      p.lineTo(s - cut, s);
      p.lineTo(-s + cut, s);
      p.lineTo(-s, s - cut);
      p.lineTo(-s, -s + cut);
      p.closePath();
    }

    function hexagonPath(p, r) {
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 3;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) p.moveTo(x, y);
        else p.lineTo(x, y);
      }
      p.closePath();
    }

    // JavaScript — chamfered square frame + bold JS monogram
    {
      const frame = new Path2D();
      chamferRect(frame, 0.86, 0.14);

      const glyph = new Path2D();
      glyph.moveTo(-0.20, -0.24);
      glyph.lineTo(-0.02, -0.24);
      glyph.lineTo(-0.02, 0.28);
      glyph.bezierCurveTo(-0.02, 0.55, -0.17, 0.67, -0.39, 0.67);
      glyph.bezierCurveTo(-0.54, 0.67, -0.63, 0.59, -0.69, 0.48);
      glyph.lineTo(-0.54, 0.36);
      glyph.bezierCurveTo(-0.50, 0.44, -0.44, 0.49, -0.36, 0.49);
      glyph.bezierCurveTo(-0.25, 0.49, -0.20, 0.43, -0.20, 0.26);
      glyph.closePath();

      glyph.moveTo(0.68, -0.10);
      glyph.lineTo(0.54, 0.01);
      glyph.bezierCurveTo(0.49, -0.07, 0.43, -0.11, 0.37, -0.11);
      glyph.bezierCurveTo(0.29, -0.11, 0.25, -0.07, 0.25, -0.01);
      glyph.bezierCurveTo(0.25, 0.05, 0.30, 0.08, 0.42, 0.13);
      glyph.bezierCurveTo(0.61, 0.20, 0.72, 0.29, 0.72, 0.44);
      glyph.bezierCurveTo(0.72, 0.60, 0.58, 0.68, 0.39, 0.68);
      glyph.bezierCurveTo(0.23, 0.68, 0.12, 0.60, 0.07, 0.48);
      glyph.lineTo(0.21, 0.37);
      glyph.bezierCurveTo(0.26, 0.46, 0.32, 0.51, 0.40, 0.51);
      glyph.bezierCurveTo(0.48, 0.51, 0.54, 0.47, 0.54, 0.41);
      glyph.bezierCurveTo(0.54, 0.35, 0.48, 0.31, 0.36, 0.26);
      glyph.bezierCurveTo(0.18, 0.19, 0.08, 0.11, 0.08, -0.03);
      glyph.bezierCurveTo(0.08, -0.18, 0.21, -0.27, 0.38, -0.27);
      glyph.bezierCurveTo(0.51, -0.27, 0.61, -0.21, 0.68, -0.10);
      glyph.closePath();

      const accent = new Path2D();
      accent.moveTo(-0.56, -0.52);
      accent.lineTo(-0.46, -0.62);
      accent.lineTo(-0.36, -0.52);
      accent.lineTo(-0.46, -0.42);
      accent.closePath();

      cache.js = { glyph, frame, accent, fillRule: 'nonzero' };
    }

    // Erlang — heavy stylized lowercase 'e' inside a chamfered seal
    {
      const frame = new Path2D();
      chamferRect(frame, 0.86, 0.16);

      const glyph = new Path2D();
      glyph.moveTo(0.58, 0.25);
      glyph.bezierCurveTo(0.49, 0.52, 0.26, 0.66, -0.03, 0.66);
      glyph.bezierCurveTo(-0.44, 0.66, -0.66, 0.37, -0.66, -0.02);
      glyph.bezierCurveTo(-0.66, -0.43, -0.41, -0.68, 0.01, -0.68);
      glyph.bezierCurveTo(0.42, -0.68, 0.65, -0.42, 0.65, -0.04);
      glyph.lineTo(0.65, 0.08);
      glyph.lineTo(-0.32, 0.08);
      glyph.bezierCurveTo(-0.29, 0.30, -0.15, 0.42, 0.05, 0.42);
      glyph.bezierCurveTo(0.21, 0.42, 0.33, 0.35, 0.40, 0.22);
      glyph.closePath();

      glyph.moveTo(-0.32, -0.14);
      glyph.lineTo(0.32, -0.14);
      glyph.bezierCurveTo(0.30, -0.34, 0.17, -0.45, 0.0, -0.45);
      glyph.bezierCurveTo(-0.18, -0.45, -0.29, -0.34, -0.32, -0.14);
      glyph.closePath();

      cache.erlang = { glyph, frame, fillRule: 'evenodd' };
    }

    // Go — slanted 'GO' wordmark with three speed bars
    {
      const sk = (x, y) => [x - 0.18 * y, y];
      const glyph = new Path2D();

      [
        [-0.94, -0.27, -0.64, -0.16],
        [-1.00, -0.06, -0.62, 0.05],
        [-0.90, 0.15, -0.64, 0.26],
      ].forEach(([x1, y1, x2, y2]) => {
        const a = sk(x1, y1);
        const b = sk(x2, y1);
        const c = sk(x2, y2);
        const d = sk(x1, y2);
        glyph.moveTo(a[0], a[1]);
        glyph.lineTo(b[0], b[1]);
        glyph.lineTo(c[0], c[1]);
        glyph.lineTo(d[0], d[1]);
        glyph.closePath();
      });

      const gx = -0.19;
      for (let i = 0; i <= 32; i++) {
        const a = lerp(-0.52, -Math.PI * 2 + 0.05, i / 32);
        const p = sk(gx + Math.cos(a) * 0.36, Math.sin(a) * 0.46);
        if (i === 0) glyph.moveTo(p[0], p[1]);
        else glyph.lineTo(p[0], p[1]);
      }
      let p = sk(gx - 0.03, 0.01);
      glyph.lineTo(p[0], p[1]);
      p = sk(gx - 0.03, 0.18);
      glyph.lineTo(p[0], p[1]);
      p = sk(gx + 0.14, 0.18);
      glyph.lineTo(p[0], p[1]);
      for (let i = 0; i <= 24; i++) {
        const a = lerp(0.72, Math.PI * 2 - 0.54, i / 24);
        const q = sk(gx + Math.cos(a) * 0.18, Math.sin(a) * 0.25);
        glyph.lineTo(q[0], q[1]);
      }
      glyph.closePath();

      const ox = 0.57;
      for (let i = 0; i <= 32; i++) {
        const a = (i / 32) * Math.PI * 2;
        const pt = sk(ox + Math.cos(a) * 0.36, Math.sin(a) * 0.46);
        if (i === 0) glyph.moveTo(pt[0], pt[1]);
        else glyph.lineTo(pt[0], pt[1]);
      }
      glyph.closePath();
      for (let i = 0; i <= 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const pt = sk(ox + Math.cos(a) * 0.17, Math.sin(a) * 0.25);
        if (i === 0) glyph.moveTo(pt[0], pt[1]);
        else glyph.lineTo(pt[0], pt[1]);
      }
      glyph.closePath();

      cache.go = { glyph, frame: null, fillRule: 'evenodd' };
    }

    // Python — twin symmetric interlocking serpents with eye cutouts
    {
      const glyph = new Path2D();

      function addSnake(sign) {
        const sx = (x) => x * sign;
        const sy = (y) => y * sign;
        glyph.moveTo(sx(-0.02), sy(-0.44));
        glyph.lineTo(sx(-0.41), sy(-0.44));
        glyph.lineTo(sx(-0.41), sy(-0.62));
        glyph.bezierCurveTo(sx(-0.41), sy(-0.82), sx(-0.22), sy(-0.88), sx(0.0), sy(-0.88));
        glyph.bezierCurveTo(sx(0.24), sy(-0.88), sx(0.42), sy(-0.80), sx(0.42), sy(-0.58));
        glyph.lineTo(sx(0.42), sy(-0.18));
        glyph.bezierCurveTo(sx(0.42), sy(-0.05), sx(0.32), sy(-0.03), sx(0.18), sy(-0.03));
        glyph.lineTo(sx(-0.22), sy(-0.03));
        glyph.bezierCurveTo(sx(-0.39), sy(-0.03), sx(-0.47), sy(0.07), sx(-0.47), sy(0.24));
        glyph.lineTo(sx(-0.47), sy(0.41));
        glyph.lineTo(sx(-0.62), sy(0.41));
        glyph.bezierCurveTo(sx(-0.81), sy(0.41), sx(-0.88), sy(0.22), sx(-0.88), sy(0.0));
        glyph.bezierCurveTo(sx(-0.88), sy(-0.24), sx(-0.80), sy(-0.40), sx(-0.60), sy(-0.40));
        glyph.lineTo(sx(-0.02), sy(-0.40));
        glyph.closePath();

        const ex = sx(-0.21);
        const ey = sy(-0.65);
        glyph.moveTo(ex + 0.078, ey);
        glyph.arc(ex, ey, 0.078, 0, Math.PI * 2);
        glyph.closePath();
      }

      addSnake(1);
      addSnake(-1);
      cache.python = { glyph, frame: null, fillRule: 'evenodd' };
    }

    // C++ — crystal hexagon + bold 'C++'
    {
      const frame = new Path2D();
      hexagonPath(frame, 0.90);

      const glyph = new Path2D();
      const cx = -0.18;
      const rOut = 0.44;
      const rIn = 0.22;
      const a0 = 0.66;
      const a1 = Math.PI * 2 - 0.66;
      glyph.moveTo(cx + Math.cos(a0) * rOut, Math.sin(a0) * rOut);
      glyph.arc(cx, 0, rOut, a0, a1, false);
      glyph.lineTo(cx + Math.cos(a1) * rIn, Math.sin(a1) * rIn);
      glyph.arc(cx, 0, rIn, a1, a0, true);
      glyph.closePath();

      const addPlus = (px, py, arm, thick) => {
        glyph.moveTo(px - thick, py - arm);
        glyph.lineTo(px + thick, py - arm);
        glyph.lineTo(px + thick, py - thick);
        glyph.lineTo(px + arm, py - thick);
        glyph.lineTo(px + arm, py + thick);
        glyph.lineTo(px + thick, py + thick);
        glyph.lineTo(px + thick, py + arm);
        glyph.lineTo(px - thick, py + arm);
        glyph.lineTo(px - thick, py + thick);
        glyph.lineTo(px - arm, py + thick);
        glyph.lineTo(px - arm, py - thick);
        glyph.lineTo(px - thick, py - thick);
        glyph.closePath();
      };
      addPlus(0.22, 0, 0.115, 0.039);
      addPlus(0.50, 0, 0.115, 0.039);

      cache.cpp = { glyph, frame, fillRule: 'nonzero' };
    }

    // Lua — celestial orb with crater + satellite moon + orbital ring
    {
      const glyph = new Path2D();
      const ox = -0.08;
      const oy = 0.08;
      glyph.moveTo(ox + 0.60, oy);
      glyph.arc(ox, oy, 0.60, 0, Math.PI * 2);
      glyph.closePath();

      const hx = ox + 0.24;
      const hy = oy - 0.24;
      glyph.moveTo(hx + 0.17, hy);
      glyph.arc(hx, hy, 0.17, 0, Math.PI * 2);
      glyph.closePath();

      glyph.moveTo(0.56 + 0.145, -0.56);
      glyph.arc(0.56, -0.56, 0.145, 0, Math.PI * 2);
      glyph.closePath();

      const frame = new Path2D();
      frame.arc(ox, oy, 0.86, 0, Math.PI * 2);

      cache.lua = { glyph, frame, fillRule: 'evenodd', dashedFrame: true };
    }

    // Rust — 12-tooth faceted gear ring + bold 'R'
    {
      const glyph = new Path2D();
      const steps = 12 * 4;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2 - Math.PI / 2;
        const r = i % 4 < 2 ? 0.88 : 0.72;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) glyph.moveTo(x, y);
        else glyph.lineTo(x, y);
      }
      glyph.closePath();

      glyph.moveTo(0.54, 0);
      glyph.arc(0, 0, 0.54, 0, Math.PI * 2);
      glyph.closePath();

      glyph.moveTo(-0.30, -0.34);
      glyph.lineTo(0.06, -0.34);
      glyph.bezierCurveTo(0.28, -0.34, 0.32, -0.22, 0.32, -0.12);
      glyph.bezierCurveTo(0.32, 0.0, 0.24, 0.06, 0.12, 0.08);
      glyph.lineTo(0.34, 0.35);
      glyph.lineTo(0.14, 0.35);
      glyph.lineTo(-0.04, 0.10);
      glyph.lineTo(-0.12, 0.10);
      glyph.lineTo(-0.12, 0.35);
      glyph.lineTo(-0.30, 0.35);
      glyph.closePath();

      glyph.moveTo(-0.12, -0.20);
      glyph.lineTo(0.04, -0.20);
      glyph.bezierCurveTo(0.13, -0.20, 0.14, -0.16, 0.14, -0.12);
      glyph.bezierCurveTo(0.14, -0.08, 0.12, -0.05, 0.04, -0.05);
      glyph.lineTo(-0.12, -0.05);
      glyph.closePath();

      cache.rust = { glyph, frame: null, fillRule: 'evenodd' };
    }

    // Java: stylized steaming coffee cup, handle, saucer, and twin vapor curves
    {
      const glyph = new Path2D();

      // Cup body
      glyph.moveTo(-0.46, -0.06);
      glyph.lineTo(0.32, -0.06);
      glyph.lineTo(0.24, 0.44);
      glyph.bezierCurveTo(0.22, 0.56, 0.12, 0.62, -0.07, 0.62);
      glyph.bezierCurveTo(-0.26, 0.62, -0.36, 0.56, -0.38, 0.44);
      glyph.closePath();

      // Handle outer ring
      glyph.moveTo(0.31, 0.02);
      glyph.lineTo(0.47, 0.02);
      glyph.bezierCurveTo(0.66, 0.02, 0.72, 0.13, 0.70, 0.25);
      glyph.bezierCurveTo(0.68, 0.39, 0.55, 0.46, 0.37, 0.46);
      glyph.lineTo(0.26, 0.46);
      glyph.lineTo(0.28, 0.34);
      glyph.lineTo(0.39, 0.34);
      glyph.bezierCurveTo(0.50, 0.34, 0.56, 0.30, 0.57, 0.23);
      glyph.bezierCurveTo(0.58, 0.16, 0.53, 0.13, 0.44, 0.13);
      glyph.lineTo(0.30, 0.13);
      glyph.closePath();

      // Saucer base
      glyph.moveTo(-0.62, 0.70);
      glyph.lineTo(0.50, 0.70);
      glyph.bezierCurveTo(0.44, 0.80, 0.24, 0.84, -0.06, 0.84);
      glyph.bezierCurveTo(-0.36, 0.84, -0.56, 0.80, -0.62, 0.70);
      glyph.closePath();

      // Twin rising steam ribbons
      const addSteam = (sx, topY) => {
        glyph.moveTo(sx - 0.05, -0.18);
        glyph.bezierCurveTo(sx - 0.18, -0.36, sx + 0.14, -0.50, sx - 0.02, topY);
        glyph.lineTo(sx + 0.09, topY + 0.04);
        glyph.bezierCurveTo(sx + 0.22, -0.46, sx - 0.06, -0.34, sx + 0.06, -0.18);
        glyph.closePath();
      };
      addSteam(-0.20, -0.78);
      addSteam(0.08, -0.84);

      cache.java = { glyph, frame: null, fillRule: 'nonzero' };
    }

    // .NET (C# & F#): crystal hexagon + bold geometric C# monogram
    {
      const frame = new Path2D();
      hexagonPath(frame, 0.90);

      const glyph = new Path2D();
      const cx = -0.22;
      const rOut = 0.44;
      const rIn = 0.22;
      const a0 = 0.66;
      const a1 = Math.PI * 2 - 0.66;
      glyph.moveTo(cx + Math.cos(a0) * rOut, Math.sin(a0) * rOut);
      glyph.arc(cx, 0, rOut, a0, a1, false);
      glyph.lineTo(cx + Math.cos(a1) * rIn, Math.sin(a1) * rIn);
      glyph.arc(cx, 0, rIn, a1, a0, true);
      glyph.closePath();

      // Sharp '#' symbol (two slightly slanted vertical bars + two horizontal bars)
      const addSlantBar = (xMid) => {
        glyph.moveTo(xMid - 0.02, -0.25);
        glyph.lineTo(xMid + 0.06, -0.25);
        glyph.lineTo(xMid + 0.00, 0.25);
        glyph.lineTo(xMid - 0.08, 0.25);
        glyph.closePath();
      };
      addSlantBar(0.28);
      addSlantBar(0.49);

      const addHorizBar = (yMid) => {
        glyph.moveTo(0.14, yMid - 0.04);
        glyph.lineTo(0.62, yMid - 0.04);
        glyph.lineTo(0.61, yMid + 0.04);
        glyph.lineTo(0.13, yMid + 0.04);
        glyph.closePath();
      };
      addHorizBar(-0.09);
      addHorizBar(0.09);

      cache.dotnet = { glyph, frame, fillRule: 'nonzero' };
      cache.csharp = cache.dotnet;
    }

    // Ruby: classic faceted cut ruby gemstone silhouette + luminous inner facet ridges
    {
      const glyph = new Path2D();
      glyph.moveTo(-0.48, -0.68);
      glyph.lineTo(0.48, -0.68);
      glyph.lineTo(0.86, -0.20);
      glyph.lineTo(0.0, 0.84);
      glyph.lineTo(-0.86, -0.20);
      glyph.closePath();

      const accent = new Path2D();
      const addFacetRibbon = (x1, y1, x2, y2, hw) => {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy) || 1;
        const nx = (-dy / len) * hw;
        const ny = (dx / len) * hw;
        accent.moveTo(x1 + nx, y1 + ny);
        accent.lineTo(x2 + nx, y2 + ny);
        accent.lineTo(x2 - nx, y2 - ny);
        accent.lineTo(x1 - nx, y1 - ny);
        accent.closePath();
      };

      // Girdle band, crown shoulders, and pavilion facet creases
      addFacetRibbon(-0.82, -0.20, 0.82, -0.20, 0.018);
      addFacetRibbon(-0.46, -0.66, -0.34, -0.20, 0.017);
      addFacetRibbon(0.46, -0.66, 0.34, -0.20, 0.017);
      addFacetRibbon(-0.34, -0.20, 0.0, 0.79, 0.017);
      addFacetRibbon(0.34, -0.20, 0.0, 0.79, 0.017);

      // Subtle top-left crown specular glint
      accent.moveTo(-0.34, -0.58);
      accent.lineTo(-0.14, -0.58);
      accent.lineTo(-0.10, -0.32);
      accent.lineTo(-0.27, -0.32);
      accent.closePath();

      cache.ruby = { glyph, frame: null, accent, fillRule: 'nonzero' };
    }

    return cache;
  }

  /**
   * Generate a single 3D angular crystal shard (4 triangular faces meeting at a sharp ridge).
   */
  function createCrystalShard(bx, by, angle, length, width, seed, ringDepth) {
    const ux = Math.cos(angle);
    const uy = Math.sin(angle);
    const px = -uy;
    const py = ux;

    const skew = (hash2(seed * 3.1, bx * 0.1) - 0.5) * 0.26;
    const tipX = bx + ux * length + px * width * skew;
    const tipY = by + uy * length + py * width * skew;

    const ridgeFrac = 0.34 + hash2(seed * 5.7, by * 0.1) * 0.22;
    const ridgeX = bx + ux * (length * ridgeFrac) + px * width * (skew * 0.45);
    const ridgeY = by + uy * (length * ridgeFrac) + py * width * (skew * 0.45);

    const leftX = bx - px * (width * 0.52);
    const leftY = by - py * (width * 0.52);
    const rightX = bx + px * (width * 0.52);
    const rightY = by + py * (width * 0.52);
    const backX = bx - ux * (length * 0.22);
    const backY = by - uy * (length * 0.22);

    const faces = [
      {
        pts: [[leftX, leftY], [tipX, tipY], [ridgeX, ridgeY]],
        normal: normalize3(-px * 0.72 + ux * 0.28, -py * 0.72 + uy * 0.28, 0.66),
        faceTone: 1.08,
      },
      {
        pts: [[rightX, rightY], [ridgeX, ridgeY], [tipX, tipY]],
        normal: normalize3(px * 0.72 + ux * 0.24, py * 0.72 + uy * 0.24, 0.62),
        faceTone: 0.74,
      },
      {
        pts: [[leftX, leftY], [ridgeX, ridgeY], [backX, backY]],
        normal: normalize3(-ux * 0.55 - px * 0.35, -uy * 0.55 - py * 0.35, 0.72),
        faceTone: 0.56,
      },
      {
        pts: [[rightX, rightY], [backX, backY], [ridgeX, ridgeY]],
        normal: normalize3(-ux * 0.55 + px * 0.35, -uy * 0.55 + py * 0.35, 0.70),
        faceTone: 0.48,
      },
    ];

    return {
      cx: (bx + tipX) * 0.5,
      cy: (by + tipY) * 0.5,
      faces,
      ringDepth,
      phase: hash2(seed * 7.1, bx * 0.03) * Math.PI * 2,
    };
  }

  /**
   * Precompute tight crystalline diamond facets in [-1, 1] space for target emblem clip shading.
   */
  function buildInternalGlyphFacets() {
    const facets = [];
    const step = 0.28;
    const pts = [];

    for (let r = -5; r <= 5; r++) {
      const row = [];
      const ox = r % 2 !== 0 ? step * 0.5 : 0;
      for (let c = -5; c <= 5; c++) {
        const jx = (hash2(c * 2.1, r * 3.7) - 0.5) * step * 0.38;
        const jy = (hash2(c * 4.3, r * 1.9) - 0.5) * step * 0.38;
        row.push([c * step + ox + jx, r * step * 0.866 + jy]);
      }
      pts.push(row);
    }

    const push = (a, b, c, idx) => {
      const cx = (a[0] + b[0] + c[0]) / 3;
      const cy = (a[1] + b[1] + c[1]) / 3;
      if (Math.hypot(cx, cy) > 1.35) return;
      const sa = hash2(cx * 5.1 + idx, cy * 3.9);
      const sb = hash2(cx * 2.7, cy * 6.3 + idx);
      facets.push({
        pts: [a, b, c],
        cx,
        cy,
        normal: normalize3((sa - 0.5) * 1.25, (sb - 0.5) * 1.25, 0.78),
        chromaBias: sa,
      });
    };

    for (let r = 0; r < pts.length - 1; r++) {
      for (let c = 0; c < pts[r].length - 1; c++) {
        const p00 = pts[r][c];
        const p10 = pts[r][c + 1];
        const p01 = pts[r + 1][c];
        const p11 = pts[r + 1][c + 1];
        if (r % 2 === 0) {
          push(p00, p10, p01, r * 20 + c);
          push(p10, p11, p01, r * 20 + c + 10);
        } else {
          push(p00, p10, p11, r * 20 + c);
          push(p00, p11, p01, r * 20 + c + 10);
        }
      }
    }

    return facets;
  }

  window.PureScriptEmblems = {
    LOGO_BOUNDS,
    lerp,
    lerpRgb,
    clamp,
    hexToRgb,
    hash2,
    normalize3,
    buildPureScriptLogoFacets,
    buildTargetEmblemPaths,
    buildInternalGlyphFacets,
    createCrystalShard,
  };
})();
