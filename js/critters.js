/**
 * Nocturnal Crystal Mascot Cameos
 *
 * Self-contained Canvas 2D cameo layer rendered on the gemstone wall for
 * targets with iconic mascots:
 * - Python -> twilight sapphire-and-gold serpents (fixed-segment follow-the-leader IK)
 * - Go     -> twilight aquamarine Go gophers leaping along curved diagonals
 * - Rust   -> nocturnal ember-copper Ferris crabs scuttling along sloped trajectories
 *
 * All other targets spawn nothing; previous mascots retire and fade out gracefully.
 */
(function () {
  'use strict';

  const { lerp, lerpRgb, clamp } = window.PureScriptEmblems;

  function speciesForTarget(targetId) {
    if (targetId === 'python') return 'snake';
    if (targetId === 'go') return 'gopher';
    if (targetId === 'rust') return 'crab';
    return null;
  }

  class CritterSystem {
    constructor(reducedMotion) {
      this.reducedMotion = Boolean(reducedMotion);
      this.items = [];
      this.activeSpecies = null;
      this.lastSpawn = 0;
    }

    setTarget(targetId, width, height, now) {
      const nextSpecies = speciesForTarget(targetId);
      if (nextSpecies === this.activeSpecies) return;

      for (let i = 0; i < this.items.length; i++) {
        if (!this.items[i].retiring) {
          this.items[i].retiring = true;
          this.items[i].retireAt = now;
        }
      }

      this.activeSpecies = nextSpecies;
      if (nextSpecies && !this.reducedMotion) {
        this._spawn(nextSpecies, width, height, now, { archetype: 'diag-up', inFrame: true });
        this._spawn(nextSpecies, width, height, now, { archetype: 'curve-down', inFrame: true });
        this._spawn(nextSpecies, width, height, now, { archetype: 'edge-sweep', inFrame: false });
        this.lastSpawn = now;
      }
    }

    _spawn(species, w, h, now, opts) {
      const width = w || 1200;
      const height = h || 800;
      const cfg = opts || {};

      const archetypes = ['diag-up', 'diag-down', 'curve-down', 'curve-up', 'edge-sweep'];
      const archetype =
        cfg.archetype || archetypes[Math.floor(Math.random() * archetypes.length)];

      const fromRight = Math.random() < 0.48;
      const pad = 54;
      let x, y, heading, turnRate;

      if (archetype === 'diag-up') {
        x = fromRight ? width + pad : -pad;
        y = height * (0.62 + Math.random() * 0.30);
        const tilt = 0.28 + Math.random() * 0.32;
        heading = fromRight ? Math.PI + tilt : -tilt;
        turnRate = (Math.random() - 0.5) * 0.14;
      } else if (archetype === 'diag-down') {
        x = fromRight ? width + pad : -pad;
        y = height * (0.14 + Math.random() * 0.26);
        const tilt = 0.26 + Math.random() * 0.32;
        heading = fromRight ? Math.PI - tilt : tilt;
        turnRate = (Math.random() - 0.5) * 0.14;
      } else if (archetype === 'curve-down') {
        x = fromRight ? width + pad : -pad;
        y = height * (0.18 + Math.random() * 0.26);
        heading = fromRight ? Math.PI + 0.14 : -0.14;
        turnRate = (fromRight ? -1 : 1) * (0.15 + Math.random() * 0.14);
      } else if (archetype === 'curve-up') {
        x = fromRight ? width + pad : -pad;
        y = height * (0.66 + Math.random() * 0.24);
        heading = fromRight ? Math.PI - 0.12 : 0.12;
        turnRate = (fromRight ? 1 : -1) * (0.15 + Math.random() * 0.14);
      } else {
        const fromTop = Math.random() < 0.35;
        x = width * (0.22 + Math.random() * 0.64);
        y = fromTop ? -pad : height + pad;
        heading = (fromTop ? Math.PI * 0.5 : -Math.PI * 0.5) + (Math.random() - 0.5) * 0.95;
        turnRate = (Math.random() - 0.5) * 0.22;
      }

      const bornInFrame = Boolean(cfg.inFrame);
      if (bornInFrame) {
        x = clamp(width * (0.18 + Math.random() * 0.68), 80, width - 80);
        y = clamp(height * (0.18 + Math.random() * 0.68), 96, height - 72);
      }

      const depth = 0.78 + Math.random() * 0.38;
      const baseScale = species === 'snake' ? 23 : species === 'gopher' ? 21 : 22;
      const baseSpeed = species === 'snake' ? 128 : species === 'gopher' ? 108 : 102;
      const scale = baseScale * depth;
      const speed = baseSpeed * (0.85 + depth * 0.3);

      const trail = [];
      if (species === 'snake') {
        const step = scale * 0.27;
        for (let k = 0; k < 20; k++) {
          trail.push([
            x - Math.cos(heading) * step * k,
            y - Math.sin(heading) * step * k,
          ]);
        }
      }

      this.items.push({
        species,
        x,
        y,
        heading,
        turnRate,
        wanderFreq: 1.4 + Math.random() * 1.4,
        wanderAmp: 0.22 + Math.random() * 0.28,
        speed,
        scale,
        depth,
        phase: Math.random() * Math.PI * 2,
        bornAt: now,
        bornInFrame,
        retiring: false,
        retireAt: 0,
        alpha: bornInFrame ? 0 : 1,
        trail,
      });
    }

    updateAndDraw(ctx, now, dt, t, width, height, sampleLight) {
      if (this.reducedMotion) return;

      if (this.activeSpecies) {
        let activeCount = 0;
        for (let i = 0; i < this.items.length; i++) {
          if (!this.items[i].retiring) activeCount++;
        }
        if (activeCount < 5 && now - this.lastSpawn > 1250) {
          this._spawn(this.activeSpecies, width, height, now);
          this.lastSpawn = now;
        }
      }

      if (!this.items.length) return;

      const margin = 135;
      for (let i = this.items.length - 1; i >= 0; i--) {
        const c = this.items[i];
        const speedMul = c.retiring ? 1.32 : 1.0;

        c.heading += c.turnRate * dt;
        const moveAng =
          c.species === 'snake'
            ? c.heading + Math.sin(t * 5.2 + c.phase) * 0.46
            : c.heading + Math.sin(t * c.wanderFreq + c.phase) * c.wanderAmp;

        const vx = Math.cos(moveAng) * c.speed * speedMul;
        const vy = Math.sin(moveAng) * c.speed * speedMul;
        c.x += vx * dt;
        c.y += vy * dt;

        // Exact follow-the-leader IK chain keeps snake vertebrae evenly spaced on curves
        if (c.species === 'snake' && c.trail.length > 1) {
          const segDist = c.scale * 0.27;
          c.trail[0][0] = c.x;
          c.trail[0][1] = c.y;
          for (let k = 1; k < c.trail.length; k++) {
            const prev = c.trail[k - 1];
            const cur = c.trail[k];
            const dx = cur[0] - prev[0];
            const dy = cur[1] - prev[1];
            const d = Math.hypot(dx, dy) || 0.001;
            cur[0] = prev[0] + (dx / d) * segDist;
            cur[1] = prev[1] + (dy / d) * segDist;
          }
        }

        if (c.retiring) {
          c.alpha = clamp(1 - ((now - c.retireAt) * 0.001) / 1.25, 0, 1);
          if (c.alpha <= 0.01) {
            this.items.splice(i, 1);
            continue;
          }
        } else if (c.bornInFrame) {
          c.alpha = clamp(((now - c.bornAt) * 0.001) / 0.55, 0, 1);
        }

        if (
          c.x > width + margin ||
          c.x < -margin ||
          c.y > height + margin ||
          c.y < -margin
        ) {
          this.items.splice(i, 1);
          continue;
        }

        const lum = sampleLight(c.x, c.y);
        const depthFade = 0.78 + c.depth * 0.2;

        ctx.save();
        ctx.globalAlpha = c.alpha * depthFade * lerp(0.56, 0.90, lum);
        if (c.species === 'snake') {
          this._drawSnake(ctx, c, t, lum);
        } else if (c.species === 'gopher') {
          this._drawGopher(ctx, c, t, vx, vy, lum);
        } else if (c.species === 'crab') {
          this._drawCrab(ctx, c, t, vx, vy, lum);
        }
        ctx.restore();
      }
    }

    _drawSnake(ctx, c, t, lum) {
      const pts = c.trail;
      if (!pts || pts.length < 4) return;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Continuous tapered crystalline body underneath dorsal diamond scales
      ctx.shadowColor = `rgba(78, 168, 255, ${(0.34 + lum * 0.48).toFixed(2)})`;
      ctx.shadowBlur = 12 + lum * 8;
      const bodyRgb = lerpRgb([24, 58, 118], [76, 162, 248], lum * 0.85);
      ctx.strokeStyle = `rgba(${Math.round(bodyRgb[0])},${Math.round(
        bodyRgb[1]
      )},${Math.round(bodyRgb[2])},${(0.45 + lum * 0.4).toFixed(2)})`;
      for (let i = pts.length - 1; i >= 1; i--) {
        const frac = 1 - i / pts.length;
        ctx.lineWidth = c.scale * (0.06 + 0.26 * Math.pow(frac, 0.65));
        ctx.beginPath();
        ctx.moveTo(pts[i][0], pts[i][1]);
        ctx.lineTo(pts[i - 1][0], pts[i - 1][1]);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;

      // Faceted sapphire & Python-gold dorsal scales
      const goldRgb = lerpRgb([86, 76, 44], [244, 206, 78], lum * 0.88);
      const blueRgb = lerpRgb([28, 66, 134], [96, 188, 255], lum * 0.86);
      const goldFill = `rgb(${Math.round(goldRgb[0])},${Math.round(goldRgb[1])},${Math.round(goldRgb[2])})`;
      const blueFill = `rgb(${Math.round(blueRgb[0])},${Math.round(blueRgb[1])},${Math.round(blueRgb[2])})`;
      const scaleEdge = `rgba(190, 232, 255, ${(0.28 + lum * 0.45).toFixed(2)})`;

      for (let i = pts.length - 2; i >= 1; i--) {
        const frac = 1 - i / pts.length;
        const r = c.scale * (0.065 + 0.165 * Math.pow(frac, 0.72));
        const px = pts[i][0];
        const py = pts[i][1];
        const ang = Math.atan2(pts[i - 1][1] - py, pts[i - 1][0] - px);

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(r * 1.45, 0);
        ctx.lineTo(0, -r * 0.88);
        ctx.lineTo(-r * 1.32, 0);
        ctx.lineTo(0, r * 0.88);
        ctx.closePath();
        ctx.fillStyle = i % 3 === 0 ? goldFill : blueFill;
        ctx.fill();
        ctx.strokeStyle = scaleEdge;
        ctx.lineWidth = 0.72;
        ctx.stroke();
        ctx.restore();
      }

      // Sculpted diamond head + flicking forked tongue
      const hx = pts[0][0];
      const hy = pts[0][1];
      const headAng = Math.atan2(hy - pts[1][1], hx - pts[1][0]);
      const hr = c.scale * 0.30;

      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(headAng);

      const tongueFlick = Math.sin(t * 5.6 + c.phase * 2.1);
      if (tongueFlick > 0.48) {
        const ext = ((tongueFlick - 0.48) / 0.52) * hr * 1.15;
        ctx.strokeStyle = `rgba(255, 128, 154, ${(0.45 + lum * 0.48).toFixed(2)})`;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(hr * 1.18, 0);
        ctx.lineTo(hr * 1.18 + ext, 0);
        ctx.lineTo(hr * 1.18 + ext + hr * 0.32, -hr * 0.24);
        ctx.moveTo(hr * 1.18 + ext, 0);
        ctx.lineTo(hr * 1.18 + ext + hr * 0.32, hr * 0.24);
        ctx.stroke();
      }

      const headRgb = lerpRgb([34, 78, 152], [110, 198, 255], lum * 0.88);
      ctx.shadowColor = `rgba(78, 168, 255, ${(0.38 + lum * 0.5).toFixed(2)})`;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(hr * 1.44, 0);
      ctx.lineTo(hr * 0.12, -hr * 0.88);
      ctx.lineTo(-hr * 1.02, -hr * 0.42);
      ctx.lineTo(-hr * 1.02, hr * 0.42);
      ctx.lineTo(hr * 0.12, hr * 0.88);
      ctx.closePath();
      ctx.fillStyle = `rgb(${Math.round(headRgb[0])},${Math.round(headRgb[1])},${Math.round(headRgb[2])})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(210, 240, 255, ${(0.42 + lum * 0.5).toFixed(2)})`;
      ctx.lineWidth = 0.95;
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#070b14';
      ctx.beginPath();
      ctx.arc(hr * 0.34, -hr * 0.34, hr * 0.20, 0, Math.PI * 2);
      ctx.arc(hr * 0.34, hr * 0.34, hr * 0.20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 236, 148, ${(0.75 + lum * 0.25).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(hr * 0.40, -hr * 0.36, hr * 0.10, 0, Math.PI * 2);
      ctx.arc(hr * 0.40, hr * 0.32, hr * 0.10, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      ctx.restore();
    }

    _drawGopher(ctx, c, t, vx, vy, lum) {
      const s = c.scale;
      const faceDir = vx >= 0 ? 1 : -1;
      const hopPhase = t * 5.8 + c.phase;
      const hop = Math.abs(Math.sin(hopPhase));
      const hopY = -hop * s * 0.56;
      const slopeTilt = clamp((vy / (c.speed || 100)) * 0.32, -0.35, 0.35) * faceDir;

      ctx.save();
      ctx.translate(c.x, c.y + hopY);
      ctx.scale(faceDir, 1);
      ctx.rotate(slopeTilt + Math.cos(hopPhase) * 0.14);

      // Subtle cyan dust trail behind each hop
      ctx.fillStyle = `rgba(41, 211, 242, ${(0.16 + lum * 0.28 * hop).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(-s * 0.85, s * 0.42 - hopY * 0.3, s * 0.085, 0, Math.PI * 2);
      ctx.arc(-s * 1.25, s * 0.54 - hopY * 0.15, s * 0.055, 0, Math.PI * 2);
      ctx.fill();

      const topRgb = lerpRgb([24, 88, 120], [108, 234, 252], lum * 0.86);
      const botRgb = lerpRgb([12, 42, 64], [22, 138, 174], lum * 0.82);
      const topFill = `rgb(${Math.round(topRgb[0])},${Math.round(topRgb[1])},${Math.round(topRgb[2])})`;
      const botFill = `rgb(${Math.round(botRgb[0])},${Math.round(botRgb[1])},${Math.round(botRgb[2])})`;
      const rimAlpha = (0.42 + lum * 0.48).toFixed(2);

      ctx.shadowColor = `rgba(41, 211, 242, ${(0.28 + lum * 0.52).toFixed(2)})`;
      ctx.shadowBlur = 12 + lum * 8;

      // Ears
      ctx.fillStyle = topFill;
      ctx.strokeStyle = `rgba(175, 246, 255, ${rimAlpha})`;
      ctx.lineWidth = 0.95;
      [[-s * 0.36, -s * 0.62], [s * 0.32, -s * 0.62]].forEach(([ex, ey]) => {
        ctx.beginPath();
        ctx.arc(ex, ey, s * 0.20, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      // Body
      ctx.beginPath();
      ctx.moveTo(-s * 0.56, -s * 0.18);
      ctx.bezierCurveTo(-s * 0.58, -s * 0.84, s * 0.58, -s * 0.84, s * 0.56, -s * 0.18);
      ctx.lineTo(s * 0.58, s * 0.32);
      ctx.bezierCurveTo(s * 0.58, s * 0.72, -s * 0.58, s * 0.72, -s * 0.58, s * 0.32);
      ctx.closePath();

      const bodyGrad = ctx.createLinearGradient(-s * 0.4, -s * 0.7, s * 0.5, s * 0.6);
      bodyGrad.addColorStop(0, topFill);
      bodyGrad.addColorStop(1, botFill);
      ctx.fillStyle = bodyGrad;
      ctx.fill();
      ctx.strokeStyle = `rgba(180, 248, 255, ${rimAlpha})`;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Paws
      const kick = Math.sin(hopPhase * 2) * s * 0.11;
      ctx.fillStyle = `rgba(145, 226, 242, ${(0.40 + lum * 0.42).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(-s * 0.32, s * 0.64 + kick * 0.4, s * 0.15, s * 0.08, -0.2, 0, Math.PI * 2);
      ctx.ellipse(s * 0.34, s * 0.64 - kick * 0.4, s * 0.15, s * 0.08, 0.2, 0, Math.PI * 2);
      ctx.ellipse(s * 0.52, s * 0.12 - kick * 0.5, s * 0.12, s * 0.07, -0.35, 0, Math.PI * 2);
      ctx.fill();

      // Moonlit eyes
      const eyeY = -s * 0.25;
      [[-s * 0.14, eyeY, s * 0.21, 0.055], [s * 0.28, eyeY, s * 0.20, 0.065]].forEach(
        ([ex, ey, er, lookX]) => {
          ctx.fillStyle = `rgba(212, 248, 255, ${(0.62 + lum * 0.34).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(ex, ey, er, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#07111c';
          ctx.beginPath();
          ctx.arc(ex + s * lookX, ey - s * 0.01, er * 0.45, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(ex + s * (lookX + 0.03), ey - s * 0.05, er * 0.17, 0, Math.PI * 2);
          ctx.fill();
        }
      );

      // Buck teeth & snout
      ctx.fillStyle = `rgba(220, 250, 255, ${(0.55 + lum * 0.40).toFixed(2)})`;
      ctx.fillRect(s * 0.01, s * 0.11, s * 0.10, s * 0.16);
      ctx.fillRect(s * 0.14, s * 0.11, s * 0.10, s * 0.16);

      ctx.fillStyle = `rgba(115, 206, 224, ${(0.46 + lum * 0.42).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(s * 0.13, s * 0.06, s * 0.21, s * 0.10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#071019';
      ctx.beginPath();
      ctx.ellipse(s * 0.15, -s * 0.01, s * 0.10, s * 0.06, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    _drawCrab(ctx, c, t, vx, vy, lum) {
      const s = c.scale;
      const scuttle = t * 11.5 + c.phase;
      const bob = Math.abs(Math.sin(scuttle)) * s * 0.13;
      const pathAngle = Math.atan2(vy, vx);
      const slope =
        Math.cos(pathAngle) >= 0
          ? clamp(pathAngle * 0.55, -0.55, 0.55)
          : clamp((pathAngle > 0 ? pathAngle - Math.PI : pathAngle + Math.PI) * 0.55, -0.55, 0.55);
      const snap = 0.2 + 0.34 * (0.5 + 0.5 * Math.sin(t * 7.0 + c.phase));

      const topRgb = lerpRgb([96, 40, 30], [255, 146, 84], lum * 0.88);
      const botRgb = lerpRgb([46, 18, 18], [186, 58, 24], lum * 0.84);
      const topFill = `rgb(${Math.round(topRgb[0])},${Math.round(topRgb[1])},${Math.round(topRgb[2])})`;
      const botFill = `rgb(${Math.round(botRgb[0])},${Math.round(botRgb[1])},${Math.round(botRgb[2])})`;
      const rimAlpha = (0.42 + lum * 0.48).toFixed(2);

      ctx.save();
      ctx.translate(c.x, c.y - bob);
      ctx.rotate(slope + Math.sin(scuttle * 0.5) * 0.085);

      // Six scuttling legs
      ctx.strokeStyle = `rgba(${Math.round(lerp(158, 255, lum))},${Math.round(
        lerp(72, 148, lum)
      )},${Math.round(lerp(48, 92, lum))},${(0.62 + lum * 0.34).toFixed(2)})`;
      ctx.lineWidth = Math.max(1.4, s * 0.08);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let side = -1; side <= 1; side += 2) {
        for (let leg = 0; leg < 3; leg++) {
          const swing =
            Math.sin(scuttle + leg * 1.8 + (side > 0 ? Math.PI : 0)) * s * 0.15;
          const bx = side * s * (0.45 + leg * 0.14);
          const by = s * (0.14 + leg * 0.10);
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(side * s * (0.88 + leg * 0.12), by + s * 0.04 + swing * 0.45);
          ctx.lineTo(side * s * (1.02 + leg * 0.14) + swing * 0.55, by + s * 0.38 - Math.abs(swing) * 0.35);
          ctx.stroke();
        }
      }

      // Snapping pincers
      ctx.shadowColor = `rgba(255, 115, 56, ${(0.32 + lum * 0.52).toFixed(2)})`;
      ctx.shadowBlur = 12 + lum * 8;
      for (let side = -1; side <= 1; side += 2) {
        ctx.save();
        ctx.translate(side * s * 0.62, -s * 0.14);
        ctx.rotate(side * (-0.38 + Math.sin(t * 5.2 + c.phase) * 0.14));

        ctx.strokeStyle = topFill;
        ctx.lineWidth = Math.max(1.8, s * 0.11);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(side * s * 0.24, -s * 0.34);
        ctx.stroke();

        ctx.translate(side * s * 0.26, -s * 0.42);
        ctx.fillStyle = topFill;
        ctx.strokeStyle = `rgba(255, 214, 178, ${rimAlpha})`;
        ctx.lineWidth = 0.85;

        ctx.beginPath();
        ctx.arc(0, 0, s * 0.23, -Math.PI * 0.5 + snap, Math.PI * 0.55, false);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, s * 0.23, Math.PI * 0.55, Math.PI * 1.5 - snap, false);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.restore();
      }

      // Faceted spiky-crown carapace
      ctx.beginPath();
      const spikes = 7;
      for (let i = 0; i <= spikes * 2; i++) {
        const a = lerp(Math.PI * 1.06, -Math.PI * 0.06, i / (spikes * 2));
        const isTip = i % 2 === 1;
        const px = Math.cos(a) * s * (isTip ? 0.84 : 0.72);
        const py = Math.sin(a) * s * (isTip ? 0.62 : 0.49) - s * 0.04;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.bezierCurveTo(s * 0.72, s * 0.46, -s * 0.72, s * 0.46, -s * 0.72, s * 0.04);
      ctx.closePath();

      const shellGrad = ctx.createLinearGradient(0, -s * 0.62, 0, s * 0.48);
      shellGrad.addColorStop(0, topFill);
      shellGrad.addColorStop(1, botFill);
      ctx.fillStyle = shellGrad;
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 218, 182, ${rimAlpha})`;
      ctx.lineWidth = 0.95;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Eyes
      [[-s * 0.24, -s * 0.02], [s * 0.24, -s * 0.02]].forEach(([ex, ey]) => {
        ctx.fillStyle = '#08060a';
        ctx.beginPath();
        ctx.arc(ex, ey, s * 0.145, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255, 232, 200, ${(0.76 + lum * 0.24).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(ex + s * 0.035, ey - s * 0.04, s * 0.055, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.restore();
    }
  }

  window.PureScriptCritters = {
    create(reducedMotion) {
      return new CritterSystem(reducedMotion);
    },
  };
})();
