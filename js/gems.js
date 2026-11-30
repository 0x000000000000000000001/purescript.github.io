/**
 * Faceted Gemstone Wall & Circular Mineral Écrins Renderer
 *
 * Pure Canvas 2D hero canvas (zero external dependencies, DPR-aware,
 * prefers-reduced-motion friendly). Renders:
 * 1. Dark faceted precious-stone wall with organic sparkles & cursor light
 * 2. Two circular obsidian écrins (PureScript + Target) ringed by angular druse
 * 3. A stepping-stone crystal path linking the two écrins as light diffuses outward
 * 4. The triangulated luminous PureScript crystal & light-revealed target emblems
 * 5. Optional nocturnal mascot cameos via window.PureScriptCritters
 */
(function () {
  'use strict';

  const {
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
  } = window.PureScriptEmblems;

  // Dark precious-stone mineral base palette for background wall facets (RGB)
  const MINERAL_PALETTE = [
    [13, 18, 33], // Deep obsidian
    [18, 28, 54], // Midnight sapphire
    [25, 21, 50], // Dark amethyst
    [13, 33, 45], // Deep tourmaline
    [32, 20, 38], // Dark garnet
    [28, 25, 28], // Smoky quartz
    [16, 24, 42], // PureScript slate navy
  ];

  const CORE_WHITE = [248, 251, 255];

  class GemstoneWall {
    constructor(canvas, options) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.reducedMotion =
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      this.width = 0;
      this.height = 0;
      this.dpr = 1;

      this.wallTriangles = [];
      this.logoRawFacets = buildPureScriptLogoFacets();
      this.logoScreenFacets = [];
      this.logoCenter = { x: 0, y: 0, scale: 1, width: 300, height: 185, radius: 150 };

      // Two circular mineral écrins + stepping-stone crystal path
      this.mainEcrinRadius = 150;
      this.mainCavityPts = [];
      this.mainFloorTris = [];
      this.alcove = { x: 0, y: 0, radius: 74, distFromLogo: 260 };
      this.alcoveCavityPts = [];
      this.alcoveFloorTris = [];
      this.druseShards = [];
      this.veinShards = [];
      this.steppingStones = [];

      this.targetEmblems = buildTargetEmblemPaths();
      this.glyphFacets = buildInternalGlyphFacets();

      // Target emblem reveal state
      this.activeTargetId = (options && options.targetId) || 'js';
      this.pendingTargetId = null;
      this.pendingSwitchAt = 0;
      this.alcoveFlash = 0.85;
      this.currentAlcoveReveal = 0.5;
      this.onAlcoveClick = (options && options.onAlcoveClick) || null;
      this.hoveringAlcove = false;

      // Dynamic target accent color
      this.currentAccent = hexToRgb((options && options.accent) || '#f5c542');
      this.targetAccent = this.currentAccent.slice();

      // Interactive pointer light
      this.pointer = { x: 0, y: 0, tx: 0, ty: 0, active: false };

      // Outward luminous pulse waves
      this.waves = [];
      this.lastAutoWave = 0;
      this.startTime = performance.now();
      this.lastFrameTime = this.startTime;
      this.visible = true;

      // Nocturnal mascot cameo layer (Python snakes, Go gophers, Rust crabs)
      this.critters = window.PureScriptCritters
        ? window.PureScriptCritters.create(this.reducedMotion)
        : null;

      this._bindEvents();
      this.resize();
      this.triggerPulse(1.0);

      if (this.critters) {
        this.critters.setTarget(this.activeTargetId, this.width, this.height, performance.now());
      }

      if (this.reducedMotion) {
        this.render(performance.now());
      } else {
        this._loop(performance.now());
      }
    }

    _bindEvents() {
      let resizeTimer = null;
      window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          this.resize();
          if (this.reducedMotion) this.render(performance.now());
        }, 120);
      });

      const hero = this.canvas.parentElement || window;
      hero.addEventListener(
        'pointermove',
        (e) => {
          const rect = this.canvas.getBoundingClientRect();
          const px = e.clientX - rect.left;
          const py = e.clientY - rect.top;
          this.pointer.tx = px;
          this.pointer.ty = py;
          this.pointer.active = true;

          const overAlcove =
            Math.hypot(px - this.alcove.x, py - this.alcove.y) < this.alcove.radius * 1.15;
          if (overAlcove !== this.hoveringAlcove) {
            this.hoveringAlcove = overAlcove;
            hero.style.cursor = overAlcove && this.onAlcoveClick ? 'pointer' : '';
          }
        },
        { passive: true }
      );

      hero.addEventListener(
        'pointerleave',
        () => {
          this.pointer.active = false;
          this.hoveringAlcove = false;
          hero.style.cursor = '';
        },
        { passive: true }
      );

      hero.addEventListener('click', (e) => {
        if (!this.onAlcoveClick || e.target.closest('a, button')) return;
        const rect = this.canvas.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        if (Math.hypot(px - this.alcove.x, py - this.alcove.y) < this.alcove.radius * 1.18) {
          this.onAlcoveClick();
        }
      });

      if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver(
          (entries) => {
            this.visible = entries[0] ? entries[0].isIntersecting : true;
          },
          { threshold: 0.01 }
        );
        observer.observe(this.canvas);
      }
    }

    setTarget(targetId, hex, emitWave) {
      const nextColor = hexToRgb(hex);
      const now = performance.now();
      this.targetAccent = nextColor;

      if (this.critters) {
        this.critters.setTarget(targetId, this.width, this.height, now);
      }

      if (this.reducedMotion) {
        this.activeTargetId = targetId;
        this.currentAccent = nextColor.slice();
        this.alcoveFlash = 0.9;
        this.render(now);
        return;
      }

      if (emitWave !== false) {
        const wave = this.triggerPulse(1.22, nextColor.slice());
        const travelMs =
          wave && wave.speed > 0
            ? clamp((this.alcove.distFromLogo / wave.speed) * 1000 * 0.72, 90, 320)
            : 160;
        this.pendingTargetId = targetId;
        this.pendingSwitchAt = now + travelMs;
      } else {
        this.activeTargetId = targetId;
      }
    }

    triggerPulse(strength, colorRgb) {
      const wave = {
        start: performance.now(),
        strength: strength || 0.85,
        color: colorRgb || this.targetAccent.slice(),
        speed: Math.max(this.width, this.height) * 0.48,
        bandWidth: Math.min(this.width, this.height) * 0.23,
      };
      this.waves.push(wave);
      if (this.waves.length > 5) this.waves.shift();
      return wave;
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      this.width = Math.max(320, Math.round(rect.width));
      this.height = Math.max(480, Math.round(rect.height));
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      const isMobile = this.width < 920;

      // Two circular écrins linked by stepping-stone crystals:
      // Desktop: stacked vertically on the right; Mobile: side-by-side at top
      const logoTargetWidth = isMobile
        ? clamp(this.width * 0.36, 128, 178)
        : clamp(Math.min(this.width * 0.255, this.height * 0.345), 205, 325);
      const scale = logoTargetWidth / LOGO_BOUNDS.w;
      const mainR = logoTargetWidth * 0.61;
      const alcoveRadius = isMobile
        ? clamp(this.width * 0.102, 40, 54)
        : clamp(Math.min(this.width * 0.068, this.height * 0.088), 58, 82);

      const centerX = isMobile ? this.width * 0.28 : this.width * 0.73;
      const centerY = isMobile
        ? Math.max(88 + mainR * 0.9, this.height * 0.22)
        : Math.max(106 + mainR * 1.08, this.height * 0.355);

      this.mainEcrinRadius = mainR;
      this.logoCenter = {
        x: centerX,
        y: centerY,
        scale,
        width: logoTargetWidth,
        height: logoTargetWidth * (LOGO_BOUNDS.h / LOGO_BOUNDS.w),
        radius: mainR,
      };

      const alcoveX = isMobile ? this.width * 0.80 : this.width * 0.73;
      const desiredY = centerY + mainR + alcoveRadius + clamp(this.height * 0.135, 84, 134);
      const alcoveY = isMobile
        ? centerY + 6
        : clamp(desiredY, centerY + mainR + alcoveRadius + 70, this.height - alcoveRadius * 1.18);

      this.alcove = {
        x: alcoveX,
        y: alcoveY,
        radius: alcoveRadius,
        distFromLogo: Math.hypot(alcoveX - centerX, alcoveY - centerY),
      };

      if (!this.pointer.active) {
        this.pointer.x = centerX;
        this.pointer.y = centerY;
        this.pointer.tx = centerX;
        this.pointer.ty = centerY;
      }

      this._buildLogoScreenMesh();
      this._buildWallMesh();
      this._buildMineralDruse();
    }

    _buildLogoScreenMesh() {
      const { x: cx, y: cy, scale } = this.logoCenter;
      const ox = cx - LOGO_BOUNDS.cx * scale;
      const oy = cy - LOGO_BOUNDS.cy * scale;

      this.logoScreenFacets = this.logoRawFacets.map((f) => {
        const pts = f.pts.map(([px, py]) => [ox + px * scale, oy + py * scale]);
        return {
          pts,
          cx: (pts[0][0] + pts[1][0] + pts[2][0]) / 3,
          cy: (pts[0][1] + pts[1][1] + pts[2][1]) / 3,
          normal: f.normal,
          side: f.side,
          phase: f.phase,
        };
      });
    }

    _buildWallMesh() {
      const w = this.width;
      const h = this.height;
      const cell = clamp(Math.round(Math.min(w, h) / 13.5), 48, 72);
      const rowH = cell * 0.8660254;
      const cols = Math.ceil(w / cell) + 4;
      const rows = Math.ceil(h / rowH) + 4;

      const grid = [];
      for (let r = -2; r <= rows; r++) {
        const row = [];
        const offsetX = r % 2 !== 0 ? cell * 0.5 : 0;
        for (let c = -2; c <= cols; c++) {
          const jx = (hash2(c * 1.37, r * 2.19) - 0.5) * cell * 0.42;
          const jy = (hash2(c * 2.71, r * 1.13) - 0.5) * rowH * 0.42;
          row.push([c * cell + offsetX + jx, r * rowH + jy]);
        }
        grid.push(row);
      }

      const tris = [];
      const lc = this.logoCenter;
      const ac = this.alcove;

      const addTri = (a, b, c, idx) => {
        const cx = (a[0] + b[0] + c[0]) / 3;
        const cy = (a[1] + b[1] + c[1]) / 3;
        const regionVal =
          Math.sin(cx * 0.0045 + cy * 0.003) * 0.5 +
          Math.cos(cx * 0.002 - cy * 0.005) * 0.5;
        const seedA = hash2(cx * 0.05 + idx, cy * 0.05);
        const seedB = hash2(cx * 0.13, cy * 0.09 + idx);
        const palIdx =
          Math.abs(Math.floor((regionVal + 1.5 + seedA * 1.8) * 3.1)) %
          MINERAL_PALETTE.length;

        tris.push({
          pts: [a, b, c],
          cx,
          cy,
          normal: normalize3((seedA - 0.5) * 1.15, (seedB - 0.5) * 1.15, 0.82),
          baseColor: MINERAL_PALETTE[palIdx],
          dist: Math.hypot(cx - lc.x, cy - lc.y),
          distAlcove: Math.hypot(cx - ac.x, cy - ac.y),
          phase: seedB * Math.PI * 2,
          freq: 0.45 + seedA * 0.75,
          isPreciousAccent: seedA > 0.84,
          glintPhase: seedA * 17.3,
        });
      };

      for (let r = 0; r < grid.length - 1; r++) {
        const isOdd = (r - 2) % 2 !== 0;
        const rowA = grid[r];
        const rowB = grid[r + 1];
        for (let c = 0; c < rowA.length - 1; c++) {
          const p00 = rowA[c];
          const p10 = rowA[c + 1];
          const p01 = rowB[c];
          const p11 = rowB[c + 1];
          if (isOdd) {
            addTri(p00, p10, p11, r * 100 + c);
            addTri(p00, p11, p01, r * 100 + c + 50);
          } else {
            addTri(p00, p10, p01, r * 100 + c);
            addTri(p10, p11, p01, r * 100 + c + 50);
          }
        }
      }

      this.wallTriangles = tris;
    }

    _buildCircularEcrin(cx, cy, radius, rimCount, zone, seedBase) {
      const cavityPts = [];
      for (let i = 0; i < rimCount; i++) {
        const a = (i / rimCount) * Math.PI * 2;
        const jag = 0.93 + hash2(i * 3.7 + seedBase, 1.9) * 0.14;
        cavityPts.push([cx + Math.cos(a) * radius * jag, cy + Math.sin(a) * radius * jag]);
      }

      const floorTris = [];
      const midRing = [];
      const innerRing = [];
      const hasTwoRings = radius > 110;

      for (let i = 0; i < rimCount; i++) {
        const tMid = (hasTwoRings ? 0.62 : 0.48) + hash2(i * 4.9 + seedBase, 8.2) * 0.1;
        midRing.push([lerp(cx, cavityPts[i][0], tMid), lerp(cy, cavityPts[i][1], tMid)]);
        if (hasTwoRings) {
          const tIn = 0.28 + hash2(i * 2.3 + seedBase, 5.1) * 0.1;
          innerRing.push([lerp(cx, cavityPts[i][0], tIn), lerp(cy, cavityPts[i][1], tIn)]);
        }
      }

      const centerPt = [
        cx + (hash2(seedBase + 1, 2) - 0.5) * 5,
        cy + (hash2(seedBase + 3, 4) - 0.5) * 5,
      ];

      const pushFloor = (a, b, c, s) => {
        const tx = (a[0] + b[0] + c[0]) / 3;
        const ty = (a[1] + b[1] + c[1]) / 3;
        floorTris.push({
          pts: [a, b, c],
          dist: Math.hypot(tx - cx, ty - cy),
          shade: 0.68 + hash2(s, 7.1) * 0.48,
        });
      };

      for (let i = 0; i < rimCount; i++) {
        const next = (i + 1) % rimCount;
        if (hasTwoRings) {
          pushFloor(centerPt, innerRing[i], innerRing[next], seedBase + i * 5 + 1);
          pushFloor(innerRing[i], midRing[i], midRing[next], seedBase + i * 5 + 2);
          pushFloor(innerRing[i], midRing[next], innerRing[next], seedBase + i * 5 + 3);
          pushFloor(midRing[i], cavityPts[i], cavityPts[next], seedBase + i * 5 + 4);
          pushFloor(midRing[i], cavityPts[next], midRing[next], seedBase + i * 5 + 5);
        } else {
          pushFloor(centerPt, midRing[i], midRing[next], seedBase + i * 3 + 1);
          pushFloor(midRing[i], cavityPts[i], cavityPts[next], seedBase + i * 3 + 2);
          pushFloor(midRing[i], cavityPts[next], midRing[next], seedBase + i * 3 + 3);
        }
      }

      // Dense double ring of angular crystal shards encircling the cavity rim
      const shards = [];
      const shardUnit = clamp(radius * 0.44, 24, 52);
      const outerCount = Math.round(clamp((radius * 2 * Math.PI) / (shardUnit * 0.52), 26, 56));
      const innerCount = Math.round(outerCount * 1.25);

      for (let i = 0; i < outerCount; i++) {
        const a = (i / outerCount) * Math.PI * 2 + (hash2(i + seedBase, 2.3) - 0.5) * 0.14;
        const rad = radius * (1.0 + hash2(i * 2.7 + seedBase, 4.1) * 0.16);
        const jut = a + (hash2(i * 5.1 + seedBase, 6.2) - 0.5) * 0.95;
        const len = shardUnit * (0.44 + hash2(i * 7.3 + seedBase, 1.7) * 0.42);
        const wid = shardUnit * (0.26 + hash2(i * 3.9 + seedBase, 8.8) * 0.22);
        const sh = createCrystalShard(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, jut, len, wid, seedBase + i + 10, 0);
        sh.zone = zone;
        shards.push(sh);
      }

      for (let i = 0; i < innerCount; i++) {
        const a = (i / innerCount) * Math.PI * 2 + (hash2(i * 1.7 + seedBase, 9.3) - 0.5) * 0.11;
        const rad = radius * (0.91 + hash2(i * 6.3 + seedBase, 2.1) * 0.13);
        const inward = a + Math.PI + (hash2(i * 4.4 + seedBase, 3.3) - 0.5) * 1.0;
        const len = shardUnit * (0.30 + hash2(i * 8.1 + seedBase, 5.5) * 0.30);
        const wid = shardUnit * (0.18 + hash2(i * 2.9 + seedBase, 7.1) * 0.16);
        const sh = createCrystalShard(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, inward, len, wid, seedBase + i + 200, 1);
        sh.zone = zone;
        shards.push(sh);
      }

      return { cavityPts, floorTris, shards };
    }

    _buildMineralDruse() {
      const lc = this.logoCenter;
      const ac = this.alcove;
      const mainR = this.mainEcrinRadius;
      const subR = ac.radius;
      const isMobile = this.width < 920;

      // 1. Two distinct circular mineral écrins
      const mainEcrin = this._buildCircularEcrin(lc.x, lc.y, mainR, 20, 'main', 100);
      const subEcrin = this._buildCircularEcrin(ac.x, ac.y, subR, 16, 'sub', 500);

      this.mainCavityPts = mainEcrin.cavityPts;
      this.mainFloorTris = mainEcrin.floorTris;
      this.alcoveCavityPts = subEcrin.cavityPts;
      this.alcoveFloorTris = subEcrin.floorTris;
      this.druseShards = [...mainEcrin.shards, ...subEcrin.shards];

      // 2. Stepping-stone crystal path ("cailloux dans une rivière") between both circular écrins
      const adx = ac.x - lc.x;
      const ady = ac.y - lc.y;
      const dist = Math.hypot(adx, ady) || 1;
      const ux = adx / dist;
      const uy = ady / dist;
      const px = -uy;
      const py = ux;
      const axisAngle = Math.atan2(uy, ux);

      const startAlong = mainR * 1.03;
      const endAlong = Math.max(startAlong + 20, dist - subR * 1.03);
      const stoneCount = isMobile ? 4 : clamp(Math.round((endAlong - startAlong) / 26), 4, 6);

      const fordShards = [];
      const steppingStones = [];

      for (let i = 0; i < stoneCount; i++) {
        const tStone = stoneCount === 1 ? 0.5 : i / (stoneCount - 1);
        const along = lerp(startAlong, endAlong, tStone);
        const env = Math.sin(tStone * Math.PI);
        const sideSign = i % 2 === 0 ? -1 : 1;
        const lateral =
          (sideSign * 0.42 + (hash2(i * 4.3, 7.9) - 0.5) * 0.36) *
          clamp(subR * 0.52, 18, 38) *
          (0.35 + 0.65 * env);

        const sx = lc.x + ux * along + px * lateral;
        const sy = lc.y + uy * along + py * lateral;
        const stoneRadius = clamp(
          subR * (0.28 + (1 - env) * 0.08 + hash2(i * 2.9, 5.1) * 0.09),
          13,
          28
        );

        steppingStones.push({ x: sx, y: sy, r: stoneRadius });

        const pieces = 3 + (i % 2);
        const baseA = axisAngle + (hash2(i * 6.7, 2.1) - 0.5) * 1.2;
        for (let k = 0; k < pieces; k++) {
          const pieceAngle =
            baseA + (k / pieces) * Math.PI * 2 + (hash2(i * 11 + k, 3.7) - 0.5) * 0.45;
          const offR = k === 0 ? 0 : stoneRadius * (0.24 + hash2(i * 7 + k, 8.3) * 0.25);
          const bx = sx + Math.cos(pieceAngle + Math.PI) * offR * 0.45;
          const by = sy + Math.sin(pieceAngle + Math.PI) * offR * 0.45;
          const len = stoneRadius * (k === 0 ? 1.15 : 0.78 + hash2(i * 5 + k, 1.9) * 0.34);
          const wid = len * (0.64 + hash2(i * 3 + k, 6.2) * 0.24);
          const sh = createCrystalShard(bx, by, pieceAngle, len, wid, 900 + i * 10 + k, 1);
          sh.zone = 'ford';
          sh.distFromLogo = Math.hypot(sx - lc.x, sy - lc.y);
          sh.fordT = tStone;
          fordShards.push(sh);
        }
      }

      this.steppingStones = steppingStones;
      this.veinShards = fordShards;
    }

    _loop(now) {
      requestAnimationFrame((t) => this._loop(t));
      if (this.visible) this.render(now);
    }

    _getWaveEnergyAt(dist, now, maxRadius, fallbackColor) {
      let waveEnergy = 0;
      let waveColor = fallbackColor;
      for (let w = 0; w < this.waves.length; w++) {
        const wave = this.waves[w];
        const age = (now - wave.start) * 0.001;
        const waveRadius = age * wave.speed;
        const delta = Math.abs(dist - waveRadius);
        if (delta < wave.bandWidth) {
          const band = Math.cos((delta / wave.bandWidth) * Math.PI * 0.5);
          const decay = Math.max(0, 1 - waveRadius / maxRadius);
          const e = band * band * decay * wave.strength;
          if (e > waveEnergy) {
            waveEnergy = e;
            waveColor = wave.color;
          }
        }
      }
      return { waveEnergy, waveColor };
    }

    _sampleCavernLight(x, y, now, maxRadius) {
      const lc = this.logoCenter;
      const ac = this.alcove;
      const dLogo = Math.hypot(x - lc.x, y - lc.y);
      const dAlcove = Math.hypot(x - ac.x, y - ac.y);
      const dPtr = Math.hypot(x - this.pointer.x, y - this.pointer.y);

      const logoGlow = Math.exp(-(dLogo * dLogo) / (2 * lc.radius * lc.radius * 1.45)) * 0.65;
      const alcoveGlow =
        Math.exp(-(dAlcove * dAlcove) / (2 * ac.radius * ac.radius * 3.2)) *
        this.currentAlcoveReveal *
        0.58;
      const ptrGlow = this.pointer.active
        ? Math.pow(clamp(1 - dPtr / 260, 0, 1), 1.6) * 0.72
        : 0;
      const { waveEnergy } = this._getWaveEnergyAt(dLogo, now, maxRadius, this.currentAccent);

      return clamp(0.38 + logoGlow + alcoveGlow + ptrGlow + waveEnergy * 0.72, 0.38, 1.0);
    }

    _drawWall(ctx, now, t, accent, maxRadius, breath) {
      const lc = this.logoCenter;
      const ac = this.alcove;
      const lightRadius = Math.max(this.width, this.height) * 0.42;

      for (let i = 0; i < this.wallTriangles.length; i++) {
        const tri = this.wallTriangles[i];
        const slowPulse = this.reducedMotion ? 0.35 : 0.5 + 0.5 * Math.sin(t * tri.freq + tri.phase);

        let sparkle = 0;
        if (tri.isPreciousAccent && !this.reducedMotion) {
          sparkle = Math.pow(Math.max(0, Math.sin(t * 1.15 + tri.glintPhase)), 10) * 0.75;
        }

        const ldx = this.pointer.x - tri.cx;
        const ldy = this.pointer.y - tri.cy;
        const lFalloff = Math.max(0, 1 - Math.hypot(ldx, ldy) / lightRadius);
        const lDir = normalize3(ldx, ldy, 220);
        const ndotl = Math.max(
          0,
          tri.normal[0] * lDir[0] + tri.normal[1] * lDir[1] + tri.normal[2] * lDir[2]
        );
        const cursorSpec = Math.pow(ndotl, 3.2) * lFalloff * lFalloff * 0.9;

        const logoSpill =
          Math.exp(-(tri.dist * tri.dist) / (2 * lc.radius * lc.radius * 1.25)) *
          (0.32 + 0.24 * breath);
        const alcoveSpill =
          Math.exp(-(tri.distAlcove * tri.distAlcove) / (2 * ac.radius * ac.radius * 2.4)) *
          (0.18 + this.alcoveFlash * 0.26);

        const { waveEnergy, waveColor } = this._getWaveEnergyAt(tri.dist, now, maxRadius, accent);
        const staticShade = 0.78 + tri.normal[0] * -0.18 + tri.normal[1] * -0.22;

        const glowAmt = clamp(
          slowPulse * 0.09 +
            sparkle * 0.55 +
            cursorSpec * 0.42 +
            logoSpill * 0.65 +
            alcoveSpill * 0.55 +
            waveEnergy * 0.58,
          0,
          0.95
        );

        const mixCol = waveEnergy > 0.12 ? waveColor : accent;
        const specBoost = (cursorSpec * 0.4 + sparkle * 0.65 + waveEnergy * 0.25) * 95;
        const r = clamp(Math.round(tri.baseColor[0] * staticShade + mixCol[0] * glowAmt * 0.72 + specBoost * 0.9), 6, 255);
        const g = clamp(Math.round(tri.baseColor[1] * staticShade + mixCol[1] * glowAmt * 0.72 + specBoost * 0.95), 9, 255);
        const b = clamp(Math.round(tri.baseColor[2] * staticShade + mixCol[2] * glowAmt * 0.72 + specBoost), 16, 255);

        const p = tri.pts;
        ctx.beginPath();
        ctx.moveTo(p[0][0], p[0][1]);
        ctx.lineTo(p[1][0], p[1][1]);
        ctx.lineTo(p[2][0], p[2][1]);
        ctx.closePath();

        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fill();

        const edgeAlpha = clamp(
          0.065 + logoSpill * 0.22 + alcoveSpill * 0.24 + waveEnergy * 0.34 + cursorSpec * 0.26 + sparkle * 0.35,
          0.05,
          0.55
        );
        ctx.strokeStyle = `rgba(${Math.round(lerp(140, mixCol[0], 0.65))},${Math.round(
          lerp(170, mixCol[1], 0.65)
        )},${Math.round(lerp(220, mixCol[2], 0.65))},${edgeAlpha.toFixed(3)})`;
        ctx.lineWidth = 0.85;
        ctx.stroke();
      }
    }

    _drawShardCluster(ctx, shards, now, t, accent, maxRadius, alcoveReveal, breath, isFord) {
      const lc = this.logoCenter;
      const ac = this.alcove;

      for (let i = 0; i < shards.length; i++) {
        const s = shards[i];
        const distLogo = isFord ? s.distFromLogo : Math.hypot(s.cx - lc.x, s.cy - lc.y);
        const { waveEnergy, waveColor } = this._getWaveEnergyAt(distLogo, now, maxRadius, accent);

        const pdx = this.pointer.x - s.cx;
        const pdy = this.pointer.y - s.cy;
        const pFalloff = Math.max(0, 1 - Math.hypot(pdx, pdy) / 250);
        const pDir = normalize3(pdx, pdy, 150);

        const isMain = s.zone === 'main';
        const lightSrcX = isMain || isFord ? lc.x : ac.x;
        const lightSrcY = isMain || isFord ? lc.y : ac.y;
        const rimLightDir = normalize3(lightSrcX - s.cx, lightSrcY - s.cy, 85);

        const haloSpread = isFord
          ? Math.exp(-(distLogo * distLogo) / (2 * this.mainEcrinRadius * this.mainEcrinRadius * 2.35)) *
              (0.42 + breath * 0.48) +
            alcoveReveal * (s.fordT || 0) * 0.38
          : 0;

        const chamberEnergy = isMain ? 0.44 + breath * 0.42 : isFord ? haloSpread : alcoveReveal;
        const innerWeight = isFord ? 0.96 : s.ringDepth > 0.5 ? 1.0 : 0.48;
        const fordSkip =
          isFord && !this.reducedMotion
            ? Math.pow(Math.max(0, Math.sin(t * 1.75 - (s.fordT || 0) * Math.PI * 1.15)), 3) * 0.42
            : 0;
        const crystalPulse = this.reducedMotion
          ? 0.4
          : Math.pow(Math.max(0, Math.sin(t * 1.45 + s.phase)), 5) * 0.6;
        const mixCol = waveEnergy > 0.14 ? waveColor : accent;

        for (let fi = 0; fi < s.faces.length; fi++) {
          const f = s.faces[fi];
          const cavityDot = Math.max(
            0,
            f.normal[0] * rimLightDir[0] + f.normal[1] * rimLightDir[1] + f.normal[2] * rimLightDir[2]
          );
          const ptrDot = Math.max(
            0,
            f.normal[0] * pDir[0] + f.normal[1] * pDir[1] + f.normal[2] * pDir[2]
          );
          const spec = Math.pow(ptrDot, 4.2) * pFalloff * 0.95;

          const energy = clamp(
            chamberEnergy * innerWeight * (0.28 + cavityDot * 0.72) +
              waveEnergy * (isFord ? 1.05 : 0.78) +
              fordSkip +
              spec * 0.65 +
              crystalPulse * 0.3,
            0,
            1.3
          );

          const chroma = Math.min(energy * 0.66, 0.92);
          const highlight = Math.pow(clamp(energy, 0, 1), 2.15) * (0.35 + cavityDot * 0.55) * 142;

          const r = clamp(Math.round(11 * f.faceTone + mixCol[0] * chroma + highlight * 0.86), 5, 255);
          const g = clamp(Math.round(15 * f.faceTone + mixCol[1] * chroma + highlight * 0.9), 7, 255);
          const b = clamp(Math.round(26 * f.faceTone + mixCol[2] * chroma + highlight), 12, 255);

          const p = f.pts;
          ctx.beginPath();
          ctx.moveTo(p[0][0], p[0][1]);
          ctx.lineTo(p[1][0], p[1][1]);
          ctx.lineTo(p[2][0], p[2][1]);
          ctx.closePath();

          ctx.fillStyle = `rgb(${r},${g},${b})`;
          ctx.fill();

          const edgeAlpha = clamp(0.09 + energy * 0.44 + spec * 0.45 + fordSkip * 0.38, 0.07, 0.88);
          ctx.strokeStyle = `rgba(${Math.round(lerp(185, mixCol[0], 0.5))},${Math.round(
            lerp(202, mixCol[1], 0.5)
          )},${Math.round(lerp(240, mixCol[2], 0.5))},${edgeAlpha.toFixed(3)})`;
          ctx.lineWidth = s.ringDepth > 0.5 || isFord ? 0.82 : 0.65;
          ctx.stroke();
        }
      }
    }

    _drawMineralEcrins(ctx, now, t, accent, maxRadius, breath) {
      const lc = this.logoCenter;
      const ac = this.alcove;
      const mainR = this.mainEcrinRadius;
      const subR = ac.radius;

      const { waveEnergy, waveColor } = this._getWaveEnergyAt(ac.distFromLogo, now, maxRadius, accent);

      if (this.pendingTargetId && now >= this.pendingSwitchAt) {
        this.activeTargetId = this.pendingTargetId;
        this.pendingTargetId = null;
        this.alcoveFlash = 1.0;
      }

      if (waveEnergy > 0.32) {
        this.alcoveFlash = Math.max(this.alcoveFlash, clamp(waveEnergy * 1.05, 0, 1));
      }

      this.alcoveFlash = this.reducedMotion ? 0.78 : this.alcoveFlash * 0.986;

      const ptrDist = Math.hypot(this.pointer.x - ac.x, this.pointer.y - ac.y);
      const pointerReveal = this.pointer.active
        ? Math.pow(clamp(1 - ptrDist / (subR * 2.6), 0, 1), 1.6) * 0.92
        : 0;
      const pulseWave = this.reducedMotion
        ? 0.75
        : Math.pow(0.5 + 0.5 * Math.sin(t * 1.75 - 0.85), 2.4) * 0.42;

      const alcoveReveal = clamp(
        0.13 + pulseWave + this.alcoveFlash * 0.78 + waveEnergy * 0.55 + pointerReveal,
        0.12,
        1.0
      );
      this.currentAlcoveReveal = alcoveReveal;

      const swapFade = this.pendingTargetId
        ? clamp((this.pendingSwitchAt - now) / 160, 0.12, 1)
        : 1;
      const glowCol = waveEnergy > 0.16 ? waveColor : accent;

      const drawCircularBed = (pts, tris, cx, cy, R, litStrength, withEmblem) => {
        if (!pts.length) return;
        ctx.save();
        ctx.beginPath();
        pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt[0], pt[1]) : ctx.lineTo(pt[0], pt[1])));
        ctx.closePath();

        ctx.shadowColor = 'rgba(2, 4, 10, 0.92)';
        ctx.shadowBlur = 24;
        ctx.fillStyle = '#04060d';
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.clip();

        const radSq = 2 * R * R * 0.42;
        for (let i = 0; i < tris.length; i++) {
          const ft = tris[i];
          const lit = Math.exp(-(ft.dist * ft.dist) / radSq) * litStrength;
          const r = clamp(Math.round(6 * ft.shade + glowCol[0] * lit * 0.36), 3, 255);
          const g = clamp(Math.round(9 * ft.shade + glowCol[1] * lit * 0.36), 4, 255);
          const b = clamp(Math.round(17 * ft.shade + glowCol[2] * lit * 0.40), 8, 255);

          ctx.beginPath();
          ctx.moveTo(ft.pts[0][0], ft.pts[0][1]);
          ctx.lineTo(ft.pts[1][0], ft.pts[1][1]);
          ctx.lineTo(ft.pts[2][0], ft.pts[2][1]);
          ctx.closePath();
          ctx.fillStyle = `rgb(${r},${g},${b})`;
          ctx.fill();

          ctx.strokeStyle = `rgba(${Math.round(glowCol[0])},${Math.round(
            glowCol[1]
          )},${Math.round(glowCol[2])},${(0.03 + lit * 0.15).toFixed(3)})`;
          ctx.lineWidth = 0.6;
          ctx.stroke();
        }

        ctx.globalCompositeOperation = 'screen';
        const innerGlow = ctx.createRadialGradient(cx, cy, R * 0.05, cx, cy, R * 1.15);
        innerGlow.addColorStop(
          0,
          `rgba(${Math.round(lerp(255, glowCol[0], 0.6))},${Math.round(
            lerp(255, glowCol[1], 0.6)
          )},${Math.round(lerp(255, glowCol[2], 0.6))},${(litStrength * 0.34).toFixed(3)})`
        );
        innerGlow.addColorStop(
          0.55,
          `rgba(${Math.round(glowCol[0])},${Math.round(glowCol[1])},${Math.round(
            glowCol[2]
          )},${(litStrength * 0.16).toFixed(3)})`
        );
        innerGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = innerGlow;
        ctx.fillRect(cx - R * 1.35, cy - R * 1.35, R * 2.7, R * 2.7);
        ctx.globalCompositeOperation = 'source-over';

        if (withEmblem) {
          this._drawTargetCrystalEmblem(ctx, t, glowCol, alcoveReveal * swapFade);
        }

        const rimShade = ctx.createRadialGradient(cx, cy, R * 0.58, cx, cy, R * 1.16);
        rimShade.addColorStop(0, 'rgba(4, 6, 12, 0)');
        rimShade.addColorStop(1, 'rgba(3, 5, 11, 0.66)');
        ctx.fillStyle = rimShade;
        ctx.fillRect(cx - R * 1.3, cy - R * 1.3, R * 2.6, R * 2.6);
        ctx.restore();
      };

      // Circular sockets: PureScript (large) + Target language (small)
      drawCircularBed(this.mainCavityPts, this.mainFloorTris, lc.x, lc.y, mainR, 0.52 + breath * 0.34, false);
      drawCircularBed(this.alcoveCavityPts, this.alcoveFloorTris, ac.x, ac.y, subR, alcoveReveal, true);

      // Cast shadows under stepping-stone outcrops protruding from the gemstone wall
      if (this.steppingStones.length) {
        ctx.save();
        for (let i = 0; i < this.steppingStones.length; i++) {
          const st = this.steppingStones[i];
          const sg = ctx.createRadialGradient(st.x, st.y + 3, st.r * 0.15, st.x, st.y + 3, st.r * 1.35);
          sg.addColorStop(0, 'rgba(3, 5, 12, 0.78)');
          sg.addColorStop(0.65, 'rgba(3, 5, 12, 0.38)');
          sg.addColorStop(1, 'rgba(3, 5, 12, 0)');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(st.x, st.y + 3, st.r * 1.35, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Stepping-stone crystals + both circular druse collars
      this._drawShardCluster(ctx, this.veinShards, now, t, accent, maxRadius, alcoveReveal, breath, true);
      this._drawShardCluster(ctx, this.druseShards, now, t, accent, maxRadius, alcoveReveal, breath, false);

      // Subtle volumetric aura spill over the target écrin at peak illumination
      if (alcoveReveal > 0.25) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const spill = ctx.createRadialGradient(ac.x, ac.y, subR * 0.15, ac.x, ac.y, subR * (1.45 + 0.12 * breath));
        spill.addColorStop(
          0,
          `rgba(${Math.round(glowCol[0])},${Math.round(glowCol[1])},${Math.round(
            glowCol[2]
          )},${((alcoveReveal - 0.15) * 0.22).toFixed(3)})`
        );
        spill.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = spill;
        ctx.beginPath();
        ctx.arc(ac.x, ac.y, subR * 1.65, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    _drawTargetCrystalEmblem(ctx, t, glowCol, reveal) {
      const emblem = this.targetEmblems[this.activeTargetId] || this.targetEmblems.js;
      if (!emblem) return;

      const ac = this.alcove;
      const glyphScale = ac.radius * 0.56;
      const lDir = normalize3((this.pointer.x - ac.x) / glyphScale, (this.pointer.y - ac.y) / glyphScale, 2.4);
      const sweep = this.reducedMotion ? 0 : Math.sin(t * 1.35 + 1.1) * 1.4;

      ctx.save();
      ctx.translate(ac.x, ac.y);
      ctx.scale(glyphScale, glyphScale);

      if (emblem.frame) {
        ctx.save();
        if (emblem.dashedFrame) ctx.setLineDash([0.11, 0.08]);
        if (this.activeTargetId === 'cpp') {
          ctx.fillStyle = `rgba(${Math.round(glowCol[0])},${Math.round(
            glowCol[1]
          )},${Math.round(glowCol[2])},${(0.03 + reveal * 0.14).toFixed(3)})`;
          ctx.fill(emblem.frame);
        }
        ctx.strokeStyle = `rgba(${Math.round(lerp(220, glowCol[0], 0.65))},${Math.round(
          lerp(235, glowCol[1], 0.65)
        )},${Math.round(lerp(255, glowCol[2], 0.65))},${(0.09 + reveal * 0.58).toFixed(3)})`;
        ctx.lineWidth = emblem.dashedFrame ? 0.038 : 0.055;
        ctx.stroke(emblem.frame);
        ctx.restore();
      }

      // Clipped internal crystal facets inside the target emblem silhouette
      ctx.save();
      ctx.clip(emblem.glyph, emblem.fillRule || 'nonzero');
      ctx.fillStyle = '#090e1c';
      ctx.fillRect(-1.2, -1.2, 2.4, 2.4);

      for (let i = 0; i < this.glyphFacets.length; i++) {
        const f = this.glyphFacets[i];
        const ndotl = clamp(f.normal[0] * lDir[0] + f.normal[1] * lDir[1] + f.normal[2] * lDir[2], 0.12, 1);
        const diag = f.cx * 0.72 + f.cy * 0.68;
        const sheen = Math.exp(-((diag - sweep) * (diag - sweep)) / 0.14) * 0.62 * reveal;

        const litBase = lerpRgb(CORE_WHITE, glowCol, 0.42 + f.chromaBias * 0.44);
        const intensity = clamp(reveal * (0.58 + ndotl * 0.52) + sheen * 0.45, 0.06, 1.0);

        const r = clamp(Math.round(lerp(14, litBase[0], intensity) + sheen * 90), 5, 255);
        const g = clamp(Math.round(lerp(20, litBase[1], intensity) + sheen * 95), 8, 255);
        const b = clamp(Math.round(lerp(36, litBase[2], intensity) + sheen * 105), 14, 255);

        const p = f.pts;
        ctx.beginPath();
        ctx.moveTo(p[0][0], p[0][1]);
        ctx.lineTo(p[1][0], p[1][1]);
        ctx.lineTo(p[2][0], p[2][1]);
        ctx.closePath();
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fill();

        ctx.strokeStyle = `rgba(255,255,255,${(0.04 + reveal * 0.24 + sheen * 0.35).toFixed(3)})`;
        ctx.lineWidth = 0.018;
        ctx.stroke();
      }
      ctx.restore();

      // Engraved bevel rim highlight
      ctx.save();
      ctx.shadowColor = `rgba(${Math.round(glowCol[0])},${Math.round(
        glowCol[1]
      )},${Math.round(glowCol[2])},${(reveal * 0.78).toFixed(3)})`;
      ctx.shadowBlur = 16 * reveal;
      ctx.strokeStyle = `rgba(${Math.round(lerp(255, glowCol[0], 0.35))},${Math.round(
        lerp(255, glowCol[1], 0.35)
      )},${Math.round(lerp(255, glowCol[2], 0.35))},${(0.14 + reveal * 0.78).toFixed(3)})`;
      ctx.lineWidth = 0.036;
      ctx.stroke(emblem.glyph);

      if (emblem.accent) {
        ctx.fillStyle = `rgba(${Math.round(lerp(255, glowCol[0], 0.4))},${Math.round(
          lerp(255, glowCol[1], 0.4)
        )},${Math.round(lerp(255, glowCol[2], 0.4))},${(0.12 + reveal * 0.75).toFixed(3)})`;
        ctx.fill(emblem.accent);
      }
      ctx.restore();

      ctx.restore();
    }

    _drawPureScriptCrystal(ctx, t, accent, breath) {
      const lc = this.logoCenter;
      const sweepPos = this.reducedMotion ? 0 : Math.sin(t * 0.85) * lc.radius * 1.35;

      // Radiant volumetric halo
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const outerGlow = ctx.createRadialGradient(
        lc.x,
        lc.y,
        lc.radius * 0.05,
        lc.x,
        lc.y,
        lc.radius * (1.25 + 0.18 * breath)
      );
      outerGlow.addColorStop(
        0,
        `rgba(${Math.round(lerp(255, accent[0], 0.45))},${Math.round(
          lerp(255, accent[1], 0.45)
        )},${Math.round(lerp(255, accent[2], 0.45))},${(0.36 + 0.18 * breath).toFixed(3)})`
      );
      outerGlow.addColorStop(
        0.42,
        `rgba(${Math.round(accent[0])},${Math.round(accent[1])},${Math.round(accent[2])},${(
          0.22 +
          0.12 * breath
        ).toFixed(3)})`
      );
      outerGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = outerGlow;
      ctx.beginPath();
      ctx.arc(lc.x, lc.y, lc.radius * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Triangulated PureScript crystal facets
      ctx.save();
      ctx.shadowColor = `rgba(${Math.round(accent[0])},${Math.round(accent[1])},${Math.round(
        accent[2]
      )},${(0.55 + 0.25 * breath).toFixed(2)})`;
      ctx.shadowBlur = 28 + 14 * breath;

      for (let i = 0; i < this.logoScreenFacets.length; i++) {
        const f = this.logoScreenFacets[i];
        const lDir = normalize3(this.pointer.x - f.cx, this.pointer.y - f.cy, 260);
        const ndotl = clamp(f.normal[0] * lDir[0] + f.normal[1] * lDir[1] + f.normal[2] * lDir[2], 0.15, 1);

        const diagCoord = (f.cx - lc.x) * 0.72 + (f.cy - lc.y) * 0.68;
        const sweepDist = Math.abs(diagCoord - sweepPos);
        const sweepGlint = Math.exp(-(sweepDist * sweepDist) / (2 * 52 * 52)) * 0.55;
        const localPulse = this.reducedMotion ? 0.7 : 0.5 + 0.5 * Math.sin(t * 2.3 + f.phase);

        const chromaMix = clamp(
          0.26 + (f.side > 0 ? 0.24 : 0.04) + (1 - ndotl) * 0.25 - sweepGlint * 0.3,
          0.08,
          0.68
        );
        const facetBase = lerpRgb(CORE_WHITE, accent, chromaMix);
        const lum = clamp(0.74 + ndotl * 0.34 + breath * 0.14 + localPulse * 0.08 + sweepGlint * 0.45, 0.65, 1.35);

        const p = f.pts;
        ctx.beginPath();
        ctx.moveTo(p[0][0], p[0][1]);
        ctx.lineTo(p[1][0], p[1][1]);
        ctx.lineTo(p[2][0], p[2][1]);
        ctx.closePath();

        ctx.fillStyle = `rgb(${clamp(Math.round(facetBase[0] * lum), 0, 255)},${clamp(
          Math.round(facetBase[1] * lum),
          0,
          255
        )},${clamp(Math.round(facetBase[2] * lum), 0, 255)})`;
        ctx.fill();

        ctx.shadowBlur = 0;
        const seamAlpha = clamp(0.28 + sweepGlint * 0.5 + ndotl * 0.22, 0.2, 0.85);
        ctx.strokeStyle = `rgba(255,255,255,${seamAlpha.toFixed(3)})`;
        ctx.lineWidth = 0.85;
        ctx.stroke();

        if (i % 8 === 0) ctx.shadowBlur = 22 + 12 * breath;
      }

      ctx.restore();
    }

    render(now) {
      const ctx = this.ctx;
      const t = (now - this.startTime) * 0.001;
      const dt = clamp((now - this.lastFrameTime) * 0.001, 0.001, 0.05);
      this.lastFrameTime = now;

      const colorEase = this.reducedMotion ? 1 : 0.055;
      this.currentAccent[0] += (this.targetAccent[0] - this.currentAccent[0]) * colorEase;
      this.currentAccent[1] += (this.targetAccent[1] - this.currentAccent[1]) * colorEase;
      this.currentAccent[2] += (this.targetAccent[2] - this.currentAccent[2]) * colorEase;

      if (!this.pointer.active) {
        this.pointer.tx = this.logoCenter.x + Math.cos(t * 0.52) * 145;
        this.pointer.ty = lerp(this.logoCenter.y, this.alcove.y, 0.32) + Math.sin(t * 0.42) * 120;
      }
      this.pointer.x += (this.pointer.tx - this.pointer.x) * 0.075;
      this.pointer.y += (this.pointer.ty - this.pointer.y) * 0.075;

      if (!this.reducedMotion && now - this.lastAutoWave > 4200) {
        this.lastAutoWave = now;
        this.triggerPulse(0.68, this.currentAccent.slice());
      }

      const maxRadius = Math.hypot(this.width, this.height) * 1.1;
      for (let i = this.waves.length - 1; i >= 0; i--) {
        const age = (now - this.waves[i].start) * 0.001;
        if (age * this.waves[i].speed > maxRadius + this.waves[i].bandWidth) {
          this.waves.splice(i, 1);
        }
      }

      ctx.fillStyle = '#080b14';
      ctx.fillRect(0, 0, this.width, this.height);

      const accent = this.currentAccent;
      const breath = this.reducedMotion ? 0.72 : 0.58 + 0.42 * (0.5 + 0.5 * Math.sin(t * 1.75));

      // 1. Background faceted gemstone wall
      this._drawWall(ctx, now, t, accent, maxRadius, breath);

      // 2. Readability vignette behind manifesto text
      const isMobile = this.width < 920;
      if (!isMobile) {
        const vig = ctx.createLinearGradient(0, 0, this.width * 0.68, 0);
        vig.addColorStop(0, 'rgba(7, 10, 18, 0.82)');
        vig.addColorStop(0.58, 'rgba(7, 10, 18, 0.56)');
        vig.addColorStop(1, 'rgba(7, 10, 18, 0)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, this.width, this.height);
      } else {
        const vig = ctx.createLinearGradient(0, this.height * 0.27, 0, this.height);
        vig.addColorStop(0, 'rgba(7, 10, 18, 0.08)');
        vig.addColorStop(0.32, 'rgba(7, 10, 18, 0.72)');
        vig.addColorStop(1, 'rgba(7, 10, 18, 0.88)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, this.width, this.height);
      }

      // 3. Nocturnal mascot cameos (Python snakes / Go gophers / Rust crabs)
      if (this.critters) {
        this.critters.updateAndDraw(ctx, now, dt, t, this.width, this.height, (x, y) =>
          this._sampleCavernLight(x, y, now, maxRadius)
        );
      }

      // 4. Two circular mineral écrins + stepping-stone crystal path + target emblem
      this._drawMineralEcrins(ctx, now, t, accent, maxRadius, breath);

      // 5. Sovereign triangulated PureScript crystal
      this._drawPureScriptCrystal(ctx, t, accent, breath);

      // 6. Soft bottom edge transition into page body
      const botFade = ctx.createLinearGradient(0, this.height - 110, 0, this.height);
      botFade.addColorStop(0, 'rgba(8, 11, 20, 0)');
      botFade.addColorStop(1, 'rgba(8, 11, 20, 1)');
      ctx.fillStyle = botFade;
      ctx.fillRect(0, this.height - 110, this.width, 110);
    }
  }

  window.PureScriptGems = {
    init(canvas, options) {
      return new GemstoneWall(canvas, options);
    },
  };
})();
