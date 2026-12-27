"use client";

import { useEffect } from "react";
import * as THREE from "three";

const PRISM_COLORS_DARK = [
  "#ff4d5a", // Red
  "#ff9440", // Orange
  "#ffe047", // Yellow
  "#38e29d", // Green
  "#38d6ff", // Cyan
  "#637dff", // Indigo
  "#b86bff", // Violet
] as const;

const PRISM_COLORS_LIGHT = [
  "#e11d48", // Ruby Red
  "#ea580c", // Amber Orange
  "#ca8a04", // Gold Yellow
  "#059669", // Emerald Green
  "#0284c7", // Sapphire Cyan
  "#4f46e5", // Cobalt Indigo
  "#7c3aed", // Amethyst Violet
] as const;

const SHATTER_SECTIONS =
  "section#about, section#experience, section#education, section#projects, section#skills, section#focus, section#awards, section#certifications, section#contact";

const DRAG_THRESHOLD_PX = 6;
const MAX_CRACKS = 5;

const RIPPLE_DURATION_MS = 680;
const CRACK_PROPAGATE_MS = 260;
const CRYSTALLIZE_DURATION_MS = 380;
const REDUCED_CRYSTALLIZE_MS = 320;
const SPIN_DURATION_MS = 1550;
const REDUCED_SPIN_DURATION_MS = 780;
const HEAL_DURATION_MS = 520;
const REDUCED_HEAL_DURATION_MS = 460;

type ShatterPhase = "cracked" | "crystallizing" | "spinning" | "healing";

interface Point {
  x: number;
  y: number;
}

interface RippleWave {
  x: number;
  y: number;
  startMs: number;
  maxRadius: number;
}

interface FracturePolyline {
  points: Point[];
  segLengths: number[];
  totalLen: number;
  colorIdx: number;
  baseWidth: number;
  tipWidth: number;
  startMs: number;
  durationMs: number;
  isPrimary: boolean;
}

interface HertzianArc {
  cx: number;
  cy: number;
  radius: number;
  startAngle: number;
  endAngle: number;
  startMs: number;
}

interface ShardFacet {
  points: Point[];
  colorIdx: number;
  specularAngle: number;
  phase: number;
  startMs: number;
}

interface GlintKnot {
  x: number;
  y: number;
  colorIdx: number;
  angle: number;
  size: number;
  phase: number;
  startMs: number;
}

interface ActiveBoxState {
  box: HTMLElement;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  dpr: number;
  borderRadius: number;
  phase: ShatterPhase;
  phaseStartMs: number;
  cracks: Point[];
  ripples: RippleWave[];
  polylines: FracturePolyline[];
  hertzianArcs: HertzianArc[];
  shards: ShardFacet[];
  glints: GlintKnot[];
  autoHealTimer: number | null;
  timers: Set<number>;
}

interface DiamondInstance {
  state: ActiveBoxState;
  phase: "crystallizing" | "spinning" | "healing";
  phaseStartMs: number;
  spinAngleStart: number;
  currentRotY: number;
  reducedMotion: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function easeOutCubic(t: number): number {
  const inv = 1 - clamp(t, 0, 1);
  return 1 - inv * inv * inv;
}

function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function hexToRgba(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1).toFixed(3)})`;
}

function findShatterBox(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  const candidate = target.closest<HTMLElement>(
    '[data-glass="true"], [data-shatter-box="true"]'
  );
  if (!candidate) return null;
  if (!candidate.closest(SHATTER_SECTIONS)) return null;
  if (
    candidate.matches("button, summary, [role='tab'], [data-shatter-ignore]") ||
    candidate.classList.contains("rounded-full")
  ) {
    return null;
  }
  return candidate;
}

function getIntensityForLevel(level: number): number {
  switch (clamp(level, 1, MAX_CRACKS)) {
    case 1:
      return 0.28;
    case 2:
      return 0.48;
    case 3:
      return 0.70;
    case 4:
      return 0.88;
    default:
      return 1.0;
  }
}

function getAutoHealDelayMs(level: number): number {
  if (level <= 2) return 3100;
  if (level === 3) return 1850;
  if (level === 4) return 1050;
  return 680;
}

function rayDistanceToBounds(
  ox: number,
  oy: number,
  cos: number,
  sin: number,
  width: number,
  height: number
): number {
  let maxDist = Infinity;
  if (cos > 1e-4) {
    maxDist = Math.min(maxDist, (width - ox) / cos);
  } else if (cos < -1e-4) {
    maxDist = Math.min(maxDist, -ox / cos);
  }
  if (sin > 1e-4) {
    maxDist = Math.min(maxDist, (height - oy) / sin);
  } else if (sin < -1e-4) {
    maxDist = Math.min(maxDist, -oy / sin);
  }
  return Number.isFinite(maxDist)
    ? Math.max(20, maxDist)
    : Math.hypot(width, height) * 0.5;
}

function buildPolyline(
  points: Point[],
  colorIdx: number,
  baseWidth: number,
  tipWidth: number,
  startMs: number,
  durationMs: number,
  isPrimary: boolean
): FracturePolyline {
  const segLengths: number[] = [];
  let totalLen = 0;
  for (let i = 1; i < points.length; i += 1) {
    const len = Math.hypot(
      points[i].x - points[i - 1].x,
      points[i].y - points[i - 1].y
    );
    segLengths.push(len);
    totalLen += len;
  }
  return {
    points,
    segLengths,
    totalLen: Math.max(1, totalLen),
    colorIdx,
    baseWidth,
    tipWidth,
    startMs,
    durationMs,
    isPrimary,
  };
}

function generateFractureAtPoint(
  state: ActiveBoxState,
  x: number,
  y: number,
  crackIndex: number,
  nowMs: number,
  reducedMotion: boolean
): void {
  const { width, height, cracks } = state;

  // 1. Expanding refractive shockwave ripple
  const maxCornerDist = Math.max(
    Math.hypot(x, y),
    Math.hypot(width - x, y),
    Math.hypot(x, height - y),
    Math.hypot(width - x, height - y)
  );
  state.ripples.push({
    x,
    y,
    startMs: nowMs,
    maxRadius: Math.max(72, maxCornerDist * 1.08),
  });

  // 2. Delicate Hertzian micro-stress arcs (r = 6px and r = 13px)
  const hertzBase = Math.random() * Math.PI * 2;
  const radii = [6, 13];
  for (let rIdx = 0; rIdx < radii.length; rIdx += 1) {
    const arcCount = rIdx === 0 ? 3 : 4;
    for (let a = 0; a < arcCount; a += 1) {
      const startA =
        hertzBase +
        rIdx * 0.65 +
        (a / arcCount) * Math.PI * 2 +
        (Math.random() - 0.5) * 0.35;
      const span = 0.55 + Math.random() * 0.65;
      state.hertzianArcs.push({
        cx: x,
        cy: y,
        radius: radii[rIdx] + (Math.random() - 0.5) * 1.2,
        startAngle: startA,
        endAngle: startA + span,
        startMs: nowMs + rIdx * 24,
      });
    }
  }

  // 3. 7-10 organic radial cleavage fractures with crystalline kinks
  const rayCount = 7 + ((crackIndex + Math.floor(Math.random() * 4)) % 4);
  const baseAngleOffset = Math.random() * Math.PI * 2;
  const colorStartOffset = (crackIndex * 2) % PRISM_COLORS_DARK.length;
  const reachScale = clamp(0.56 + crackIndex * 0.11, 0.56, 0.98);
  const propBaseDur = reducedMotion ? 1 : CRACK_PROPAGATE_MS;

  const rayAnchors: Point[][] = [];
  const rayAngles: number[] = [];

  for (let i = 0; i < rayCount; i += 1) {
    const sector = (Math.PI * 2) / rayCount;
    const jitter = (Math.random() - 0.5) * sector * 0.36;
    let angle = baseAngleOffset + i * sector + jitter;
    rayAngles.push(angle);

    const maxReach = rayDistanceToBounds(
      x,
      y,
      Math.cos(angle),
      Math.sin(angle),
      width,
      height
    );
    const totalLen = maxReach * (reachScale * (0.74 + Math.random() * 0.26));
    const segments = 5 + Math.floor(Math.random() * 3);
    const pts: Point[] = [{ x, y }];

    let curX = x;
    let curY = y;
    const stepLen = totalLen / segments;

    for (let s = 1; s <= segments; s += 1) {
      // Crisp crystalline cleavage kink (subtle angular deflection, never wiggly)
      const kink = (Math.random() - 0.5) * (s === 1 ? 0.16 : 0.28);
      angle += kink;
      const segDist = stepLen * (0.82 + Math.random() * 0.36);
      curX = clamp(curX + Math.cos(angle) * segDist, 1, width - 1);
      curY = clamp(curY + Math.sin(angle) * segDist, 1, height - 1);
      pts.push({ x: curX, y: curY });
    }

    rayAnchors.push(pts);
    const colorIdx = (colorStartOffset + i) % PRISM_COLORS_DARK.length;
    const delay = reducedMotion ? 0 : Math.floor(Math.random() * 34);
    const dur = reducedMotion ? 1 : propBaseDur * (0.84 + Math.random() * 0.32);

    state.polylines.push(
      buildPolyline(
        pts,
        colorIdx,
        0.95 + Math.random() * 0.2,
        0.34,
        nowMs + delay,
        dur,
        true
      )
    );

    // Kink spectral glints at select cleavage vertices
    if (pts.length > 2 && Math.random() > 0.38) {
      const knotIdx = 1 + Math.floor(Math.random() * Math.min(2, pts.length - 2));
      const knot = pts[knotIdx];
      state.glints.push({
        x: knot.x,
        y: knot.y,
        colorIdx,
        angle,
        size: 3.4 + Math.random() * 2.6,
        phase: Math.random() * Math.PI * 2,
        startMs: nowMs + delay + Math.round(dur * 0.55),
      });
    }

    // Secondary razor-thin hairline branches (1-2 per primary ray)
    const branchCount = Math.random() > 0.42 ? 2 : 1;
    for (let b = 0; b < branchCount; b += 1) {
      const originIdx = clamp(
        1 + b + Math.floor(Math.random() * 2),
        1,
        pts.length - 2
      );
      const origin = pts[originIdx];
      if (!origin) continue;

      const branchSign = Math.random() > 0.5 ? 1 : -1;
      let bAngle = angle + branchSign * (0.46 + Math.random() * 0.48);
      const bLen = totalLen * (0.18 + Math.random() * 0.22);
      const bSegs = 2 + Math.floor(Math.random() * 2);
      const bPts: Point[] = [origin];
      let bx = origin.x;
      let by = origin.y;

      for (let bs = 0; bs < bSegs; bs += 1) {
        bAngle += (Math.random() - 0.5) * 0.22;
        bx = clamp(bx + Math.cos(bAngle) * (bLen / bSegs), 1, width - 1);
        by = clamp(by + Math.sin(bAngle) * (bLen / bSegs), 1, height - 1);
        bPts.push({ x: bx, y: by });
      }

      const branchColor =
        (colorStartOffset + i + 1 + b) % PRISM_COLORS_DARK.length;
      state.polylines.push(
        buildPolyline(
          bPts,
          branchColor,
          0.56,
          0.28,
          nowMs + (reducedMotion ? 0 : 70 + b * 36),
          reducedMotion ? 1 : 175 + Math.random() * 45,
          false
        )
      );
    }
  }

  // 4. Delicate tangential arc-cracks bridging between adjacent primary rays
  const ringIndices = [1, 2];
  for (let r = 0; r < ringIndices.length; r += 1) {
    const ptIdx = ringIndices[r];
    for (let i = 0; i < rayAnchors.length; i += 1) {
      if (r === 0 && Math.random() > 0.62) continue;
      if (r === 1 && Math.random() > 0.46) continue;

      const a = rayAnchors[i][ptIdx];
      const b = rayAnchors[(i + 1) % rayAnchors.length][ptIdx];
      if (!a || !b) continue;

      // Slight outward bow like real tempered glass stress arc
      const midX = (a.x + b.x) * 0.5;
      const midY = (a.y + b.y) * 0.5;
      const dirX = midX - x;
      const dirY = midY - y;
      const dirLen = Math.max(1, Math.hypot(dirX, dirY));
      const bow = 2.5 + Math.random() * 4.2;

      const bridgePts: Point[] = [
        a,
        {
          x: clamp(midX + (dirX / dirLen) * bow, 1, width - 1),
          y: clamp(midY + (dirY / dirLen) * bow, 1, height - 1),
        },
        b,
      ];

      state.polylines.push(
        buildPolyline(
          bridgePts,
          (colorStartOffset + i + r + 2) % PRISM_COLORS_DARK.length,
          0.52,
          0.32,
          nowMs + (reducedMotion ? 0 : 62 + r * 44),
          reducedMotion ? 1 : 150 + r * 30,
          false
        )
      );

      // Form translucent polygonal glass shard facet bounded by rays + tangential bridge
      if (state.shards.length < 22 && Math.random() > 0.42) {
        const innerA = rayAnchors[i][Math.max(0, ptIdx - 1)];
        const innerB =
          rayAnchors[(i + 1) % rayAnchors.length][Math.max(0, ptIdx - 1)];
        if (innerA && innerB) {
          state.shards.push({
            points: [innerA, a, b, innerB],
            colorIdx: (colorStartOffset + i + r) % PRISM_COLORS_DARK.length,
            specularAngle: rayAngles[i] + 0.4,
            phase: Math.random() * Math.PI * 2,
            startMs: nowMs + (reducedMotion ? 0 : 85 + r * 40),
          });
        }
      }
    }
  }

  // 5. Cross-fractures physically cleaving into neighboring crack hubs on clicks 2..5
  if (cracks.length > 0) {
    const sortedPrev = [...cracks].sort(
      (pA, pB) =>
        Math.hypot(pA.x - x, pA.y - y) - Math.hypot(pB.x - x, pB.y - y)
    );
    const targets = sortedPrev.slice(0, 2);

    targets.forEach((hub, hIdx) => {
      const dx = hub.x - x;
      const dy = hub.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist < 18) return;

      const steps = clamp(Math.round(dist / 34), 3, 6);
      const perpX = -dy / dist;
      const perpY = dx / dist;
      const pts: Point[] = [{ x, y }];

      for (let st = 1; st < steps; st += 1) {
        const t = st / steps;
        const offset = (Math.random() - 0.5) * Math.min(18, dist * 0.12);
        pts.push({
          x: clamp(x + dx * t + perpX * offset, 1, width - 1),
          y: clamp(y + dy * t + perpY * offset, 1, height - 1),
        });
      }
      pts.push({ x: hub.x, y: hub.y });

      const crossColor =
        (colorStartOffset + hIdx * 3 + 4) % PRISM_COLORS_DARK.length;
      state.polylines.push(
        buildPolyline(
          pts,
          crossColor,
          0.95,
          0.55,
          nowMs + (reducedMotion ? 0 : 38 + hIdx * 36),
          reducedMotion ? 1 : 210,
          true
        )
      );

      const midPt = pts[Math.floor(pts.length / 2)];
      if (midPt) {
        state.glints.push({
          x: midPt.x,
          y: midPt.y,
          colorIdx: crossColor,
          angle: Math.atan2(dy, dx),
          size: 4.5 + crackIndex * 0.6,
          phase: Math.random() * Math.PI * 2,
          startMs: nowMs + (reducedMotion ? 0 : 120),
        });
      }
    });
  }

  // Focal impact micro-glint
  state.glints.push({
    x,
    y,
    colorIdx: colorStartOffset,
    angle: baseAngleOffset,
    size: 4.8 + crackIndex * 0.5,
    phase: Math.random() * Math.PI * 2,
    startMs: nowMs + (reducedMotion ? 0 : 30),
  });
}

function getPartialPolyline(
  poly: FracturePolyline,
  progress: number
): Point[] {
  if (progress >= 0.999) return poly.points;
  const targetDist = poly.totalLen * clamp(progress, 0, 1);
  const out: Point[] = [poly.points[0]];
  let acc = 0;

  for (let i = 0; i < poly.segLengths.length; i += 1) {
    const segLen = poly.segLengths[i];
    if (acc + segLen >= targetDist) {
      const rem = targetDist - acc;
      const frac = segLen > 1e-4 ? rem / segLen : 0;
      const a = poly.points[i];
      const b = poly.points[i + 1];
      out.push({
        x: a.x + (b.x - a.x) * frac,
        y: a.y + (b.y - a.y) * frac,
      });
      return out;
    }
    acc += segLen;
    out.push(poly.points[i + 1]);
  }
  return out;
}

function tracePoints(
  ctx: CanvasRenderingContext2D,
  pts: Point[],
  offsetX = 0,
  offsetY = 0
): void {
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x + offsetX, pts[0].y + offsetY);
  for (let i = 1; i < pts.length; i += 1) {
    ctx.lineTo(pts[i].x + offsetX, pts[i].y + offsetY);
  }
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = clamp(r, 0, Math.min(w, h) * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function renderCardCanvas(
  state: ActiveBoxState,
  nowMs: number,
  isDark: boolean,
  reducedMotion: boolean
): void {
  const { ctx, width, height, dpr, phase } = state;
  const palette = isDark ? PRISM_COLORS_DARK : PRISM_COLORS_LIGHT;
  const level = Math.max(1, state.cracks.length);
  const intensity = getIntensityForLevel(level);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  // During spinning phase the card itself is veiled while the 3D diamond owns the stage
  if (phase === "spinning") {
    return;
  }

  // Healing phase: refined horizontal crystalline optical self-heal sweep (all cracks vanished)
  if (phase === "healing") {
    const dur = reducedMotion ? REDUCED_HEAL_DURATION_MS : HEAL_DURATION_MS;
    const t = clamp((nowMs - state.phaseStartMs) / dur, 0, 1);

    if (reducedMotion) {
      const pulse = Math.sin(t * Math.PI);
      const grad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        0,
        width * 0.5,
        height * 0.5,
        Math.hypot(width, height) * 0.55
      );
      grad.addColorStop(
        0,
        isDark
          ? `rgba(220, 240, 255, ${(0.22 * pulse).toFixed(3)})`
          : `rgba(79, 70, 229, ${(0.14 * pulse).toFixed(3)})`
      );
      grad.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
      return;
    }

    const sweepEase = easeOutCubic(t);
    const bandW = Math.max(76, width * 0.34);
    const sweepX = -bandW * 0.6 + (width + bandW * 1.4) * sweepEase;
    const fade = Math.sin(t * Math.PI);

    ctx.save();
    ctx.globalCompositeOperation = isDark ? "screen" : "source-over";
    const grad = ctx.createLinearGradient(
      sweepX - bandW * 0.5,
      0,
      sweepX + bandW * 0.5,
      height * 0.18
    );
    const peak = isDark ? 0.34 * fade : 0.24 * fade;
    grad.addColorStop(0, "rgba(255,255,255,0)");
    grad.addColorStop(0.22, hexToRgba(palette[0], peak * 0.45));
    grad.addColorStop(0.36, hexToRgba(palette[2], peak * 0.5));
    grad.addColorStop(
      0.5,
      isDark
        ? `rgba(248, 252, 255, ${(peak * 1.35).toFixed(3)})`
        : `rgba(255, 255, 255, ${(peak * 1.65).toFixed(3)})`
    );
    grad.addColorStop(0.64, hexToRgba(palette[4], peak * 0.55));
    grad.addColorStop(0.78, hexToRgba(palette[6], peak * 0.45));
    grad.addColorStop(1, "rgba(255,255,255,0)");

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Crisp hairline crystalline scan edge
    ctx.strokeStyle = isDark
      ? `rgba(255, 255, 255, ${(0.55 * fade).toFixed(3)})`
      : `rgba(99, 125, 255, ${(0.38 * fade).toFixed(3)})`;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(sweepX + height * 0.08, 0);
    ctx.lineTo(sweepX - height * 0.08, height);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Compute crystallize factor (0 while cracked, 0 -> 1 during crystallizing implosion)
  let crystT = 0;
  if (phase === "crystallizing") {
    const dur = reducedMotion ? REDUCED_CRYSTALLIZE_MS : CRYSTALLIZE_DURATION_MS;
    crystT = clamp((nowMs - state.phaseStartMs) / dur, 0, 1);
  }
  const crackGlobalAlpha = phase === "crystallizing" ? 1 - crystT * 0.65 : 1;

  // ------------------------------------------------------------------------
  // Layer A: Subtle Internal Prismatic Glass Caustics & Shard Facet Planes
  // Intensifies naturally across clicks 1 -> 5 without ever turning muddy.
  // ------------------------------------------------------------------------
  const timeSec = nowMs * 0.001;

  // 1. Subtle refracted internal light sheen confined around fracture hubs
  if (intensity > 0.25) {
    ctx.save();
    ctx.globalCompositeOperation = isDark ? "screen" : "source-over";
    const lastHub = state.cracks[state.cracks.length - 1] ?? {
      x: width * 0.5,
      y: height * 0.5,
    };

    const auraR = Math.hypot(width, height) * (isDark ? 0.38 + intensity * 0.30 : 0.24 + intensity * 0.16);
    const aura = ctx.createRadialGradient(
      lastHub.x,
      lastHub.y,
      2,
      lastHub.x,
      lastHub.y,
      auraR
    );
    const auraStrength = (intensity - 0.14) * (isDark ? 0.20 : 0.08) * crackGlobalAlpha;
    aura.addColorStop(0, `rgba(255, 255, 255, ${(auraStrength * 0.78).toFixed(3)})`);
    aura.addColorStop(0.28, hexToRgba(palette[4], auraStrength * (isDark ? 0.58 : 0.36)));
    aura.addColorStop(0.58, hexToRgba(palette[6], auraStrength * (isDark ? 0.36 : 0.20)));
    aura.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, width, height);

    // Narrow diagonal refracted spectral caustic sheen (Dark Mode only, crisp & subtle)
    if (isDark && level >= 2) {
      const beamStrength = ((level - 1) / 4) * 0.11 * crackGlobalAlpha;
      const diagGrad = ctx.createLinearGradient(0, 0, width, height);
      for (let c = 0; c < palette.length; c += 1) {
        diagGrad.addColorStop(
          c / (palette.length - 1),
          hexToRgba(palette[c], beamStrength)
        );
      }
      ctx.fillStyle = diagGrad;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.restore();
  }

  // 2. Translucent angular glass shard facet planes catching diagonal studio specular
  if (state.shards.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = isDark ? "screen" : "source-over";
    for (let i = 0; i < state.shards.length; i += 1) {
      const shard = state.shards[i];
      const age = nowMs - shard.startMs;
      if (age <= 0) continue;
      const reveal = reducedMotion ? 1 : easeOutCubic(age / 220);
      const shimmer = reducedMotion
        ? 0.8
        : 0.65 + 0.35 * Math.sin(timeSec * 2.1 + shard.phase);

      const pts = shard.points;
      if (pts.length < 3) continue;

      let minX = pts[0].x;
      let maxX = pts[0].x;
      let minY = pts[0].y;
      let maxY = pts[0].y;
      for (let p = 1; p < pts.length; p += 1) {
        if (pts[p].x < minX) minX = pts[p].x;
        if (pts[p].x > maxX) maxX = pts[p].x;
        if (pts[p].y < minY) minY = pts[p].y;
        if (pts[p].y > maxY) maxY = pts[p].y;
      }

      const specGrad = ctx.createLinearGradient(minX, minY, maxX, maxY);
      const facetAlpha =
        (0.03 + intensity * 0.064) * reveal * shimmer * crackGlobalAlpha;
      const col = palette[shard.colorIdx];

      if (isDark) {
        specGrad.addColorStop(
          0,
          `rgba(255, 255, 255, ${(facetAlpha * 1.45).toFixed(3)})`
        );
        specGrad.addColorStop(0.55, hexToRgba(col, facetAlpha * 0.85));
        specGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
      } else {
        // Light mode: crisp clear-glass specular tilt (silver-slate shadow + bright white reflection)
        specGrad.addColorStop(
          0,
          `rgba(255, 255, 255, ${(facetAlpha * 2.6).toFixed(3)})`
        );
        specGrad.addColorStop(0.45, hexToRgba(col, facetAlpha * 0.36));
        specGrad.addColorStop(
          1,
          `rgba(15, 23, 42, ${(facetAlpha * 0.42).toFixed(3)})`
        );
      }

      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let p = 1; p < pts.length; p += 1) {
        ctx.lineTo(pts[p].x, pts[p].y);
      }
      ctx.closePath();
      ctx.fillStyle = specGrad;
      ctx.fill();
    }
    ctx.restore();
  }

  // ------------------------------------------------------------------------
  // Layer B: Seamless Refractive Shockwave Ripples (680ms cubic decel)
  // Crisp glass-compression crest + dark inner refraction trough +
  // +/-1.35px R/C/V chromatic fringe + subtle harmonic echo wave.
  // ------------------------------------------------------------------------
  if (state.ripples.length > 0) {
    ctx.save();
    for (let i = state.ripples.length - 1; i >= 0; i -= 1) {
      const rip = state.ripples[i];
      const elapsed = nowMs - rip.startMs;
      if (elapsed >= RIPPLE_DURATION_MS) {
        state.ripples.splice(i, 1);
        continue;
      }

      const t = clamp(elapsed / RIPPLE_DURATION_MS, 0, 1);
      const ease = easeOutCubic(t);
      const radius = 3 + (rip.maxRadius - 3) * ease;

      // Physical 1/r attenuation tuned so the first ~320ms reads unmistakably crisp
      const radialFalloff = 1 / (1 + radius * 0.0026);
      const timeFade = Math.pow(1 - t, 1.32);
      const fade = radialFalloff * timeFade * (reducedMotion ? 0.45 : 1);

      // 1. Radial glass refraction compression band sweeping across surface
      const innerR = Math.max(0.5, radius - 26);
      const outerR = radius + 14;
      const shimmerGrad = ctx.createRadialGradient(
        rip.x,
        rip.y,
        innerR,
        rip.x,
        rip.y,
        outerR
      );
      shimmerGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
      shimmerGrad.addColorStop(
        0.52,
        isDark
          ? `rgba(6, 10, 22, ${(0.22 * fade).toFixed(3)})`
          : `rgba(15, 23, 42, ${(0.08 * fade).toFixed(3)})`
      );
      shimmerGrad.addColorStop(
        0.74,
        isDark
          ? `rgba(232, 246, 255, ${(0.26 * fade).toFixed(3)})`
          : `rgba(255, 255, 255, ${(0.48 * fade).toFixed(3)})`
      );
      shimmerGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = shimmerGrad;
      ctx.beginPath();
      ctx.arc(rip.x, rip.y, outerR, 0, Math.PI * 2);
      ctx.fill();

      // 2. Subtle dark inner refraction trough right behind the crest (creates flexing-glass depth)
      ctx.globalCompositeOperation = "source-over";
      if (radius > 4) {
        ctx.lineWidth = 2.1 - 0.7 * t;
        ctx.strokeStyle = isDark
          ? `rgba(2, 5, 14, ${(0.46 * fade).toFixed(3)})`
          : `rgba(15, 23, 42, ${(0.22 * fade).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(rip.x, rip.y, Math.max(1, radius - 2.0), 0, Math.PI * 2);
        ctx.stroke();
      }

      // 3. Precision micro-chromatic aberration rim (+/- 1.35px R / C / V fringe)
      ctx.globalCompositeOperation = isDark ? "lighter" : "source-over";
      const fringeAlpha = (isDark ? 0.48 : 0.30) * fade;

      ctx.lineWidth = 1.25 - 0.3 * t;
      ctx.strokeStyle = hexToRgba(palette[0], fringeAlpha * 0.92);
      ctx.beginPath();
      ctx.arc(rip.x, rip.y, radius + 1.35, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = hexToRgba(palette[4], fringeAlpha);
      ctx.beginPath();
      ctx.arc(rip.x, rip.y, Math.max(1, radius - 1.3), 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = hexToRgba(palette[6], fringeAlpha * 0.72);
      ctx.beginPath();
      ctx.arc(rip.x, rip.y, radius + 0.55, 0, Math.PI * 2);
      ctx.stroke();

      // 4. Luminous glass-compression specular crest (2.0px -> 1.1px)
      ctx.globalCompositeOperation = "source-over";
      if (!isDark) {
        ctx.lineWidth = 1.05;
        ctx.strokeStyle = `rgba(15, 23, 42, ${(0.20 * fade).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(rip.x, rip.y, radius + 0.95, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.lineWidth = 2.05 - 0.85 * t;
      ctx.strokeStyle = isDark
        ? `rgba(250, 253, 255, ${(0.76 * fade).toFixed(3)})`
        : `rgba(255, 255, 255, ${(0.90 * fade).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(rip.x, rip.y, radius, 0, Math.PI * 2);
      ctx.stroke();

      // 5. Subtle trailing harmonic acoustic echo ring
      if (radius > 20) {
        const echoR = radius - 16;
        const echoFade = fade * 0.38;
        ctx.lineWidth = 0.9;
        ctx.strokeStyle = isDark
          ? `rgba(220, 240, 255, ${echoFade.toFixed(3)})`
          : `rgba(15, 23, 42, ${(echoFade * 0.35).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(rip.x, rip.y, echoR, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Brief delicate focal impact flash (first 210ms)
      if (elapsed < 210) {
        const ft = 1 - elapsed / 210;
        const pinR = 3.0 + (1 - ft) * 11;
        const pinGrad = ctx.createRadialGradient(
          rip.x,
          rip.y,
          0,
          rip.x,
          rip.y,
          pinR
        );
        pinGrad.addColorStop(
          0,
          `rgba(255, 255, 255, ${(0.92 * ft).toFixed(3)})`
        );
        pinGrad.addColorStop(0.45, hexToRgba(palette[4], 0.40 * ft));
        pinGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = pinGrad;
        ctx.beginPath();
        ctx.arc(rip.x, rip.y, pinR, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // ------------------------------------------------------------------------
  // Layer C: Realistic Tempered/Sapphire Razor-Thin Optical Cracks
  // Dark Mode: bevel shadow -> thin-film 7-color dispersion -> platinum edge.
  // Light Mode: crisp etched clear-glass dual bevel (obsidian-slate shadow +
  // pure-white specular offset) + tight epicenter-focused jewel dispersion.
  // ------------------------------------------------------------------------
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (let i = 0; i < state.polylines.length; i += 1) {
    const poly = state.polylines[i];
    const age = nowMs - poly.startMs;
    if (age <= 0) continue;

    const rawProg = clamp(age / poly.durationMs, 0, 1);
    const prog = reducedMotion ? 1 : easeOutCubic(rawProg);
    const pts = getPartialPolyline(poly, prog);
    if (pts.length < 2) continue;

    const first = pts[0];
    const last = pts[pts.length - 1];
    const colA = palette[poly.colorIdx];
    const colB = palette[(poly.colorIdx + 1) % palette.length];
    const colC = palette[(poly.colorIdx + 2) % palette.length];
    const segCount = pts.length - 1;

    if (isDark) {
      // 1. Fine refractive bevel shadow
      ctx.globalCompositeOperation = "source-over";
      ctx.lineWidth = poly.isPrimary ? 0.9 : 0.6;
      ctx.strokeStyle = `rgba(2, 5, 14, ${(0.54 * crackGlobalAlpha).toFixed(3)})`;
      tracePoints(ctx, pts, 0.55, 0.65);
      ctx.stroke();

      // 2. Refined 7-color thin-film dispersion aura hugging the fracture bevel
      const dispGrad = ctx.createLinearGradient(first.x, first.y, last.x, last.y);
      const dispAlpha =
        (poly.isPrimary ? 0.24 + intensity * 0.22 : 0.18 + intensity * 0.16) *
        crackGlobalAlpha;
      dispGrad.addColorStop(0, hexToRgba(colA, dispAlpha * 1.1));
      dispGrad.addColorStop(0.52, hexToRgba(colB, dispAlpha * 0.95));
      dispGrad.addColorStop(1, hexToRgba(colC, dispAlpha * 0.45));

      ctx.globalCompositeOperation = "lighter";
      ctx.lineWidth = poly.isPrimary
        ? 1.7 + intensity * 0.7
        : 1.1 + intensity * 0.35;
      ctx.strokeStyle = dispGrad;
      tracePoints(ctx, pts, 0, 0);
      ctx.stroke();

      // 3. Razor-sharp platinum/white crystalline cleavage edge (tapers toward tip)
      ctx.globalCompositeOperation = "source-over";
      for (let s = 0; s < segCount; s += 1) {
        const frac = s / Math.max(1, segCount);
        const w = poly.baseWidth + (poly.tipWidth - poly.baseWidth) * frac;
        const edgeAlpha =
          (1 - frac * 0.36) * (poly.isPrimary ? 0.88 : 0.68) * crackGlobalAlpha;

        ctx.lineWidth = w;
        ctx.strokeStyle = `rgba(246, 250, 255, ${edgeAlpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(pts[s].x - 0.25, pts[s].y - 0.25);
        ctx.lineTo(pts[s + 1].x - 0.25, pts[s + 1].y - 0.25);
        ctx.stroke();
      }
    } else {
      // LIGHT MODE: Physically etched clear sapphire glass (no colored-pencil look!)
      // 1. Tight thin-film jewel dispersion concentrated near epicenter & inner bevel
      const dispGrad = ctx.createLinearGradient(first.x, first.y, last.x, last.y);
      const dispAlpha =
        (poly.isPrimary ? 0.22 + intensity * 0.14 : 0.14 + intensity * 0.10) *
        crackGlobalAlpha;
      dispGrad.addColorStop(0, hexToRgba(colA, dispAlpha));
      dispGrad.addColorStop(0.32, hexToRgba(colB, dispAlpha * 0.72));
      dispGrad.addColorStop(0.68, hexToRgba(colC, dispAlpha * 0.22));
      dispGrad.addColorStop(1, "rgba(255, 255, 255, 0)");

      ctx.globalCompositeOperation = "source-over";
      ctx.lineWidth = poly.isPrimary ? 1.25 : 0.85;
      ctx.strokeStyle = dispGrad;
      tracePoints(ctx, pts, 0.75, 0.35);
      ctx.stroke();

      // 2. Crisp etched obsidian-slate refractive cleavage shadow (tapers 0.9px -> 0.35px)
      for (let s = 0; s < segCount; s += 1) {
        const frac = s / Math.max(1, segCount);
        const w =
          (poly.isPrimary ? 0.92 : 0.56) * (1 - frac * 0.52);
        const shadowAlpha =
          (1 - frac * 0.44) * (poly.isPrimary ? 0.52 : 0.34) * crackGlobalAlpha;

        ctx.lineWidth = w;
        ctx.strokeStyle = `rgba(15, 23, 42, ${shadowAlpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(pts[s].x + 0.3, pts[s].y + 0.45);
        ctx.lineTo(pts[s + 1].x + 0.3, pts[s + 1].y + 0.45);
        ctx.stroke();

        // 3. Offset pure-white specular glass bevel highlight (etched crystal glint)
        ctx.lineWidth = Math.max(0.4, w * 0.88);
        ctx.strokeStyle = `rgba(255, 255, 255, ${(0.95 * (1 - frac * 0.3) * crackGlobalAlpha).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(pts[s].x - 0.55, pts[s].y - 0.55);
        ctx.lineTo(pts[s + 1].x - 0.55, pts[s + 1].y - 0.55);
        ctx.stroke();
      }
    }
  }

  // Delicate Hertzian concentric micro-stress arcs & crushed-glass focal pinpoints
  for (let i = 0; i < state.hertzianArcs.length; i += 1) {
    const arc = state.hertzianArcs[i];
    const age = nowMs - arc.startMs;
    if (age <= 0) continue;
    const rev = reducedMotion ? 1 : easeOutCubic(age / 140);

    ctx.globalCompositeOperation = "source-over";
    ctx.lineWidth = 0.55;
    ctx.strokeStyle = isDark
      ? `rgba(235, 246, 255, ${(0.44 * rev * crackGlobalAlpha).toFixed(3)})`
      : `rgba(15, 23, 42, ${(0.28 * rev * crackGlobalAlpha).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(arc.cx, arc.cy, arc.radius, arc.startAngle, arc.endAngle);
    ctx.stroke();
  }

  // Crushed-glass focal pinpoints (2.4px realistic pinpoint per epicenter)
  for (let i = 0; i < state.cracks.length; i += 1) {
    const hub = state.cracks[i];
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = isDark
      ? `rgba(10, 14, 26, ${(0.55 * crackGlobalAlpha).toFixed(3)})`
      : `rgba(15, 23, 42, ${(0.28 * crackGlobalAlpha).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(hub.x + 0.4, hub.y + 0.4, 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `rgba(255, 255, 255, ${(0.92 * crackGlobalAlpha).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(hub.x, hub.y, 1.55, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sharp glinting spectral micro-segments at fracture kinks/intersections
  ctx.globalCompositeOperation = isDark ? "lighter" : "source-over";
  for (let i = 0; i < state.glints.length; i += 1) {
    const g = state.glints[i];
    const age = nowMs - g.startMs;
    if (age <= 0) continue;
    const pop = reducedMotion ? 1 : easeOutCubic(age / 180);
    const pulse = reducedMotion
      ? 0.78
      : 0.55 + 0.45 * Math.sin(timeSec * 3.1 + g.phase);
    const a = pop * pulse * (0.48 + intensity * 0.34) * crackGlobalAlpha;

    const dx = Math.cos(g.angle) * g.size;
    const dy = Math.sin(g.angle) * g.size;
    const col = palette[g.colorIdx];

    ctx.lineWidth = 1.1;
    ctx.strokeStyle = hexToRgba(col, a * 0.85);
    ctx.beginPath();
    ctx.moveTo(g.x - dx, g.y - dy);
    ctx.lineTo(g.x + dx, g.y + dy);
    ctx.stroke();

    ctx.lineWidth = 0.65;
    ctx.strokeStyle = `rgba(255, 255, 255, ${(a * 0.92).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(g.x - dx * 0.62, g.y - dy * 0.62);
    ctx.lineTo(g.x + dx * 0.62, g.y + dy * 0.62);
    ctx.stroke();
  }
  ctx.restore();

  // ------------------------------------------------------------------------
  // Layer D: Subtle Prismatic Inner Border Rim (intensifies with cracks)
  // ------------------------------------------------------------------------
  ctx.save();
  ctx.globalCompositeOperation = isDark ? "screen" : "source-over";
  const rimGrad = ctx.createLinearGradient(0, 0, width, height);
  const rimAlpha =
    (isDark ? 0.14 + intensity * 0.34 : 0.08 + intensity * 0.16) *
    crackGlobalAlpha;
  for (let c = 0; c < palette.length; c += 1) {
    rimGrad.addColorStop(
      c / (palette.length - 1),
      hexToRgba(palette[c], rimAlpha)
    );
  }
  ctx.strokeStyle = rimGrad;
  ctx.lineWidth = 1.35;
  traceRoundedRect(
    ctx,
    0.7,
    0.7,
    Math.max(1, width - 1.4),
    Math.max(1, height - 1.4),
    Math.max(0, state.borderRadius - 0.7)
  );
  ctx.stroke();
  ctx.restore();

  // ------------------------------------------------------------------------
  // Layer E: Crystallize Implosion Flash (when transitioning into 3D diamond)
  // ------------------------------------------------------------------------
  if (phase === "crystallizing") {
    const flash = Math.sin(crystT * Math.PI);
    const cx = width * 0.5;
    const cy = height * 0.5;
    const r = Math.max(24, Math.hypot(width, height) * (0.48 - crystT * 0.28));

    ctx.save();
    ctx.globalCompositeOperation = isDark ? "screen" : "source-over";
    const implGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    implGrad.addColorStop(
      0,
      `rgba(255, 255, 255, ${(0.72 * flash).toFixed(3)})`
    );
    implGrad.addColorStop(0.38, hexToRgba(palette[4], 0.32 * flash));
    implGrad.addColorStop(0.72, hexToRgba(palette[6], 0.18 * flash));
    implGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = implGrad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}

// ============================================================================
// TRUE VOLUMETRIC 57-FACET ROUND BRILLIANT-CUT 3D DIAMOND (Three.js Singleton)
// Mathematically exact planar facets (1 Table + 8 Star + 8 Bezel Kites +
// 16 Upper Girdles + 16 Girdle Ring + 16 Lower Girdles + 8 Pavilion Mains).
// ============================================================================

function pushPlanarFacet(
  positions: number[],
  normals: number[],
  verts: THREE.Vector3[],
  originCenter: THREE.Vector3
): void {
  if (verts.length < 3) return;

  const centroid = new THREE.Vector3();
  for (let i = 0; i < verts.length; i += 1) {
    centroid.add(verts[i]);
  }
  centroid.multiplyScalar(1 / verts.length);

  const e1 = new THREE.Vector3().subVectors(verts[1], verts[0]);
  const e2 = new THREE.Vector3().subVectors(verts[2], verts[0]);
  const normal = new THREE.Vector3().crossVectors(e1, e2).normalize();

  const outward = new THREE.Vector3().subVectors(centroid, originCenter);
  const ordered =
    normal.dot(outward) < 0 ? [...verts].reverse() : verts;
  if (normal.dot(outward) < 0) {
    normal.negate();
  }

  for (let k = 1; k < ordered.length - 1; k += 1) {
    const a = ordered[0];
    const b = ordered[k];
    const c = ordered[k + 1];
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    normals.push(
      normal.x,
      normal.y,
      normal.z,
      normal.x,
      normal.y,
      normal.z,
      normal.x,
      normal.y,
      normal.z
    );
  }
}

function buildBrilliantCutDiamondGeometry(): THREE.BufferGeometry {
  const N = 8;
  const radius = 1.0;
  const tableRadius = 0.56;
  const girdleHalf = 0.02; // 0.04 total girdle thickness
  const crownHeight = 0.32;
  const pavilionDepth = 0.86;
  const yOffset = 0.24; // Centers visual diamond mass cleanly around y = 0

  const yGTop = girdleHalf + yOffset;
  const yGBot = -girdleHalf + yOffset;
  const yTable = yGTop + crownHeight;
  const yCulet = yGBot - pavilionDepth;

  // Exact planarity constants so every Bezel Kite & Pavilion Main is 100% flat
  const cosHalfStep = Math.cos(Math.PI / 8);

  const rM = 0.805;
  const tKite = (rM * cosHalfStep - tableRadius) / (radius - tableRadius);
  const yM = yTable + tKite * (yGTop - yTable);

  const tPav = 0.24;
  const rP = (tPav * radius) / cosHalfStep;
  const yP = yCulet + tPav * (yGBot - yCulet);

  const polar = (r: number, angle: number, y: number): THREE.Vector3 =>
    new THREE.Vector3(r * Math.cos(angle), y, -r * Math.sin(angle));

  const tableVerts: THREE.Vector3[] = [];
  const bezelMidVerts: THREE.Vector3[] = [];
  const gTopMain: THREE.Vector3[] = [];
  const gTopSub: THREE.Vector3[] = [];
  const gBotMain: THREE.Vector3[] = [];
  const gBotSub: THREE.Vector3[] = [];
  const pavSplitVerts: THREE.Vector3[] = [];
  const culet = new THREE.Vector3(0, yCulet, 0);
  const originCenter = new THREE.Vector3(0, yOffset, 0);

  for (let i = 0; i < N; i += 1) {
    const aMain = (i * Math.PI * 2) / N;
    const aSub = ((i + 0.5) * Math.PI * 2) / N;

    tableVerts.push(polar(tableRadius, aMain, yTable));
    bezelMidVerts.push(polar(rM, aSub, yM));
    gTopMain.push(polar(radius, aMain, yGTop));
    gTopSub.push(polar(radius, aSub, yGTop));
    gBotMain.push(polar(radius, aMain, yGBot));
    gBotSub.push(polar(radius, aSub, yGBot));
    pavSplitVerts.push(polar(rP, aSub, yP));
  }

  const positions: number[] = [];
  const normals: number[] = [];

  // 1. Octagonal Table (1 facet)
  pushPlanarFacet(positions, normals, tableVerts, originCenter);

  // 2. Crown Star (8), Bezel Kite (8), Upper Girdle (16) = 32 facets
  for (let i = 0; i < N; i += 1) {
    const next = (i + 1) % N;
    const prev = (i + N - 1) % N;

    // Star facet
    pushPlanarFacet(
      positions,
      normals,
      [tableVerts[i], tableVerts[next], bezelMidVerts[i]],
      originCenter
    );

    // Bezel / Kite facet (100% coplanar 4-gon)
    pushPlanarFacet(
      positions,
      normals,
      [tableVerts[i], bezelMidVerts[prev], gTopMain[i], bezelMidVerts[i]],
      originCenter
    );

    // Upper Girdle facets (2 per sector = 16)
    pushPlanarFacet(
      positions,
      normals,
      [bezelMidVerts[i], gTopMain[i], gTopSub[i]],
      originCenter
    );
    pushPlanarFacet(
      positions,
      normals,
      [bezelMidVerts[i], gTopSub[i], gTopMain[next]],
      originCenter
    );
  }

  // 3. Faceted Girdle Ring (16 vertical quads)
  for (let i = 0; i < N; i += 1) {
    const next = (i + 1) % N;
    pushPlanarFacet(
      positions,
      normals,
      [gTopMain[i], gBotMain[i], gBotSub[i], gTopSub[i]],
      originCenter
    );
    pushPlanarFacet(
      positions,
      normals,
      [gTopSub[i], gBotSub[i], gBotMain[next], gTopMain[next]],
      originCenter
    );
  }

  // 4. Lower Girdle (16) + Pavilion Main Kites (8) = 24 facets -> Total 57 facets!
  for (let i = 0; i < N; i += 1) {
    const next = (i + 1) % N;
    const prev = (i + N - 1) % N;

    // Lower Girdle facets (2 per sector = 16)
    pushPlanarFacet(
      positions,
      normals,
      [gBotSub[i], gBotMain[i], pavSplitVerts[i]],
      originCenter
    );
    pushPlanarFacet(
      positions,
      normals,
      [gBotSub[i], pavSplitVerts[i], gBotMain[next]],
      originCenter
    );

    // Pavilion Main kite facet (100% coplanar 4-gon converging to sharp culet)
    pushPlanarFacet(
      positions,
      normals,
      [gBotMain[i], pavSplitVerts[prev], culet, pavSplitVerts[i]],
      originCenter
    );
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3)
  );
  geometry.setAttribute(
    "normal",
    new THREE.Float32BufferAttribute(normals, 3)
  );
  geometry.computeBoundingSphere();
  return geometry;
}

// Physically-inspired Diamond Optical GLSL Shaders (0 ANGLE/D3D11 X4122 warnings!)
const DIAMOND_VERTEX_SHADER = `
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;

  void main() {
    vLocalPos = position;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormalView = normalize(normalMatrix * normal + vec3(0.0, 0.0001, 0.0));
    vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz + vec3(0.0, 0.0001, 0.0));
    vViewPos = -mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const DIAMOND_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uIsLight;
  uniform float uIsBack;
  uniform float uFireBoost;

  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;

  // Jewel-saturated 7-band diamond dispersion curve (no washed-out pastels)
  vec3 prismSpectrum(float t) {
    vec3 c0 = vec3(1.00, 0.14, 0.28); // Ruby Red
    vec3 c1 = vec3(1.00, 0.48, 0.08); // Amber Orange
    vec3 c2 = vec3(1.00, 0.86, 0.14); // Canary Gold
    vec3 c3 = vec3(0.06, 0.90, 0.54); // Emerald Green
    vec3 c4 = vec3(0.06, 0.80, 1.00); // Electric Cyan
    vec3 c5 = vec3(0.24, 0.38, 1.00); // Royal Sapphire
    vec3 c6 = vec3(0.68, 0.24, 1.00); // Amethyst Violet
    float u = fract(t) * 6.0;
    if (u < 1.0) return mix(c0, c1, u);
    if (u < 2.0) return mix(c1, c2, u - 1.0);
    if (u < 3.0) return mix(c2, c3, u - 2.0);
    if (u < 4.0) return mix(c3, c4, u - 3.0);
    if (u < 5.0) return mix(c4, c5, u - 4.0);
    return mix(c5, c6, u - 5.0);
  }

  // High-contrast Cartier / GIA studio lighting dome:
  // Deep obsidian optical contrast zones right next to razor-sharp pure-white
  // light panels so every one of the 57 flat facets snaps cleanly!
  vec3 studioSoftboxes(vec3 dir, float isLight) {
    vec3 d = normalize(dir + vec3(0.0, 0.0001, 0.0));

    // Tight high-contrast studio light strips
    float keyPanel = smoothstep(0.75, 0.94, dot(d, normalize(vec3(-0.52, 0.66, 0.54))));
    float rightStrip = smoothstep(0.78, 0.96, dot(d, normalize(vec3(0.68, 0.42, 0.60))));
    float crownRing = smoothstep(0.76, 0.94, dot(d, normalize(vec3(0.06, 0.92, 0.38))));
    float pavBounceA = smoothstep(0.74, 0.94, dot(d, normalize(vec3(-0.38, -0.72, 0.58))));
    float pavBounceB = smoothstep(0.76, 0.95, dot(d, normalize(vec3(0.56, -0.58, 0.58))));

    // Jeweler's optical contrast ribs (dark lens zone creates Hearts & Arrows depth)
    float darkPocket = smoothstep(0.18, 0.64, abs(d.x * 0.85 - d.y * 0.52));
    vec3 obsidianFloor = mix(vec3(0.012, 0.018, 0.038), vec3(0.035, 0.058, 0.125), isLight);
    vec3 env = obsidianFloor * (0.35 + 0.65 * darkPocket);

    // Pure blinding platinum-white studio reflections
    vec3 pureWhite = vec3(1.16, 1.20, 1.26);
    env += pureWhite * keyPanel * mix(1.28, 1.38, isLight);
    env += vec3(0.86, 0.96, 1.12) * rightStrip * mix(1.08, 1.18, isLight);
    env += vec3(1.12, 1.14, 1.20) * crownRing * mix(1.18, 1.32, isLight);
    env += vec3(0.76, 0.92, 1.16) * pavBounceA * mix(0.86, 0.92, isLight);
    env += vec3(0.92, 0.84, 1.14) * pavBounceB * mix(0.78, 0.86, isLight);
    return env;
  }

  void main() {
    vec3 viewDir = normalize(vViewPos + vec3(0.0, 0.0, 0.0001));
    vec3 n = normalize(vNormalView + vec3(0.0, 0.0001, 0.0));
    if (!gl_FrontFacing) {
      n = -n;
    }

    float ndotv = clamp(dot(n, viewDir), 0.0, 1.0);
    float oneMinusNdotV = clamp(1.0 - ndotv, 0.0001, 1.0);

    // True diamond Schlick Fresnel (IOR = 2.417 => F0 = 0.172)
    float fresnel = 0.172 + 0.828 * pow(oneMinusNdotV, 3.8);

    // Reflection + Cauchy multi-wavelength internal refraction (diamond Abbe dispersion)
    vec3 reflDir = reflect(-viewDir, n);
    vec3 refrR = refract(-viewDir, n, 1.0 / 2.392);
    vec3 refrG = refract(-viewDir, n, 1.0 / 2.417);
    vec3 refrB = refract(-viewDir, n, 1.0 / 2.474);

    if (dot(refrR, refrR) < 0.001) refrR = reflect(-viewDir, n);
    if (dot(refrG, refrG) < 0.001) refrG = reflect(-viewDir, n);
    if (dot(refrB, refrB) < 0.001) refrB = reflect(-viewDir, n);

    // Simulated 2nd Total Internal Reflection bounce inside pavilion
    vec3 oppNormal = normalize(vec3(-n.x, n.y * 0.7 - 0.3, -n.z) + vec3(0.0, 0.0001, 0.0));
    vec3 tirDir = reflect(refrG, oppNormal);

    vec3 envRefl = studioSoftboxes(reflDir, uIsLight);
    vec3 envR = studioSoftboxes(refrR, uIsLight);
    vec3 envG = studioSoftboxes(refrG, uIsLight);
    vec3 envB = studioSoftboxes(refrB, uIsLight);
    vec3 envRefr = vec3(envR.r, envG.g, envB.b);
    vec3 envTir = studioSoftboxes(tirDir, uIsLight);

    // Sharp pinpoint studio specular lights for dramatic flat-facet scintillation
    vec3 lightA = normalize(vec3(-0.46, 0.70, 0.72));
    vec3 lightB = normalize(vec3(0.66, 0.36, 0.66));
    vec3 lightC = normalize(vec3(0.06, -0.54, 0.84));

    vec3 halfA = normalize(lightA + viewDir + vec3(0.0, 0.0001, 0.0));
    vec3 halfB = normalize(lightB + viewDir + vec3(0.0, 0.0001, 0.0));
    vec3 halfC = normalize(lightC + viewDir + vec3(0.0, 0.0001, 0.0));

    float specA = pow(max(dot(n, halfA), 0.0001), 72.0);
    float specB = pow(max(dot(n, halfB), 0.0001), 52.0);
    float specC = pow(max(dot(n, halfC), 0.0001), 36.0);

    // Selective jewel-saturated 7-color diamond fire on sweeping facets
    float facetSeed = dot(vWorldNormal, vec3(0.73, 0.51, 0.45));
    float dispPhase = facetSeed * 2.15 + (1.0 - ndotv) * 0.85 + vLocalPos.y * 0.38 + uTime * 0.07;
    vec3 fireA = prismSpectrum(dispPhase);
    vec3 fireB = prismSpectrum(dispPhase + 0.42);

    // Tight fire gates so spectral fire flashes crisply on select facets (not a pastel wash)
    float cauchySplit = clamp(length(envR - envB) * 0.85, 0.0, 1.0);
    float fireGateA = pow(max(dot(n, halfB), 0.0001), 13.0);
    float fireGateB = pow(max(dot(n, halfC), 0.0001), 11.0);
    float rimFire = pow(oneMinusNdotV, 2.8) * 0.38;

    if (uIsBack > 0.5) {
      // Pass 1: Deep obsidian/navy TIR contrast pockets + vivid internal diamond fire
      vec3 deepPocket = mix(vec3(0.010, 0.015, 0.032), vec3(0.032, 0.056, 0.135), uIsLight);
      vec3 internalLight = mix(envRefr, envTir, 0.46);
      vec3 body = mix(deepPocket, internalLight, 0.78);

      // Vivid internal pavilion jewel fire flashes
      body += fireA * (fireGateA * 1.65 + cauchySplit * 0.65 + rimFire * 0.42) * uFireBoost;
      body += fireB * (fireGateB * 1.35) * uFireBoost;
      body += vec3(1.12, 1.15, 1.22) * (specA * 1.25 + specC * 0.65);

      float backAlpha = clamp(
        (mix(0.82, 0.80, uIsLight) + fresnel * 0.16) * uOpacity,
        0.0,
        0.98
      );
      gl_FragColor = vec4(body, backAlpha);
    } else {
      // Pass 2: Front crown & bezel crystal surface
      // Dark Mode: obsidian-crystal transparency with platinum reflections
      // Light Mode: brilliant ice-white / platinum crystal over deep TIR contrast
      vec3 darkCrystal = mix(vec3(0.02, 0.03, 0.06), envRefr * 0.92, 0.68);
      vec3 iceCrystal = mix(vec3(0.92, 0.96, 1.00), envRefr * 1.08, 0.56);
      vec3 col = mix(darkCrystal, iceCrystal, uIsLight);

      // Sharp mirror-like Fresnel reflections on flat crown facets
      col = mix(col, envRefl, clamp(fresnel * mix(0.88, 0.78, uIsLight), 0.0, 0.94));

      // Crisp jewel fire bursts on select crown/bezel facets
      col += fireA * (fireGateA * 1.18 + cauchySplit * 0.52 + rimFire * 0.35) * uFireBoost;
      col += fireB * (fireGateB * 0.88) * uFireBoost;

      // Blinding studio white specular hits on flat crown facets
      col += vec3(1.18, 1.20, 1.25) * (specA * 1.65 + specB * 0.95);

      // In Light Mode, add an ultra-fine optical refraction contour at grazing edge
      // so the ice-white diamond silhouette stays jewel-crisp against alabaster glass
      if (uIsLight > 0.5) {
        float contour = smoothstep(0.68, 0.98, oneMinusNdotV);
        col = mix(col, vec3(0.18, 0.25, 0.42), contour * 0.42);
      }

      // Low central alpha lets the dramatic dark-and-bright Pass 1 TIR arrows shine through!
      float baseFrontA = mix(0.24, 0.28, uIsLight);
      float frontAlpha = clamp(
        (baseFrontA + fresnel * 0.58 + (specA + specB) * 0.44 + (fireGateA + fireGateB) * 0.24) * uOpacity,
        0.0,
        0.96
      );
      gl_FragColor = vec4(col, frontAlpha);
    }
  }
`;

// Subtle studio caustic halo behind the spinning 3D diamond
const AURA_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const AURA_FRAGMENT_SHADER = `
  uniform float uOpacity;
  uniform float uHueShift;
  uniform float uIsLight;
  varying vec2 vUv;

  vec3 causticTint(float t) {
    vec3 c0 = vec3(0.22, 0.78, 1.00);
    vec3 c1 = vec3(0.56, 0.42, 1.00);
    vec3 c2 = vec3(1.00, 0.34, 0.52);
    float u = fract(t) * 3.0;
    if (u < 1.0) return mix(c0, c1, u);
    if (u < 2.0) return mix(c1, c2, u - 1.0);
    return mix(c2, c0, u - 2.0);
  }

  void main() {
    vec2 c = vUv - vec2(0.5);
    float r = length(c) * 2.0;

    float softGlow = exp(clamp(-r * r * 4.8, -24.0, 0.0));
    float causticRing = exp(clamp(-(r - 0.56) * (r - 0.56) * 26.0, -24.0, 0.0)) * 0.35;
    vec3 tint = causticTint(uHueShift);

    vec3 darkCol = tint * (softGlow * 0.42 + causticRing * 0.55);
    // Light mode: whisper-soft cool-indigo/silver studio backdrop shadow + subtle caustic
    vec3 lightCol = mix(vec3(0.14, 0.20, 0.38), tint * 0.72, causticRing * 1.4);

    vec3 col = mix(darkCol, lightCol, uIsLight);
    float alpha = clamp(
      (softGlow * mix(0.46, 0.24, uIsLight) + causticRing * mix(0.32, 0.16, uIsLight)) * uOpacity,
      0.0,
      0.85
    );
    if (alpha < 0.002) discard;

    gl_FragColor = vec4(col, alpha);
  }
`;

// Sleek Leica/Cartier anamorphic crown diffraction star-glint synced to facet sweeps
const GLINT_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const GLINT_FRAGMENT_SHADER = `
  uniform float uOpacity;
  uniform float uFlash;
  uniform float uHueShift;
  uniform float uIsLight;
  varying vec2 vUv;

  vec3 specTint(float t) {
    vec3 c0 = vec3(1.00, 0.22, 0.36);
    vec3 c1 = vec3(0.12, 0.84, 1.00);
    vec3 c2 = vec3(0.68, 0.32, 1.00);
    float u = fract(t) * 3.0;
    if (u < 1.0) return mix(c0, c1, u);
    if (u < 2.0) return mix(c1, c2, u - 1.0);
    return mix(c2, c0, u - 2.0);
  }

  void main() {
    vec2 c = vUv - vec2(0.5);
    float r = length(c) * 2.0;

    // Pinpoint optical core on the crown specular edge
    float core = exp(clamp(-r * r * 62.0, -24.0, 0.0));
    float innerHalo = exp(clamp(-r * r * 14.0, -24.0, 0.0)) * 0.42;

    // Razor-sleek horizontal anamorphic optical streak with chromatic tip split
    float anamCore = exp(clamp(-abs(c.y) * 38.0, -24.0, 0.0)) * exp(clamp(-abs(c.x) * 3.4, -24.0, 0.0));
    float anamR = exp(clamp(-abs(c.y) * 34.0, -24.0, 0.0)) * exp(clamp(-abs(c.x + 0.032) * 3.8, -24.0, 0.0));
    float anamB = exp(clamp(-abs(c.y) * 34.0, -24.0, 0.0)) * exp(clamp(-abs(c.x - 0.032) * 3.8, -24.0, 0.0));

    // Crisp 60-degree diamond diffraction spikes
    vec2 d1 = vec2(c.x * 0.5 + c.y * 0.866, -c.x * 0.866 + c.y * 0.5);
    vec2 d2 = vec2(c.x * 0.5 - c.y * 0.866, c.x * 0.866 + c.y * 0.5);
    float ray1 = exp(clamp(-abs(d1.y) * 44.0, -24.0, 0.0)) * exp(clamp(-abs(d1.x) * 6.2, -24.0, 0.0));
    float ray2 = exp(clamp(-abs(d2.y) * 44.0, -24.0, 0.0)) * exp(clamp(-abs(d2.x) * 6.2, -24.0, 0.0));

    float glintAmp = 0.42 + 0.88 * uFlash;
    vec3 tint = specTint(uHueShift);

    vec3 streakCol = vec3(anamR * 1.05, anamCore * 0.98, anamB * 1.12) * 0.95;
    streakCol += mix(vec3(1.0, 1.0, 1.0), tint, 0.36) * (ray1 + ray2) * 0.68;
    vec3 darkCol = vec3(1.0, 0.99, 1.0) * (core * 1.35 + innerHalo * 0.55) + streakCol * glintAmp;

    // Light mode: crisp jewel-tinted diffraction spikes with pure-white core
    vec3 lightStreak = mix(tint * 0.85, vec3(0.24, 0.36, 0.88), 0.35);
    vec3 lightCol = mix(lightStreak, vec3(1.0, 1.0, 1.0), clamp(core * 1.15 + anamCore * 0.5, 0.0, 1.0));

    vec3 col = mix(darkCol, lightCol, uIsLight);
    float rawAlpha = (core * 0.95 + innerHalo * 0.48 + (anamCore * 0.85 + (ray1 + ray2) * 0.52) * glintAmp) * uOpacity;
    float alpha = clamp(rawAlpha * mix(0.95, 0.72, uIsLight), 0.0, 0.96);
    if (alpha < 0.002) discard;

    gl_FragColor = vec4(col, alpha);
  }
`;

class DiamondStageManager {
  private renderer: THREE.WebGLRenderer | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private diamondGroup: THREE.Group | null = null;
  private backMat: THREE.ShaderMaterial | null = null;
  private frontMat: THREE.ShaderMaterial | null = null;
  private edgeMat: THREE.LineBasicMaterial | null = null;
  private auraMesh: THREE.Mesh | null = null;
  private auraMat: THREE.ShaderMaterial | null = null;
  private glintMesh: THREE.Mesh | null = null;
  private glintMat: THREE.ShaderMaterial | null = null;
  private diamondGeo: THREE.BufferGeometry | null = null;
  private edgesGeo: THREE.EdgesGeometry | null = null;
  private auraGeo: THREE.PlaneGeometry | null = null;
  private glintGeo: THREE.PlaneGeometry | null = null;
  private webglUnavailable = false;
  private visible = false;
  private lastW = 0;
  private lastH = 0;
  private lastDpr = 0;
  private onContextLost: ((e: Event) => void) | null = null;

  private ensureInitialized(): boolean {
    if (this.webglUnavailable) return false;
    if (this.renderer && this.canvas) return true;

    try {
      const canvas = document.createElement("canvas");
      canvas.className = "prism-diamond-stage";
      canvas.setAttribute("aria-hidden", "true");

      const renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
        premultipliedAlpha: true,
      });
      renderer.setClearColor(0x000000, 0);
      renderer.autoClear = false;
      renderer.outputColorSpace = THREE.SRGBColorSpace;

      const handleContextLost = (e: Event) => {
        e.preventDefault();
      };
      canvas.addEventListener("webglcontextlost", handleContextLost, false);
      this.onContextLost = handleContextLost;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 40);
      camera.position.set(0, 0.16, 5.0);
      camera.lookAt(0, 0, 0);

      const diamondGeo = buildBrilliantCutDiamondGeometry();
      const edgesGeo = new THREE.EdgesGeometry(diamondGeo, 2);

      const backMat = new THREE.ShaderMaterial({
        vertexShader: DIAMOND_VERTEX_SHADER,
        fragmentShader: DIAMOND_FRAGMENT_SHADER,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 1 },
          uIsLight: { value: 0 },
          uIsBack: { value: 1 },
          uFireBoost: { value: 1.0 },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.BackSide,
      });

      const frontMat = new THREE.ShaderMaterial({
        vertexShader: DIAMOND_VERTEX_SHADER,
        fragmentShader: DIAMOND_FRAGMENT_SHADER,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 1 },
          uIsLight: { value: 0 },
          uIsBack: { value: 0 },
          uFireBoost: { value: 1.0 },
        },
        transparent: true,
        depthWrite: true,
        side: THREE.FrontSide,
      });

      const edgeMat = new THREE.LineBasicMaterial({
        color: 0xdbeeff,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
      });

      const backMesh = new THREE.Mesh(diamondGeo, backMat);
      backMesh.renderOrder = 1;

      const frontMesh = new THREE.Mesh(diamondGeo, frontMat);
      frontMesh.renderOrder = 2;

      const edgeLines = new THREE.LineSegments(edgesGeo, edgeMat);
      edgeLines.scale.setScalar(1.002);
      edgeLines.renderOrder = 3;

      const diamondGroup = new THREE.Group();
      diamondGroup.add(backMesh, frontMesh, edgeLines);
      scene.add(diamondGroup);

      // Subtle studio caustic halo behind the diamond
      const auraGeo = new THREE.PlaneGeometry(3.5, 3.5);
      const auraMat = new THREE.ShaderMaterial({
        vertexShader: AURA_VERTEX_SHADER,
        fragmentShader: AURA_FRAGMENT_SHADER,
        uniforms: {
          uOpacity: { value: 0 },
          uHueShift: { value: 0 },
          uIsLight: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
      });
      const auraMesh = new THREE.Mesh(auraGeo, auraMat);
      auraMesh.position.set(0, -0.02, -0.35);
      auraMesh.renderOrder = 0;
      scene.add(auraMesh);

      // Sleek anamorphic crown diffraction star-glint anchored to upper-left crown bevel
      const glintGeo = new THREE.PlaneGeometry(2.8, 2.8);
      const glintMat = new THREE.ShaderMaterial({
        vertexShader: GLINT_VERTEX_SHADER,
        fragmentShader: GLINT_FRAGMENT_SHADER,
        uniforms: {
          uOpacity: { value: 0 },
          uFlash: { value: 0.5 },
          uHueShift: { value: 0 },
          uIsLight: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
      });
      const glintMesh = new THREE.Mesh(glintGeo, glintMat);
      glintMesh.position.set(-0.34, 0.34, 0.55);
      glintMesh.renderOrder = 4;
      scene.add(glintMesh);

      document.body.appendChild(canvas);

      this.canvas = canvas;
      this.renderer = renderer;
      this.scene = scene;
      this.camera = camera;
      this.diamondGroup = diamondGroup;
      this.backMat = backMat;
      this.frontMat = frontMat;
      this.edgeMat = edgeMat;
      this.auraMesh = auraMesh;
      this.auraMat = auraMat;
      this.glintMesh = glintMesh;
      this.glintMat = glintMat;
      this.diamondGeo = diamondGeo;
      this.edgesGeo = edgesGeo;
      this.auraGeo = auraGeo;
      this.glintGeo = glintGeo;

      return true;
    } catch {
      this.webglUnavailable = true;
      return false;
    }
  }

  private syncSize(): void {
    if (!this.renderer) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (vw !== this.lastW || vh !== this.lastH || dpr !== this.lastDpr) {
      this.renderer.setPixelRatio(dpr);
      this.renderer.setSize(vw, vh, false);
      this.lastW = vw;
      this.lastH = vh;
      this.lastDpr = dpr;
    }
  }

  public setVisible(show: boolean): void {
    if (this.visible === show) return;
    this.visible = show;
    if (this.canvas) {
      this.canvas.style.display = show ? "block" : "none";
      if (!show && this.renderer) {
        this.renderer.setScissorTest(false);
        this.renderer.clear();
      }
    }
  }

  public render(
    diamonds: Map<HTMLElement, DiamondInstance>,
    nowMs: number,
    isDark: boolean
  ): void {
    if (diamonds.size === 0) {
      this.setVisible(false);
      return;
    }
    if (!this.ensureInitialized()) return;

    this.setVisible(true);
    this.syncSize();

    const renderer = this.renderer!;
    const scene = this.scene!;
    const camera = this.camera!;
    const diamondGroup = this.diamondGroup!;
    const backMat = this.backMat!;
    const frontMat = this.frontMat!;
    const edgeMat = this.edgeMat!;
    const auraMesh = this.auraMesh!;
    const auraMat = this.auraMat!;
    const glintMesh = this.glintMesh!;
    const glintMat = this.glintMat!;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const isLightFloat = isDark ? 0.0 : 1.0;

    // Configure theme-appropriate blending and delicate micro-bevel edges
    auraMat.blending = isDark ? THREE.AdditiveBlending : THREE.NormalBlending;
    glintMat.blending = isDark ? THREE.AdditiveBlending : THREE.NormalBlending;
    edgeMat.color.setHex(isDark ? 0xdbeeff : 0x94a3b8);

    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);

    const visWorldSize = 2 * 5.0 * Math.tan((30 * Math.PI) / 360); // ~2.6795

    diamonds.forEach((inst) => {
      const box = inst.state.box;
      if (!box.isConnected) return;

      const rect = box.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;

      // True 1:1:1 isometric jewel proportions scaled gracefully for every card size
      const sizePx = clamp(Math.min(rect.width, rect.height) * 0.80, 74, 176);
      const vpSize = Math.ceil(sizePx * 2.2);
      const vpX = cx - vpSize * 0.5;
      const vpY = vh - cy - vpSize * 0.5;

      // Clip scissor cleanly to visible screen bounds
      const scX = Math.max(0, Math.floor(vpX));
      const scY = Math.max(0, Math.floor(vpY));
      const scR = Math.min(vw, Math.ceil(vpX + vpSize));
      const scT = Math.min(vh, Math.ceil(vpY + vpSize));
      if (scR <= scX || scT <= scY) return;

      // Compute phase-specific scale, opacity, and left-to-right rotation
      let animScale = 1.0;
      let animOpacity = 1.0;
      let rotY = inst.currentRotY;
      let rotX = 0.26;
      let rotZ = 0.0;
      let fireBoost = 1.0;

      if (inst.phase === "crystallizing") {
        const dur = inst.reducedMotion
          ? REDUCED_CRYSTALLIZE_MS
          : CRYSTALLIZE_DURATION_MS;
        const t = clamp((nowMs - inst.phaseStartMs) / dur, 0, 1);
        const e = easeOutCubic(t);
        animScale = inst.reducedMotion ? 0.82 + 0.18 * e : 0.25 + 0.75 * e;
        animOpacity = clamp(e * 1.15, 0, 1);
        rotY = inst.reducedMotion ? 0.35 : inst.spinAngleStart + e * 0.52;
        rotX = 0.26;
        fireBoost = 0.85 + 0.35 * e;
      } else if (inst.phase === "spinning") {
        const dur = inst.reducedMotion
          ? REDUCED_SPIN_DURATION_MS
          : SPIN_DURATION_MS;
        const t = clamp((nowMs - inst.phaseStartMs) / dur, 0, 1);

        if (inst.reducedMotion) {
          animScale = 0.98 + 0.04 * Math.sin(t * Math.PI);
          animOpacity = 0.92;
          rotY = 0.35;
          rotX = 0.26;
          fireBoost = 0.9 + 0.45 * Math.sin(t * Math.PI);
        } else {
          // Silky cubic ease-in-out left-to-right spin: +2.2 full revolutions
          const totalTurn = 2.2 * Math.PI * 2;
          const spinEase = easeInOutCubic(t) * 0.88 + t * 0.12;
          rotY = inst.spinAngleStart + spinEase * totalTurn;
          rotX = 0.26 + 0.045 * Math.sin(t * Math.PI * 2);
          rotZ = 0.045 * Math.sin(t * Math.PI * 2);
          animScale = 1.0 + 0.045 * Math.sin(t * Math.PI);
          animOpacity = 1.0;
          fireBoost = 1.05 + 0.35 * Math.sin(t * Math.PI);
        }
      } else {
        // Healing dissolve (first ~280ms of healing phase)
        const dissolveDur = inst.reducedMotion ? 260 : 280;
        const t = clamp((nowMs - inst.phaseStartMs) / dissolveDur, 0, 1);
        if (t >= 1) return;
        const e = easeOutCubic(t);
        animScale = 1.0 + (inst.reducedMotion ? 0.04 : 0.12) * e;
        animOpacity = 1.0 - e;
        rotY = inst.spinAngleStart + (inst.reducedMotion ? 0 : e * 0.38);
        rotX = 0.26 * (1 - e * 0.25);
        fireBoost = 1.15 * (1 - e * 0.4);
      }

      inst.currentRotY = rotY;

      // Uniform 1:1:1 world scale mapped accurately to target pixel diameter
      const baseWorldScale = ((sizePx / vpSize) * visWorldSize) / 2.0;
      const finalScale = baseWorldScale * animScale;

      diamondGroup.scale.setScalar(finalScale);
      diamondGroup.rotation.set(rotX, rotY, rotZ);

      const timeSec = nowMs * 0.001;
      backMat.uniforms.uTime.value = timeSec;
      backMat.uniforms.uOpacity.value = animOpacity;
      backMat.uniforms.uIsLight.value = isLightFloat;
      backMat.uniforms.uFireBoost.value = fireBoost;

      frontMat.uniforms.uTime.value = timeSec;
      frontMat.uniforms.uOpacity.value = animOpacity;
      frontMat.uniforms.uIsLight.value = isLightFloat;
      frontMat.uniforms.uFireBoost.value = fireBoost;

      edgeMat.opacity = (isDark ? 0.14 : 0.12) * animOpacity;

      // Subtle studio caustic backdrop aura
      auraMesh.scale.setScalar(finalScale * 1.04);
      auraMat.uniforms.uOpacity.value = animOpacity;
      auraMat.uniforms.uHueShift.value = (rotY / (Math.PI * 2)) * 1.25;
      auraMat.uniforms.uIsLight.value = isLightFloat;

      // Sync sleek anamorphic crown diffraction glint with 8-fold crown facet sweep
      const facetSweep = Math.pow(Math.abs(Math.sin(rotY * 4.0 + 0.45)), 2.2);
      const glintOffsetX = (-0.36 + 0.14 * Math.sin(rotY * 2.0)) * finalScale;
      const glintOffsetY = (0.34 + 0.06 * Math.cos(rotY * 2.0)) * finalScale;
      glintMesh.position.set(glintOffsetX, glintOffsetY, 0.55);
      glintMesh.scale.setScalar(finalScale * (0.78 + 0.34 * facetSweep));
      glintMat.uniforms.uOpacity.value = animOpacity * (0.58 + 0.42 * facetSweep);
      glintMat.uniforms.uFlash.value = inst.reducedMotion ? 0.65 : facetSweep;
      glintMat.uniforms.uHueShift.value = (rotY / (Math.PI * 2)) * 1.5;
      glintMat.uniforms.uIsLight.value = isLightFloat;

      renderer.setViewport(vpX, vpY, vpSize, vpSize);
      renderer.setScissor(scX, scY, scR - scX, scT - scY);
      renderer.clearDepth();
      renderer.render(scene, camera);
    });
  }

  public dispose(): void {
    if (this.canvas && this.onContextLost) {
      this.canvas.removeEventListener("webglcontextlost", this.onContextLost);
      this.onContextLost = null;
    }
    this.diamondGeo?.dispose();
    this.edgesGeo?.dispose();
    this.auraGeo?.dispose();
    this.glintGeo?.dispose();
    this.backMat?.dispose();
    this.frontMat?.dispose();
    this.edgeMat?.dispose();
    this.auraMat?.dispose();
    this.glintMat?.dispose();
    this.renderer?.dispose();
    this.canvas?.remove();

    this.diamondGeo = null;
    this.edgesGeo = null;
    this.auraGeo = null;
    this.glintGeo = null;
    this.backMat = null;
    this.frontMat = null;
    this.edgeMat = null;
    this.auraMat = null;
    this.glintMat = null;
    this.renderer = null;
    this.canvas = null;
    this.scene = null;
    this.camera = null;
    this.diamondGroup = null;
    this.auraMesh = null;
    this.glintMesh = null;
    this.visible = false;
  }
}

function triggerMicroImpact(box: HTMLElement, reducedMotion: boolean): void {
  if (reducedMotion || typeof box.animate !== "function") return;

  const isExperienceCard = box.classList.contains("experience-card-surface");
  try {
    if (isExperienceCard) {
      box.animate(
        [
          { transform: "translate3d(0, 0, 0)" },
          { transform: "translate3d(-1.8px, 1.1px, 0)" },
          { transform: "translate3d(1.8px, -1.1px, 0)" },
          { transform: "translate3d(-0.9px, -0.6px, 0)" },
          { transform: "translate3d(0, 0, 0)" },
        ],
        { duration: 95, easing: "ease-out" }
      );
    } else {
      box.animate(
        [
          { translate: "0 0" },
          { translate: "-1.8px 1.1px" },
          { translate: "1.8px -1.1px" },
          { translate: "-0.9px -0.6px" },
          { translate: "0 0" },
        ],
        { duration: 95, easing: "ease-out" }
      );
    }
  } catch {
    // Gracefully skip if WAAPI rejects
  }
}

export function PrismShatterEngine() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const activeBoxes = new Map<HTMLElement, ActiveBoxState>();
    const activeDiamonds = new Map<HTMLElement, DiamondInstance>();
    const diamondStage = new DiamondStageManager();

    let rafId: number | null = null;
    let isDark = document.documentElement.classList.contains("dark");

    const themeObserver = new MutationObserver(() => {
      isDark = document.documentElement.classList.contains("dark");
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    const motionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let reducedMotion = motionQuery?.matches ?? false;
    const handleMotionChange = (event: MediaQueryListEvent) => {
      reducedMotion = event.matches;
    };
    motionQuery?.addEventListener("change", handleMotionChange);

    const stopLoopIfIdle = () => {
      if (activeBoxes.size === 0 && activeDiamonds.size === 0) {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        diamondStage.setVisible(false);
      }
    };

    const tick = (nowMs: number) => {
      rafId = null;

      activeBoxes.forEach((state, box) => {
        if (!box.isConnected) {
          cleanupBox(box);
          return;
        }
        renderCardCanvas(state, nowMs, isDark, reducedMotion);
      });

      diamondStage.render(activeDiamonds, nowMs, isDark);

      if (activeBoxes.size > 0 || activeDiamonds.size > 0) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        diamondStage.setVisible(false);
      }
    };

    const ensureLoopRunning = () => {
      if (rafId === null && (activeBoxes.size > 0 || activeDiamonds.size > 0)) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const scheduleTimer = (
      state: ActiveBoxState,
      fn: () => void,
      delayMs: number
    ): number => {
      const id = window.setTimeout(() => {
        state.timers.delete(id);
        if (!state.box.isConnected) {
          cleanupBox(state.box);
          return;
        }
        fn();
      }, delayMs);
      state.timers.add(id);
      return id;
    };

    const cleanupBox = (box: HTMLElement) => {
      const state = activeBoxes.get(box);
      if (!state) return;

      if (state.autoHealTimer !== null) {
        window.clearTimeout(state.autoHealTimer);
      }
      for (const timerId of state.timers) {
        window.clearTimeout(timerId);
      }
      state.timers.clear();
      state.canvas.remove();

      box.removeAttribute("data-shatter-phase");
      box.removeAttribute("data-shatter-level");
      box.style.removeProperty("--shatter-intensity");

      activeBoxes.delete(box);
      activeDiamonds.delete(box);
      stopLoopIfIdle();
    };

    const beginHealSequence = (state: ActiveBoxState) => {
      if (state.phase !== "cracked") return;
      state.autoHealTimer = null;

      const crystStart = performance.now();
      state.phase = "crystallizing";
      state.phaseStartMs = crystStart;
      state.box.setAttribute("data-shatter-phase", "crystallizing");

      const diamondInst: DiamondInstance = {
        state,
        phase: "crystallizing",
        phaseStartMs: crystStart,
        spinAngleStart: 0.25,
        currentRotY: 0.25,
        reducedMotion,
      };
      activeDiamonds.set(state.box, diamondInst);
      ensureLoopRunning();

      const crystMs = reducedMotion
        ? REDUCED_CRYSTALLIZE_MS
        : CRYSTALLIZE_DURATION_MS;

      scheduleTimer(
        state,
        () => {
          const spinStart = performance.now();
          state.phase = "spinning";
          state.phaseStartMs = spinStart;
          state.box.setAttribute("data-shatter-phase", "spinning");

          diamondInst.phase = "spinning";
          diamondInst.phaseStartMs = spinStart;
          diamondInst.spinAngleStart = diamondInst.currentRotY;

          const spinMs = reducedMotion
            ? REDUCED_SPIN_DURATION_MS
            : SPIN_DURATION_MS;

          scheduleTimer(
            state,
            () => {
              const healStart = performance.now();
              state.phase = "healing";
              state.phaseStartMs = healStart;
              state.box.setAttribute("data-shatter-phase", "healing");

              diamondInst.phase = "healing";
              diamondInst.phaseStartMs = healStart;
              diamondInst.spinAngleStart = diamondInst.currentRotY;

              const healMs = reducedMotion
                ? REDUCED_HEAL_DURATION_MS
                : HEAL_DURATION_MS;

              scheduleTimer(
                state,
                () => {
                  cleanupBox(state.box);
                },
                healMs
              );
            },
            spinMs
          );
        },
        crystMs
      );
    };

    const createBoxState = (box: HTMLElement): ActiveBoxState | null => {
      const rect = box.getBoundingClientRect();
      const width = Math.max(40, Math.round(rect.width));
      const height = Math.max(40, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      const canvas = document.createElement("canvas");
      canvas.className = "prism-shatter-canvas";
      canvas.setAttribute("aria-hidden", "true");
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));

      const ctx = canvas.getContext("2d");
      if (!ctx) return null;

      box.appendChild(canvas);

      const computedRadius = parseFloat(
        window.getComputedStyle(box).borderTopLeftRadius || "16"
      );
      const borderRadius = Number.isFinite(computedRadius) ? computedRadius : 16;

      const state: ActiveBoxState = {
        box,
        canvas,
        ctx,
        width,
        height,
        dpr,
        borderRadius,
        phase: "cracked",
        phaseStartMs: performance.now(),
        cracks: [],
        ripples: [],
        polylines: [],
        hertzianArcs: [],
        shards: [],
        glints: [],
        autoHealTimer: null,
        timers: new Set<number>(),
      };

      activeBoxes.set(box, state);
      return state;
    };

    const handleCrackBox = (
      box: HTMLElement,
      clientX: number,
      clientY: number
    ) => {
      let state = activeBoxes.get(box);
      if (state && state.phase !== "cracked") {
        // Already crystallizing, spinning, or healing
        return;
      }

      if (!state) {
        const created = createBoxState(box);
        if (!created) return;
        state = created;
      } else {
        // Keep HiDPI backing buffer synced if card resized (e.g., <details> toggled)
        const rect = box.getBoundingClientRect();
        const nextW = Math.max(40, Math.round(rect.width));
        const nextH = Math.max(40, Math.round(rect.height));
        const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
        if (
          Math.abs(nextW - state.width) > 2 ||
          Math.abs(nextH - state.height) > 2 ||
          nextDpr !== state.dpr
        ) {
          state.width = nextW;
          state.height = nextH;
          state.dpr = nextDpr;
          state.canvas.width = Math.max(1, Math.round(nextW * nextDpr));
          state.canvas.height = Math.max(1, Math.round(nextH * nextDpr));
        }
      }

      const rect = box.getBoundingClientRect();
      const rawX =
        clientX === 0 && clientY === 0 ? rect.width * 0.5 : clientX - rect.left;
      const rawY =
        clientX === 0 && clientY === 0 ? rect.height * 0.5 : clientY - rect.top;

      const scaleX = rect.width > 0 ? state.width / rect.width : 1;
      const scaleY = rect.height > 0 ? state.height / rect.height : 1;
      const localX = clamp(rawX * scaleX, 6, Math.max(6, state.width - 6));
      const localY = clamp(rawY * scaleY, 6, Math.max(6, state.height - 6));

      const nowMs = performance.now();
      triggerMicroImpact(box, reducedMotion);

      if (state.cracks.length < MAX_CRACKS) {
        const crackIndex = state.cracks.length;
        generateFractureAtPoint(
          state,
          localX,
          localY,
          crackIndex,
          nowMs,
          reducedMotion
        );
        state.cracks.push({ x: localX, y: localY });
      } else {
        // Still spawn a subtle refractive ripple on extra clicks before heal starts
        const maxCornerDist = Math.max(
          Math.hypot(localX, localY),
          Math.hypot(state.width - localX, localY),
          Math.hypot(localX, state.height - localY),
          Math.hypot(state.width - localX, state.height - localY)
        );
        state.ripples.push({
          x: localX,
          y: localY,
          startMs: nowMs,
          maxRadius: Math.max(72, maxCornerDist * 1.08),
        });
      }

      const level = state.cracks.length;
      const intensity = getIntensityForLevel(level);

      box.setAttribute("data-shatter-phase", "cracked");
      box.setAttribute("data-shatter-level", String(level));
      box.style.setProperty("--shatter-intensity", intensity.toFixed(2));

      ensureLoopRunning();

      if (state.autoHealTimer !== null) {
        window.clearTimeout(state.autoHealTimer);
        state.timers.delete(state.autoHealTimer);
      }

      const healDelay = getAutoHealDelayMs(level);
      state.autoHealTimer = scheduleTimer(
        state,
        () => {
          if (state) beginHealSequence(state);
        },
        healDelay
      );
    };

    // ------------------------------------------------------------------
    // Delegated pointer drag guard (< 6px threshold) + click listener
    // ------------------------------------------------------------------
    let downX = 0;
    let downY = 0;
    let hasPointerDown = false;
    let ignoreClickUntil = 0;

    const handlePointerDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && event.button !== 0) {
        hasPointerDown = false;
        return;
      }
      downX = event.clientX;
      downY = event.clientY;
      hasPointerDown = true;
    };

    const handlePointerUp = (event: PointerEvent) => {
      if (!hasPointerDown) return;
      hasPointerDown = false;
      const dist = Math.hypot(event.clientX - downX, event.clientY - downY);
      if (dist >= DRAG_THRESHOLD_PX) {
        ignoreClickUntil = performance.now() + 240;
      }
    };

    const handlePointerCancel = () => {
      hasPointerDown = false;
    };

    const handleClick = (event: MouseEvent) => {
      if (performance.now() < ignoreClickUntil) return;

      const selection = window.getSelection?.();
      if (selection && selection.toString().trim().length > 0) return;

      if (event.detail === 0 && event.clientX === 0 && event.clientY === 0) {
        return;
      }

      const box = findShatterBox(event.target);
      if (!box) return;

      // Never preventDefault() or stopPropagation() — links, Copy Address, <summary> stay intact
      handleCrackBox(box, event.clientX, event.clientY);
    };

    document.addEventListener("pointerdown", handlePointerDown, {
      passive: true,
    });
    document.addEventListener("pointerup", handlePointerUp, {
      passive: true,
    });
    document.addEventListener("pointercancel", handlePointerCancel, {
      passive: true,
    });
    document.addEventListener("click", handleClick, {
      passive: true,
    });

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("pointerup", handlePointerUp);
      document.removeEventListener("pointercancel", handlePointerCancel);
      document.removeEventListener("click", handleClick);
      motionQuery?.removeEventListener("change", handleMotionChange);
      themeObserver.disconnect();

      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }

      for (const box of Array.from(activeBoxes.keys())) {
        cleanupBox(box);
      }
      activeDiamonds.clear();
      diamondStage.dispose();
    };
  }, []);

  return null;
}

export default PrismShatterEngine;
