"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type MouseEvent,
} from "react";
import { useTheme } from "next-themes";
import * as THREE from "three";
import { PRISM_RAYS, type PrismRay } from "@/lib/portfolio-data";

type HoverState = "none" | "entry" | string;

interface ViewportSize {
  width: number;
  height: number;
}

interface LocalRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

interface HeroBounds {
  copyRect: LocalRect | null;
  cardsRect: LocalRect | null;
  h1Rect: LocalRect | null;
}

interface ScreenPoint {
  x: number;
  y: number;
}

interface ScreenGeometrySnapshot {
  prismCx: number;
  prismCy: number;
  prismR: number;
  incidentStart: ScreenPoint;
  entryPt: ScreenPoint;
  rayExits: ScreenPoint[];
  rayFars: ScreenPoint[];
}

interface PhotonSeed {
  kind: "incident" | "sparkle" | "ray";
  rayIndex: number;
  phase: number;
  speed: number;
  lateral: number;
  angleOffset: number;
  radius: number;
  baseSize: number;
}

interface RayScreenBasis {
  ex: number;
  ey: number;
  ux: number;
  uy: number;
  angle: number;
  pillW: number;
  pillH: number;
  dMin: number;
  dMax: number;
}

interface PlacementResult {
  assemblyX: number;
  assemblyY: number;
  prismScale: number;
  prismCenterPxX: number;
  prismCenterPxY: number;
  prismRadiusPx: number;
  padTop: number;
  padBottom: number;
  blockerRightPx: number;
  isCompact: boolean;
  isSmall: boolean;
  maxSpreadRad: number;
}

// Calibrated symmetric optical dispersion fan (-0.36rad .. +0.36rad)
const CALIBRATED_DISPERSION_ANGLES = [
  -0.36,
  -0.24,
  -0.12,
  0.0,
  0.12,
  0.24,
  0.36,
] as const;

// Stagger templates along each ray [0..1] within safe radial bounds
const STAGGER_TEMPLATES: readonly (readonly number[])[] = [
  // Even-outer / odd-inner chevron (keeps mid-long labels well separated)
  [0.92, 0.08, 0.88, 0.06, 0.88, 0.08, 0.92],
  // Odd-outer / even-inner chevron (maximizes vertical headroom on outermost rays)
  [0.08, 0.92, 0.06, 0.9, 0.06, 0.92, 0.08],
  // Three-tier progressive sweep
  [0.82, 0.05, 0.56, 0.96, 0.42, 0.05, 0.82],
  // Gentle optical arc for wide desktop corridors
  [0.44, 0.64, 0.78, 0.84, 0.78, 0.64, 0.44],
];

const INCIDENT_PHOTON_COUNT = 44;
const SPARKLE_PHOTON_COUNT = 28;
const RAY_PHOTONS_PER_BEAM = 22;
const TOTAL_PHOTON_COUNT =
  INCIDENT_PHOTON_COUNT +
  SPARKLE_PHOTON_COUNT +
  RAY_PHOTONS_PER_BEAM * PRISM_RAYS.length;

// Single-pass HLSL/ANGLE-safe refractive glass & chromatic dispersion shader
// Avoids MeshPhysicalMaterial transmission pass and avoids warning X4122
const PRISM_VERTEX_SHADER = `
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = position;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormalView = normalize(normalMatrix * normal);
    vViewPos = -mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const PRISM_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform float uSurge;
  uniform float uIsLight;
  uniform float uIsBack;
  uniform vec3 uBaseTint;
  uniform vec3 uRimCool;
  uniform vec3 uRimWarm;
  uniform vec3 uKeySpecColor;
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;

  vec3 studioRadiance(vec3 dir) {
    float topStrip = smoothstep(0.28, 0.92, dir.y) * smoothstep(-0.6, 0.7, -dir.z);
    float leftSoftbox = smoothstep(0.18, 0.88, -dir.x) * smoothstep(-0.4, 0.85, dir.y + 0.35);
    float cyanSide = smoothstep(0.22, 0.94, dir.x) * smoothstep(-0.7, 0.7, dir.y + 0.2);
    float violetBounce = smoothstep(0.15, 0.9, -dir.y) * smoothstep(-0.3, 0.9, dir.x + 0.25);

    vec3 studio = vec3(0.06, 0.09, 0.16);
    studio += vec3(0.95, 0.97, 1.0) * topStrip * 0.72;
    studio += uRimWarm * leftSoftbox * 0.42;
    studio += uRimCool * cyanSide * 0.68;
    studio += vec3(0.68, 0.45, 0.98) * violetBounce * 0.46;
    return studio;
  }

  vec3 spectrumColor(float t) {
    vec3 c0 = vec3(1.0, 0.30, 0.37);
    vec3 c1 = vec3(1.0, 0.65, 0.24);
    vec3 c2 = vec3(0.29, 0.87, 0.50);
    vec3 c3 = vec3(0.22, 0.74, 0.97);
    vec3 c4 = vec3(0.75, 0.52, 0.99);
    float u = clamp(t, 0.0, 1.0) * 4.0;
    if (u < 1.0) return mix(c0, c1, u);
    if (u < 2.0) return mix(c1, c2, u - 1.0);
    if (u < 3.0) return mix(c2, c3, u - 2.0);
    return mix(c3, c4, u - 3.0);
  }

  void main() {
    vec3 viewDir = normalize(vViewPos + vec3(0.0, 0.0, 0.0001));
    vec3 n = normalize(vNormalView + vec3(0.0, 0.0001, 0.0));
    if (!gl_FrontFacing) {
      n = -n;
    }

    float ndotv = clamp(dot(n, viewDir), 0.0, 1.0);
    float oneMinusNdotV = clamp(1.0 - ndotv, 0.0001, 1.0);
    float fresnel = 0.05 + 0.95 * pow(oneMinusNdotV, 2.85);

    vec3 reflDir = reflect(-viewDir, n);
    vec3 refrR = refract(-viewDir, n, 1.0 / 1.49);
    vec3 refrG = refract(-viewDir, n, 1.0 / 1.52);
    vec3 refrB = refract(-viewDir, n, 1.0 / 1.56);

    vec3 refrCol = vec3(
      studioRadiance(refrR).r,
      studioRadiance(refrG).g,
      studioRadiance(refrB).b
    );
    vec3 reflCol = studioRadiance(reflDir);

    // Thin-film spectral iridescence along crystal bevels
    float phase = ndotv * 1.45 + vLocalPos.y * 0.45 + uTime * 0.08;
    vec3 irid = 0.5 + 0.5 * cos(6.28318 * (phase + vec3(0.0, 0.33, 0.67)));

    // Specular glints from dual studio key lights
    vec3 keyDirA = normalize(vec3(-0.55, 0.68, 0.78));
    vec3 keyDirB = normalize(vec3(0.62, 0.25, 0.74));
    vec3 halfA = normalize(keyDirA + viewDir);
    vec3 halfB = normalize(keyDirB + viewDir);
    float specA = pow(clamp(dot(n, halfA), 0.0001, 1.0), 36.0);
    float specB = pow(clamp(dot(n, halfB), 0.0001, 1.0), 22.0);

    // Internal dispersion caustic streak crossing the prism interior
    float beamProgress = clamp((vLocalPos.x + 0.45) / 1.05, 0.0, 1.0);
    float bandCenterY = mix(0.24, 0.09, beamProgress);
    float bandSpread = mix(0.08, 0.34, beamProgress);
    float bandOffset = (vLocalPos.y - bandCenterY) / max(0.06, bandSpread);
    float causticMask = exp(max(-24.0, -bandOffset * bandOffset * 2.1)) * smoothstep(-0.62, -0.15, vLocalPos.x);
    float specCoord = clamp(0.5 - bandOffset * 0.48, 0.0, 1.0);
    vec3 causticTint = spectrumColor(specCoord);

    vec3 glassBody = mix(uBaseTint, refrCol, 0.62);
    glassBody = mix(glassBody, reflCol, fresnel * 0.58);
    glassBody += irid * fresnel * mix(0.32, 0.22, uIsLight);
    glassBody += causticTint * causticMask * (0.24 + uSurge * 0.38);
    glassBody += uKeySpecColor * (specA * 0.85 + specB * 0.36);

    float baseAlpha = uIsBack > 0.5
      ? mix(0.18 + fresnel * 0.18, 0.15 + fresnel * 0.16, uIsLight)
      : mix(0.26 + fresnel * 0.52 + causticMask * 0.16, 0.32 + fresnel * 0.48 + causticMask * 0.12, uIsLight);
    float alpha = clamp(baseAlpha + (specA + specB) * 0.25 + uSurge * 0.10, 0.0, 0.94);

    gl_FragColor = vec4(glassBody, alpha);
  }
`;

const BEAM_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BEAM_FRAGMENT_SHADER = `
  uniform vec3 uColor;
  uniform vec3 uRimColor;
  uniform float uOpacity;
  uniform float uTime;
  uniform float uSeed;
  uniform float uDirection;
  uniform float uSurge;
  uniform float uIsLight;
  varying vec2 vUv;

  void main() {
    float dist = abs(vUv.y - 0.5) * 2.0;
    float coreExp = mix(24.0, 13.0, uSurge);
    float haloExp = mix(4.8, 2.8, uSurge);
    float core = exp(max(-24.0, -dist * dist * coreExp));
    float halo = exp(max(-24.0, -dist * dist * haloExp)) * mix(0.42, 0.72, uSurge);
    float along = uDirection > 0.0 ? vUv.x : (1.0 - vUv.x);
    float entryFade = smoothstep(0.0, 0.03, along);
    float tailBase = clamp(1.0 - along, 0.0001, 1.0);
    float tailFade = pow(tailBase, mix(0.74, 0.54, uSurge));
    float waveSpeed = mix(1.6, 3.4, uSurge);
    float shimmer = 0.91 + 0.09 * sin(along * 12.0 - uTime * waveSpeed + uSeed);
    float rawAlpha = (core + halo) * entryFade * tailFade * shimmer * uOpacity;
    float alpha = clamp(rawAlpha, 0.0, 1.0);
    vec3 darkCol = mix(uColor, uRimColor, core * mix(0.44, 0.64, uSurge));
    vec3 lightCol = mix(uRimColor, uColor, smoothstep(0.08, 0.78, core));
    vec3 col = mix(darkCol, lightCol, uIsLight) * (1.0 + max(0.0, rawAlpha - 1.0) * 0.4);
    gl_FragColor = vec4(col, alpha);
  }
`;

const FLARE_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FLARE_FRAGMENT_SHADER = `
  uniform vec3 uColor;
  uniform vec3 uCoreColor;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 c = vUv - vec2(0.5);
    float r = length(c) * 2.0;
    float glow = exp(max(-24.0, -r * r * 5.0));
    float core = exp(max(-24.0, -r * r * 18.0));
    float spikeH = exp(max(-24.0, -abs(c.y) * 28.0)) * exp(max(-24.0, -abs(c.x) * 6.5));
    float spikeV = exp(max(-24.0, -abs(c.x) * 28.0)) * exp(max(-24.0, -abs(c.y) * 6.5));
    float spikes = (spikeH + spikeV) * 0.35;
    float alpha = clamp((glow + core * 0.52 + spikes) * uOpacity, 0.0, 1.0);
    vec3 col = mix(uColor, uCoreColor, clamp(core * 0.75 + spikes * 0.4, 0.0, 1.0));
    gl_FragColor = vec4(col, alpha);
  }
`;

const PHOTON_VERTEX_SHADER = `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aAlpha;
  uniform float uPixelRatio;
  uniform float uGlobalOpacity;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;
    vAlpha = aAlpha * uGlobalOpacity;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uPixelRatio * (10.5 / max(1.0, -mvPosition.z));
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const PHOTON_FRAGMENT_SHADER = `
  uniform vec3 uCoreTint;
  uniform float uIsLight;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float r = length(uv) * 2.0;
    if (r > 1.0) discard;
    float core = exp(max(-24.0, -r * r * 7.5));
    float halo = smoothstep(1.0, 0.12, r) * 0.45;
    float alpha = clamp((core + halo) * vAlpha, 0.0, 1.0);
    vec3 col = mix(mix(vColor, uCoreTint, core * 0.55), vColor, uIsLight * 0.75);
    gl_FragColor = vec4(col, alpha);
  }
`;

const subscribeNoop = () => () => {};

function subscribeThemeClass(onStoreChange: () => void): () => void {
  if (typeof document === "undefined") return () => {};
  const observer = new MutationObserver(onStoreChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  return () => observer.disconnect();
}

function getIsDarkSnapshot(): boolean {
  if (typeof document === "undefined") return true;
  return document.documentElement.classList.contains("dark");
}

function getIsDarkServerSnapshot(): boolean {
  return true;
}

function getDispersionAngle(
  index: number,
  total: number,
  maxSpreadRad: number
): number {
  const base =
    index < CALIBRATED_DISPERSION_ANGLES.length
      ? CALIBRATED_DISPERSION_ANGLES[index]
      : total <= 1
        ? 0
        : -0.36 + (index / (total - 1)) * 0.72;
  return base * (maxSpreadRad / 0.36);
}

function toLocalRect(
  el: Element | null,
  hostRect: DOMRect
): LocalRect | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  return {
    left: r.left - hostRect.left,
    top: r.top - hostRect.top,
    right: r.right - hostRect.left,
    bottom: r.bottom - hostRect.top,
    width: r.width,
    height: r.height,
  };
}

function queryHeroBounds(host: HTMLElement): HeroBounds {
  const hostRect = host.getBoundingClientRect();
  const copyEl =
    document.querySelector("[data-hero-copy]") ??
    document.querySelector("#home h1")?.parentElement ??
    null;
  const cardsEl =
    document.querySelector("[data-hero-cards]") ??
    document.querySelector('#home nav[aria-label="Explore portfolio"]') ??
    null;
  const h1El =
    copyEl?.querySelector("h1") ?? document.querySelector("#home h1") ?? null;

  return {
    copyRect: toLocalRect(copyEl, hostRect),
    cardsRect: toLocalRect(cardsEl, hostRect),
    h1Rect: toLocalRect(h1El, hostRect),
  };
}

function pointToSegmentDistanceSq(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-6) {
    const ex = px - ax;
    const ey = py - ay;
    return ex * ex + ey * ey;
  }
  const t = THREE.MathUtils.clamp(((px - ax) * dx + (py - ay) * dy) / lenSq, 0, 1);
  const projX = ax + t * dx;
  const projY = ay + t * dy;
  const rx = px - projX;
  const ry = py - projY;
  return rx * rx + ry * ry;
}

function smoothScrollToHash(
  event: MouseEvent<HTMLAnchorElement>,
  href: string
): void {
  if (!href.startsWith("#")) return;
  const target = document.getElementById(href.slice(1));
  if (!target) return;

  event.preventDefault();
  const prefersReduced =
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  const targetTop = target.getBoundingClientRect().top + window.scrollY - 72;

  window.scrollTo({
    top: Math.max(0, targetTop),
    behavior: prefersReduced ? "auto" : "smooth",
  });
  window.history.replaceState(null, "", href);
}

function createBeamMaterial(
  color: string,
  rimColor: string,
  opacity: number,
  seed: number,
  direction: number,
  isLight: boolean
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: BEAM_VERTEX_SHADER,
    fragmentShader: BEAM_FRAGMENT_SHADER,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uRimColor: { value: new THREE.Color(rimColor) },
      uOpacity: { value: opacity },
      uTime: { value: 0 },
      uSeed: { value: seed },
      uDirection: { value: direction },
      uSurge: { value: 0 },
      uIsLight: { value: isLight ? 1 : 0 },
    },
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: isLight ? THREE.NormalBlending : THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

function buildPhotonSeeds(): PhotonSeed[] {
  const seeds: PhotonSeed[] = [];

  for (let i = 0; i < INCIDENT_PHOTON_COUNT; i++) {
    seeds.push({
      kind: "incident",
      rayIndex: -1,
      phase: (i / INCIDENT_PHOTON_COUNT + ((i * 37) % 13) * 0.013) % 1,
      speed: 0.24 + ((i * 19) % 11) * 0.022,
      lateral: (((i * 29) % 17) / 16 - 0.5) * 0.14,
      angleOffset: 0,
      radius: 0,
      baseSize: 1.8 + ((i * 7) % 5) * 0.42,
    });
  }

  for (let i = 0; i < SPARKLE_PHOTON_COUNT; i++) {
    seeds.push({
      kind: "sparkle",
      rayIndex: -1,
      phase: (i / SPARKLE_PHOTON_COUNT) % 1,
      speed: 0.65 + ((i * 17) % 9) * 0.12,
      lateral: 0,
      angleOffset: (i / SPARKLE_PHOTON_COUNT) * Math.PI * 2,
      radius: 0.08 + ((i * 23) % 11) * 0.024,
      baseSize: 2.1 + ((i * 11) % 5) * 0.48,
    });
  }

  for (let r = 0; r < PRISM_RAYS.length; r++) {
    for (let j = 0; j < RAY_PHOTONS_PER_BEAM; j++) {
      const idx = r * RAY_PHOTONS_PER_BEAM + j;
      seeds.push({
        kind: "ray",
        rayIndex: r,
        phase: (j / RAY_PHOTONS_PER_BEAM + ((idx * 13) % 7) * 0.021) % 1,
        speed: 0.2 + ((idx * 31) % 11) * 0.018,
        lateral: (((idx * 19) % 15) / 14 - 0.5) * 0.11,
        angleOffset: ((idx * 41) % 100) * 0.0628,
        radius: 0,
        baseSize: 1.75 + ((idx * 11) % 5) * 0.4,
      });
    }
  }

  return seeds;
}

const LIGHT_LABEL_INK_MAP: Record<string, string> = {
  "cse-student": "#b91c1c",
  "software-builder": "#9a3412",
  "ai-machine-vision": "#854d0e",
  "robotics-controls": "#047857",
  "ai-data-trainer": "#0369a1",
  "qa-associate": "#4338ca",
  "rd-executive": "#6d28d9",
};

function getRayDisplayColor(ray: PrismRay, isDark: boolean): string {
  return isDark ? ray.color : ray.lightColor;
}

function getRayLabelColor(ray: PrismRay, isDark: boolean): string {
  if (isDark) return ray.color;
  return LIGHT_LABEL_INK_MAP[ray.id] ?? ray.lightColor;
}

// Signed Separating Axis Theorem gap between two 2D Oriented Bounding Boxes
// > 0 means strictly separated by at least that many pixels; <= 0 means overlapping
function obbPairGap(
  ax: number,
  ay: number,
  aux: number,
  auy: number,
  ahw: number,
  ahh: number,
  bx: number,
  by: number,
  bux: number,
  buy: number,
  bhw: number,
  bhh: number
): number {
  const avx = -auy;
  const avy = aux;
  const bvx = -buy;
  const bvy = bux;
  const dx = bx - ax;
  const dy = by - ay;

  let maxGap = -Infinity;

  const axes: readonly [number, number][] = [
    [aux, auy],
    [avx, avy],
    [bux, buy],
    [bvx, bvy],
  ];

  for (let k = 0; k < 4; k++) {
    const nx = axes[k][0];
    const ny = axes[k][1];
    const dist = Math.abs(dx * nx + dy * ny);
    const radA =
      ahw * Math.abs(aux * nx + auy * ny) + ahh * Math.abs(avx * nx + avy * ny);
    const radB =
      bhw * Math.abs(bux * nx + buy * ny) + bhh * Math.abs(bvx * nx + bvy * ny);
    const gap = dist - (radA + radB);
    if (gap > maxGap) maxGap = gap;
  }

  return maxGap;
}

// Signed SAT gap between a 2D OBB and an axis-aligned blocker rect (with padding)
function obbRectGap(
  ax: number,
  ay: number,
  aux: number,
  auy: number,
  ahw: number,
  ahh: number,
  rect: LocalRect,
  pad: number
): number {
  const rcx = (rect.left + rect.right) * 0.5;
  const rcy = (rect.top + rect.bottom) * 0.5;
  const rhw = rect.width * 0.5 + pad;
  const rhh = rect.height * 0.5 + pad;
  return obbPairGap(ax, ay, aux, auy, ahw, ahh, rcx, rcy, 1, 0, rhw, rhh);
}

// Exact distance from a 2D OBB to the prism disk
function obbCircleGap(
  ax: number,
  ay: number,
  aux: number,
  auy: number,
  ahw: number,
  ahh: number,
  cx: number,
  cy: number,
  radius: number
): number {
  const avx = -auy;
  const avy = aux;
  const vx = cx - ax;
  const vy = cy - ay;
  const lx = vx * aux + vy * auy;
  const ly = vx * avx + vy * avy;
  const clx = THREE.MathUtils.clamp(lx, -ahw, ahw);
  const cly = THREE.MathUtils.clamp(ly, -ahh, ahh);
  return Math.hypot(lx - clx, ly - cly) - radius;
}

function computePlacement(
  viewWidth: number,
  viewHeight: number,
  cssWidth: number,
  visW: number,
  visH: number,
  bounds: HeroBounds
): PlacementResult {
  const pxPerUnit = viewHeight / visH;
  const isCompact = cssWidth < 1024;
  const isSmall = cssWidth < 640;

  if (isCompact) {
    // Mobile/tablet: place crystal cleanly in the upper-left sky above hero copy & cards
    const targetRadiusPx = isSmall
      ? THREE.MathUtils.clamp(viewWidth * 0.072, 24, 30)
      : THREE.MathUtils.clamp(viewWidth * 0.06, 38, 48);
    const prismScale = targetRadiusPx / (1.06 * pxPerUnit);

    const padTop = isSmall ? 58 : 64;
    const rawBlockerTop = Math.min(
      bounds.copyRect?.top ?? Infinity,
      bounds.h1Rect?.top ?? Infinity,
      bounds.cardsRect?.top ?? Infinity
    );
    const padBottom = Number.isFinite(rawBlockerTop)
      ? Math.max(padTop + 165, rawBlockerTop - 10)
      : viewHeight * 0.36;

    const skyHeight = padBottom - padTop;
    const minCenterY = padTop + targetRadiusPx + 10;
    const maxCenterY = Math.max(minCenterY, padBottom - targetRadiusPx - 10);
    const prismCenterPxY = THREE.MathUtils.clamp(
      (padTop + padBottom) * 0.5,
      minCenterY,
      maxCenterY
    );

    const rightReservePx = isSmall ? 265 : 350;
    const minCenterX = targetRadiusPx + (isSmall ? 12 : 20);
    const maxCenterX = Math.max(
      minCenterX,
      viewWidth - rightReservePx - targetRadiusPx
    );
    const desiredCenterX = viewWidth * (isSmall ? 0.14 : 0.22);
    const prismCenterPxX = THREE.MathUtils.clamp(
      desiredCenterX,
      minCenterX,
      maxCenterX
    );

    // Keep full -0.36..+0.36 rad on >=740px tall screens; calibrate smoothly only on ultra-short landscape viewports
    const maxSpreadRad =
      viewHeight >= 740
        ? 0.36
        : THREE.MathUtils.clamp((skyHeight - 40) / 540, 0.22, 0.36);

    return {
      assemblyX: (prismCenterPxX / viewWidth - 0.5) * visW,
      assemblyY: (0.5 - prismCenterPxY / viewHeight) * visH,
      prismScale,
      prismCenterPxX,
      prismCenterPxY,
      prismRadiusPx: targetRadiusPx,
      padTop,
      padBottom,
      blockerRightPx: 0,
      isCompact: true,
      isSmall,
      maxSpreadRad,
    };
  }

  // Desktop (>= 1024px): place strictly in the right corridor clear of copy & gateway cards
  const blockerRightPx = Math.max(
    bounds.copyRect?.right ?? 0,
    bounds.cardsRect?.right ?? 0,
    bounds.h1Rect?.right ?? 0
  );
  const corridorLeft =
    blockerRightPx > 0 ? blockerRightPx + 20 : viewWidth * 0.54;
  const totalCorridor = viewWidth - corridorLeft;
  const minLabelReservePx = totalCorridor < 400 ? 298 : 310;
  const availableCorridor = totalCorridor - minLabelReservePx;

  let targetRadiusPx = THREE.MathUtils.clamp(viewWidth * 0.052, 34, 74);
  if (availableCorridor < targetRadiusPx * 2 + 10) {
    targetRadiusPx = THREE.MathUtils.clamp(
      Math.max(34, availableCorridor * 0.42),
      34,
      74
    );
  }
  const prismScale = targetRadiusPx / (1.06 * pxPerUnit);

  const minCenterX = corridorLeft + targetRadiusPx + 4;
  const maxCenterX = Math.max(
    minCenterX,
    viewWidth - minLabelReservePx - targetRadiusPx
  );
  const desiredCenterX =
    cssWidth < 1300 ? corridorLeft + targetRadiusPx + 4 : viewWidth * 0.675;
  const prismCenterPxX = THREE.MathUtils.clamp(
    desiredCenterX,
    minCenterX,
    maxCenterX
  );

  const padTop = 76;
  const padBottom = viewHeight - 58;
  const minCenterY = padTop + targetRadiusPx + 18;
  const maxCenterY = Math.max(minCenterY, padBottom - targetRadiusPx - 18);
  const cardsTopPx = bounds.cardsRect?.top ?? viewHeight * 0.5;
  let desiredCenterY = viewHeight * 0.44;
  if (totalCorridor < 420) {
    desiredCenterY = Math.min(desiredCenterY, cardsTopPx - targetRadiusPx - 16);
  }
  const prismCenterPxY = THREE.MathUtils.clamp(
    desiredCenterY,
    minCenterY,
    maxCenterY
  );

  const usableHeight = padBottom - padTop;
  const maxSpreadRad =
    usableHeight >= 540
      ? 0.36
      : THREE.MathUtils.clamp((usableHeight - 60) / 1320, 0.24, 0.36);

  return {
    assemblyX: (prismCenterPxX / viewWidth - 0.5) * visW,
    assemblyY: (0.5 - prismCenterPxY / viewHeight) * visH,
    prismScale,
    prismCenterPxX,
    prismCenterPxY,
    prismRadiusPx: targetRadiusPx,
    padTop,
    padBottom,
    blockerRightPx,
    isCompact: false,
    isSmall: false,
    maxSpreadRad,
  };
}

// Compute safe scalar radial bounds [dMin, dMax] along each 3D-projected ray
function computeRayDistanceBounds(
  basis: RayScreenBasis,
  viewWidth: number,
  placement: PlacementResult,
  prismR: number
): [number, number] {
  const padX = placement.isSmall ? 8 : 12;
  const rightBound = viewWidth - padX;
  const leftBound = Math.max(
    padX,
    !placement.isCompact && placement.blockerRightPx > 0
      ? placement.blockerRightPx + 14
      : padX
  );

  const { ex, ey, ux, uy, pillW, pillH } = basis;
  const hh = pillH * 0.5;
  const cosAbs = Math.max(0.15, Math.abs(ux));
  const sinAbs = Math.abs(uy);

  const minCrystalDist = Math.max(
    placement.isSmall ? 22 : 28,
    prismR * 0.68 + 6
  );

  let dMin = Math.max(
    minCrystalDist,
    (leftBound - ex + hh * sinAbs) / cosAbs
  );
  let dMax = (rightBound - ex - hh * sinAbs) / cosAbs - pillW;

  // Vertical top/bottom bounds for centered OBB [0, pillW] x [-hh, +hh]
  if (uy < -1e-4) {
    const absSin = -uy;
    const dTopMax = (ey - placement.padTop - hh * cosAbs) / absSin - pillW;
    const dBotMin = (ey - placement.padBottom + hh * cosAbs) / absSin;
    dMax = Math.min(dMax, dTopMax);
    dMin = Math.max(dMin, dBotMin);
  } else if (uy > 1e-4) {
    const dBotMax = (placement.padBottom - ey - hh * cosAbs) / uy - pillW;
    const dTopMin = (placement.padTop - ey + hh * cosAbs) / uy;
    dMax = Math.min(dMax, dBotMax);
    dMin = Math.max(dMin, dTopMin);
  }

  if (dMax < dMin) {
    const clampedMax = Math.max(minCrystalDist, (rightBound - ex) / cosAbs - pillW);
    return [Math.min(dMin, clampedMax), clampedMax];
  }
  return [dMin, dMax];
}

// Solve collision-free collinear radial distances dist[i] using exact SAT OBB + stagger templates
function solveCollinearRadialDistances(
  bases: RayScreenBasis[],
  bounds: HeroBounds,
  prismCx: number,
  prismCy: number,
  prismR: number,
  isCompact: boolean
): number[] {
  const count = bases.length;
  const blockerRects: LocalRect[] = [];
  if (bounds.copyRect) blockerRects.push(bounds.copyRect);
  if (bounds.h1Rect) blockerRects.push(bounds.h1Rect);
  if (bounds.cardsRect) blockerRects.push(bounds.cardsRect);

  const isCandidateClearOfBlockers = (i: number, d: number): boolean => {
    const b = bases[i];
    const hw = b.pillW * 0.5;
    const hh = b.pillH * 0.5;
    const cx = b.ex + b.ux * (d + hw);
    const cy = b.ey + b.uy * (d + hw);

    if (obbCircleGap(cx, cy, b.ux, b.uy, hw, hh, prismCx, prismCy, prismR + 6) < 0) {
      return false;
    }
    for (let r = 0; r < blockerRects.length; r++) {
      if (obbRectGap(cx, cy, b.ux, b.uy, hw, hh, blockerRects[r], 8) < 0) {
        return false;
      }
    }
    return true;
  };

  const evaluatePairGap = (
    i: number,
    di: number,
    j: number,
    dj: number
  ): number => {
    const bi = bases[i];
    const bj = bases[j];
    const hwi = bi.pillW * 0.5;
    const hhi = bi.pillH * 0.5;
    const hwj = bj.pillW * 0.5;
    const hhj = bj.pillH * 0.5;
    const cxi = bi.ex + bi.ux * (di + hwi);
    const cyi = bi.ey + bi.uy * (di + hwi);
    const cxj = bj.ex + bj.ux * (dj + hwj);
    const cyj = bj.ey + bj.uy * (dj + hwj);
    return obbPairGap(
      cxi,
      cyi,
      bi.ux,
      bi.uy,
      hwi,
      hhi,
      cxj,
      cyj,
      bj.ux,
      bj.uy,
      hwj,
      hhj
    );
  };

  let bestDists = bases.map((b) => (b.dMin + b.dMax) * 0.5);
  let bestScore = -Infinity;

  // Cap upper aesthetic spread on wide monitors so labels stay optically anchored near the prism
  const maxVisualSpan = isCompact ? 260 : 250;

  for (let tIdx = 0; tIdx < STAGGER_TEMPLATES.length; tIdx++) {
    const tpl = STAGGER_TEMPLATES[tIdx];
    const candidateD = new Array<number>(count);
    const preferredD = new Array<number>(count);

    for (let i = 0; i < count; i++) {
      const b = bases[i];
      const upperAesthetic = Math.min(b.dMax, Math.max(b.dMin + 24, maxVisualSpan));
      const pref = THREE.MathUtils.lerp(b.dMin, upperAesthetic, tpl[i % tpl.length]);
      preferredD[i] = THREE.MathUtils.clamp(pref, b.dMin, b.dMax);
      candidateD[i] = preferredD[i];
    }

    // Coordinate-descent SAT refinement across all 7 rays
    const SAMPLES = 32;
    for (let iter = 0; iter < 4; iter++) {
      for (let i = 0; i < count; i++) {
        const b = bases[i];
        const span = b.dMax - b.dMin;
        let chosen = candidateD[i];
        let chosenUtility = -Infinity;

        for (let s = 0; s <= SAMPLES; s++) {
          const d = s === 0 ? candidateD[i] : b.dMin + (span * (s - 1)) / (SAMPLES - 1);
          const blockerOk = isCandidateClearOfBlockers(i, d);

          let minGap = Infinity;
          for (let j = 0; j < count; j++) {
            if (i === j) continue;
            const g = evaluatePairGap(i, d, j, candidateD[j]);
            if (g < minGap) minGap = g;
          }

          // Prefer collision-free placement >= 3px gap while staying close to stagger template
          const targetBias = -Math.abs(d - preferredD[i]) * 0.04;
          const blockerPenalty = blockerOk ? 0 : -500;
          const utility =
            blockerPenalty +
            (minGap >= 3 ? 100 + Math.min(minGap, 18) * 0.5 + targetBias : minGap * 12 + targetBias * 0.1);

          if (utility > chosenUtility) {
            chosenUtility = utility;
            chosen = d;
          }
        }
        candidateD[i] = chosen;
      }
    }

    // Score final solution for this stagger template
    let globalMinPairGap = Infinity;
    let blockerFailCount = 0;
    let devSum = 0;
    for (let i = 0; i < count; i++) {
      if (!isCandidateClearOfBlockers(i, candidateD[i])) blockerFailCount++;
      devSum += Math.abs(candidateD[i] - preferredD[i]);
      for (let j = i + 1; j < count; j++) {
        const g = evaluatePairGap(i, candidateD[i], j, candidateD[j]);
        if (g < globalMinPairGap) globalMinPairGap = g;
      }
    }

    const templateScore =
      -blockerFailCount * 1000 +
      (globalMinPairGap >= 3 ? 200 + Math.min(globalMinPairGap, 24) : globalMinPairGap * 20) -
      devSum * 0.03;

    if (templateScore > bestScore) {
      bestScore = templateScore;
      bestDists = candidateD;
    }
  }

  return bestDists;
}

export function PrismCanvas() {
  const hostRef = useRef<HTMLDivElement>(null);
  const labelWrapRefs = useRef<(HTMLDivElement | null)[]>([]);
  const labelLinkRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const labelWidthsRef = useRef<number[]>([]);
  const labelHeightsRef = useRef<number[]>([]);

  const mounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );
  const { resolvedTheme } = useTheme();
  const domIsDark = useSyncExternalStore(
    subscribeThemeClass,
    getIsDarkSnapshot,
    getIsDarkServerSnapshot
  );
  const isDark = mounted
    ? resolvedTheme
      ? resolvedTheme === "dark"
      : domIsDark
    : true;
  const isDarkRef = useRef(isDark);

  const [sceneReady, setSceneReady] = useState(false);
  const [labelsReady, setLabelsReady] = useState(false);
  const [webglFallback, setWebglFallback] = useState(false);
  const [viewport, setViewport] = useState<ViewportSize>({
    width: 1440,
    height: 900,
  });
  const [hoverState, setHoverState] = useState<HoverState>("none");

  const hoverStateRef = useRef<HoverState>("none");
  const labelHoverRef = useRef<string | null>(null);
  const touchLockedHoverRef = useRef<HoverState>("none");
  const applyThemeRef = useRef<((dark: boolean) => void) | null>(null);
  const relayoutRef = useRef<(() => void) | null>(null);
  const labelLeaveHoverRef = useRef<
    ((clientX: number, clientY: number, related: EventTarget | null) => void) | null
  >(null);

  const commitHoverState = useCallback((next: HoverState) => {
    if (hoverStateRef.current === next) return;
    hoverStateRef.current = next;
    setHoverState(next);
  }, []);

  useEffect(() => {
    isDarkRef.current = isDark;
    applyThemeRef.current?.(isDark);
  }, [isDark]);

  const measureLabelDimensions = useCallback(() => {
    labelWidthsRef.current = PRISM_RAYS.map((ray, index) => {
      const el = labelLinkRefs.current[index];
      return el ? el.offsetWidth : ray.label.length * 7.8 + 18;
    });
    labelHeightsRef.current = PRISM_RAYS.map((_, index) => {
      const el = labelLinkRefs.current[index];
      return el ? el.offsetHeight : 20;
    });
  }, []);

  useEffect(() => {
    measureLabelDimensions();
    relayoutRef.current?.();
    let cancelled = false;
    document.fonts?.ready.then(() => {
      if (!cancelled) {
        measureLabelDimensions();
        relayoutRef.current?.();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [measureLabelDimensions, viewport.width]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const host = hostRef.current;
    if (!host) return;
    const isCoarsePointer = window.matchMedia("(pointer: coarse)").matches;
    const maxDpr = isCoarsePointer ? 1.25 : 1.5;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !isCoarsePointer,
        powerPreference: isCoarsePointer ? "low-power" : "high-performance",
      });
    } catch {
      const id = window.requestAnimationFrame(() => {
        setWebglFallback(true);
        setSceneReady(true);
        setLabelsReady(true);
      });
      return () => window.cancelAnimationFrame(id);
    }

    const disposables: { dispose: () => void }[] = [];
    const shaderUniformsTime: { value: number }[] = [];

    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    renderer.setPixelRatio(dpr);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;

    const canvas = renderer.domElement;
    canvas.style.display = "block";
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    host.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    camera.position.set(0, 0, 10);

    const assembly = new THREE.Group();
    scene.add(assembly);

    const prismRig = new THREE.Group();
    assembly.add(prismRig);

    // Equilateral triangular prism geometry
    const triRadius = 1.0;
    const topY = triRadius;
    const botY = -triRadius * 0.5;
    const halfW = triRadius * Math.cos(Math.PI / 6);
    const extrudeDepth = 1.05;

    const triShape = new THREE.Shape();
    triShape.moveTo(0, topY);
    triShape.lineTo(halfW, botY);
    triShape.lineTo(-halfW, botY);
    triShape.closePath();

    const prismGeo = new THREE.ExtrudeGeometry(triShape, {
      depth: extrudeDepth,
      bevelEnabled: true,
      bevelThickness: 0.045,
      bevelSize: 0.045,
      bevelSegments: 4,
    });
    prismGeo.translate(0, 0, -extrudeDepth * 0.5);
    prismGeo.computeVertexNormals();
    disposables.push(prismGeo);

    // Single-pass optical crystal materials (BackSide depth shell + FrontSide dispersion facets)
    const createPrismShaderMat = (isBack: boolean) =>
      new THREE.ShaderMaterial({
        vertexShader: PRISM_VERTEX_SHADER,
        fragmentShader: PRISM_FRAGMENT_SHADER,
        uniforms: {
          uTime: { value: 0 },
          uSurge: { value: 0 },
          uIsLight: { value: isDarkRef.current ? 0 : 1 },
          uIsBack: { value: isBack ? 1 : 0 },
          uBaseTint: { value: new THREE.Color("#14243e") },
          uRimCool: { value: new THREE.Color("#7dd3fc") },
          uRimWarm: { value: new THREE.Color("#fde68a") },
          uKeySpecColor: { value: new THREE.Color("#ffffff") },
        },
        transparent: true,
        depthWrite: false,
        side: isBack ? THREE.BackSide : THREE.FrontSide,
      });

    const backGlassMat = createPrismShaderMat(true);
    const frontGlassMat = createPrismShaderMat(false);
    shaderUniformsTime.push(backGlassMat.uniforms.uTime, frontGlassMat.uniforms.uTime);
    disposables.push(backGlassMat, frontGlassMat);

    const backPrismMesh = new THREE.Mesh(prismGeo, backGlassMat);
    backPrismMesh.renderOrder = 1;
    prismRig.add(backPrismMesh);

    const frontPrismMesh = new THREE.Mesh(prismGeo, frontGlassMat);
    frontPrismMesh.renderOrder = 2;
    prismRig.add(frontPrismMesh);

    // Crisp specular crystal bevel edge lines
    const edgesGeo = new THREE.EdgesGeometry(prismGeo, 20);
    const edgesMat = new THREE.LineBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.52,
    });
    const innerEdgesMat = new THREE.LineBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.3,
      blending: THREE.AdditiveBlending,
    });
    disposables.push(edgesGeo, edgesMat, innerEdgesMat);

    const edgeLines = new THREE.LineSegments(edgesGeo, edgesMat);
    edgeLines.renderOrder = 3;
    prismRig.add(edgeLines);

    const innerEdgeLines = new THREE.LineSegments(edgesGeo, innerEdgesMat);
    innerEdgeLines.scale.setScalar(0.992);
    innerEdgeLines.renderOrder = 3;
    prismRig.add(innerEdgeLines);

    // Invisible generous hit mesh for reliable raycasting
    const hitInvisibleMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    disposables.push(hitInvisibleMat);
    const prismHitMesh = new THREE.Mesh(prismGeo, hitInvisibleMat);
    prismHitMesh.scale.setScalar(1.18);
    prismRig.add(prismHitMesh);

    // Entry point along left crystal facet
    const entryLocal = new THREE.Vector3(-(halfW * (topY - 0.24)) / 1.5, 0.24, 0);

    // Incident light beam
    const incidentLen = 9.5;
    const incidentAngle = 0.045;
    const incidentGeo = new THREE.PlaneGeometry(incidentLen, 0.26);
    const incidentMat = createBeamMaterial(
      "#ffffff",
      "#bae6fd",
      0.92,
      0.3,
      -1.0,
      !isDarkRef.current
    );
    shaderUniformsTime.push(incidentMat.uniforms.uTime);
    disposables.push(incidentGeo, incidentMat);

    const incidentMesh = new THREE.Mesh(incidentGeo, incidentMat);
    incidentMesh.position.set(
      entryLocal.x - Math.cos(incidentAngle) * (incidentLen * 0.5),
      entryLocal.y - Math.sin(incidentAngle) * (incidentLen * 0.5),
      0.02
    );
    incidentMesh.rotation.z = incidentAngle;
    incidentMesh.renderOrder = 4;
    assembly.add(incidentMesh);

    const incidentHitGeo = new THREE.PlaneGeometry(incidentLen, 0.72);
    disposables.push(incidentHitGeo);
    const incidentHitMesh = new THREE.Mesh(incidentHitGeo, hitInvisibleMat);
    incidentHitMesh.position.copy(incidentMesh.position);
    incidentHitMesh.rotation.z = incidentAngle;
    assembly.add(incidentHitMesh);

    // Entry caustic impact flare
    const flareGeo = new THREE.PlaneGeometry(1.08, 1.08);
    const entryFlareMat = new THREE.ShaderMaterial({
      vertexShader: FLARE_VERTEX_SHADER,
      fragmentShader: FLARE_FRAGMENT_SHADER,
      uniforms: {
        uColor: { value: new THREE.Color("#bae6fd") },
        uCoreColor: { value: new THREE.Color("#ffffff") },
        uOpacity: { value: 0.78 },
      },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    });
    disposables.push(flareGeo, entryFlareMat);
    const entryFlare = new THREE.Mesh(flareGeo, entryFlareMat);
    entryFlare.position.set(entryLocal.x, entryLocal.y, 0.08);
    entryFlare.renderOrder = 6;
    assembly.add(entryFlare);

    // Shared geometries for internal + outgoing dispersion rays
    const outBeamLen = 8.2;
    const outBeamGeo = new THREE.PlaneGeometry(outBeamLen, 0.34);
    const outRayHitGeo = new THREE.PlaneGeometry(outBeamLen, 0.58);
    const internalBeamGeo = new THREE.PlaneGeometry(1, 0.14);
    disposables.push(outBeamGeo, outRayHitGeo, internalBeamGeo);

    interface RayNode {
      ray: PrismRay;
      index: number;
      t: number;
      exitLocal: THREE.Vector3;
      currentAngle: number;
      internalMesh: THREE.Mesh;
      internalMat: THREE.ShaderMaterial;
      beamGroup: THREE.Group;
      outMesh: THREE.Mesh;
      outMat: THREE.ShaderMaterial;
      hitMesh: THREE.Mesh;
      worldExit: THREE.Vector3;
      worldFar: THREE.Vector3;
      smoothBoost: number;
    }

    const rayNodes: RayNode[] = PRISM_RAYS.map((ray, index) => {
      const t = PRISM_RAYS.length <= 1 ? 0.5 : index / (PRISM_RAYS.length - 1);
      const exitY = THREE.MathUtils.lerp(0.38, -0.2, t);
      const exitX = (halfW * (topY - exitY)) / 1.5;
      const exitLocal = new THREE.Vector3(exitX, exitY, 0);

      const delta = new THREE.Vector3().subVectors(exitLocal, entryLocal);
      const internalLen = delta.length();
      const internalAngle = Math.atan2(delta.y, delta.x);
      const beamColor = getRayDisplayColor(ray, isDarkRef.current);
      const internalMat = createBeamMaterial(
        beamColor,
        isDarkRef.current ? "#ffffff" : beamColor,
        0.38,
        index * 0.7,
        1.0,
        !isDarkRef.current
      );
      shaderUniformsTime.push(internalMat.uniforms.uTime);
      disposables.push(internalMat);

      const internalMesh = new THREE.Mesh(internalBeamGeo, internalMat);
      internalMesh.scale.set(internalLen, 1, 1);
      internalMesh.position.set(
        (entryLocal.x + exitLocal.x) * 0.5,
        (entryLocal.y + exitLocal.y) * 0.5,
        0.03
      );
      internalMesh.rotation.z = internalAngle;
      internalMesh.renderOrder = 4;
      assembly.add(internalMesh);

      const initialAngle = getDispersionAngle(index, PRISM_RAYS.length, 0.36);
      const beamGroup = new THREE.Group();
      beamGroup.position.set(exitLocal.x, exitLocal.y, 0.02);
      beamGroup.rotation.z = -initialAngle;
      assembly.add(beamGroup);

      const outMat = createBeamMaterial(
        beamColor,
        isDarkRef.current ? "#ffffff" : beamColor,
        0.72,
        1.2 + index * 0.65,
        1.0,
        !isDarkRef.current
      );
      shaderUniformsTime.push(outMat.uniforms.uTime);
      disposables.push(outMat);

      const outMesh = new THREE.Mesh(outBeamGeo, outMat);
      outMesh.position.set(outBeamLen * 0.5, 0, 0);
      outMesh.renderOrder = 5;
      beamGroup.add(outMesh);

      const hitMesh = new THREE.Mesh(outRayHitGeo, hitInvisibleMat);
      hitMesh.position.set(outBeamLen * 0.5, 0, 0);
      hitMesh.userData = { rayId: ray.id };
      beamGroup.add(hitMesh);

      return {
        ray,
        index,
        t,
        exitLocal,
        currentAngle: initialAngle,
        internalMesh,
        internalMat,
        beamGroup,
        outMesh,
        outMat,
        hitMesh,
        worldExit: new THREE.Vector3(),
        worldFar: new THREE.Vector3(),
        smoothBoost: 0,
      };
    });

    // Animated THREE.Points photon stream
    const photonSeeds = buildPhotonSeeds();
    const photonPositions = new Float32Array(TOTAL_PHOTON_COUNT * 3);
    const photonColors = new Float32Array(TOTAL_PHOTON_COUNT * 3);
    const photonSizes = new Float32Array(TOTAL_PHOTON_COUNT);
    const photonAlphas = new Float32Array(TOTAL_PHOTON_COUNT);

    const photonGeo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(photonPositions, 3);
    const colAttr = new THREE.BufferAttribute(photonColors, 3);
    const sizeAttr = new THREE.BufferAttribute(photonSizes, 1);
    const alphaAttr = new THREE.BufferAttribute(photonAlphas, 1);
    photonGeo.setAttribute("position", posAttr);
    photonGeo.setAttribute("aColor", colAttr);
    photonGeo.setAttribute("aSize", sizeAttr);
    photonGeo.setAttribute("aAlpha", alphaAttr);
    disposables.push(photonGeo);

    const photonMat = new THREE.ShaderMaterial({
      vertexShader: PHOTON_VERTEX_SHADER,
      fragmentShader: PHOTON_FRAGMENT_SHADER,
      uniforms: {
        uPixelRatio: { value: dpr },
        uGlobalOpacity: { value: 0.92 },
        uCoreTint: { value: new THREE.Color("#ffffff") },
        uIsLight: { value: isDarkRef.current ? 0 : 1 },
      },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: isDarkRef.current ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    disposables.push(photonMat);

    const photonPoints = new THREE.Points(photonGeo, photonMat);
    photonPoints.renderOrder = 7;
    photonPoints.frustumCulled = false;
    assembly.add(photonPoints);

    const syncPhotonPalette = (dark: boolean) => {
      const incidentColor = new THREE.Color(dark ? "#ffffff" : "#4f46e5");
      const sparkleColor = new THREE.Color(dark ? "#e0f2fe" : "#6366f1");
      const rayPalette = PRISM_RAYS.map(
        (ray) => new THREE.Color(getRayDisplayColor(ray, dark))
      );

      for (let i = 0; i < photonSeeds.length; i++) {
        const seed = photonSeeds[i];
        const c =
          seed.kind === "incident"
            ? incidentColor
            : seed.kind === "sparkle"
              ? sparkleColor
              : rayPalette[seed.rayIndex];
        photonColors[i * 3] = c.r;
        photonColors[i * 3 + 1] = c.g;
        photonColors[i * 3 + 2] = c.b;
      }
      colAttr.needsUpdate = true;
    };

    let rafId: number | null = null;
    let isInViewport = true;
    let activeElapsedMs = 0;
    let photonClockSec = 0;
    let lastTickMs = performance.now();
    let lastRenderedMs = 0;
    const frameIntervalMs = 1000 / (isCoarsePointer ? 30 : 45);
    let hasRevealed = false;
    let entryIntensitySmooth = 0;
    let scrollSmooth = 0;

    const applyThemeToScene = (dark: boolean) => {
      const isLight = !dark;

      for (const mat of [backGlassMat, frontGlassMat]) {
        mat.uniforms.uIsLight.value = isLight ? 1 : 0;
        if (dark) {
          mat.uniforms.uBaseTint.value.set("#14243e");
          mat.uniforms.uRimCool.value.set("#7dd3fc");
          mat.uniforms.uRimWarm.value.set("#fde68a");
          mat.uniforms.uKeySpecColor.value.set("#ffffff");
        } else {
          mat.uniforms.uBaseTint.value.set("#dbeafe");
          mat.uniforms.uRimCool.value.set("#4f46e5");
          mat.uniforms.uRimWarm.value.set("#0284c7");
          mat.uniforms.uKeySpecColor.value.set("#312e81");
        }
      }

      if (dark) {
        edgesMat.color.setHex(0xe2e8f0);
        innerEdgesMat.color.setHex(0x7dd3fc);
        innerEdgesMat.blending = THREE.AdditiveBlending;

        incidentMat.uniforms.uColor.value.set("#ffffff");
        incidentMat.uniforms.uRimColor.value.set("#bae6fd");
        incidentMat.uniforms.uIsLight.value = 0;
        incidentMat.blending = THREE.AdditiveBlending;

        entryFlareMat.uniforms.uColor.value.set("#bae6fd");
        entryFlareMat.uniforms.uCoreColor.value.set("#ffffff");
        entryFlareMat.blending = THREE.AdditiveBlending;

        photonMat.uniforms.uCoreTint.value.set("#ffffff");
        photonMat.uniforms.uIsLight.value = 0;
        photonMat.blending = THREE.AdditiveBlending;
      } else {
        edgesMat.color.setHex(0x334155);
        innerEdgesMat.color.setHex(0x4f46e5);
        innerEdgesMat.blending = THREE.NormalBlending;

        incidentMat.uniforms.uColor.value.set("#475569");
        incidentMat.uniforms.uRimColor.value.set("#6366f1");
        incidentMat.uniforms.uIsLight.value = 1;
        incidentMat.blending = THREE.NormalBlending;

        entryFlareMat.uniforms.uColor.value.set("#6366f1");
        entryFlareMat.uniforms.uCoreColor.value.set("#334155");
        entryFlareMat.blending = THREE.NormalBlending;

        photonMat.uniforms.uCoreTint.value.set("#4f46e5");
        photonMat.uniforms.uIsLight.value = 1;
        photonMat.blending = THREE.NormalBlending;
      }

      innerEdgesMat.needsUpdate = true;
      incidentMat.needsUpdate = true;
      entryFlareMat.needsUpdate = true;
      photonMat.needsUpdate = true;

      for (const node of rayNodes) {
        const c = getRayDisplayColor(node.ray, dark);
        const rim = dark ? "#ffffff" : c;
        node.internalMat.uniforms.uColor.value.set(c);
        node.internalMat.uniforms.uRimColor.value.set(rim);
        node.internalMat.uniforms.uIsLight.value = isLight ? 1 : 0;
        node.internalMat.blending = isLight
          ? THREE.NormalBlending
          : THREE.AdditiveBlending;
        node.internalMat.needsUpdate = true;

        node.outMat.uniforms.uColor.value.set(c);
        node.outMat.uniforms.uRimColor.value.set(rim);
        node.outMat.uniforms.uIsLight.value = isLight ? 1 : 0;
        node.outMat.blending = isLight
          ? THREE.NormalBlending
          : THREE.AdditiveBlending;
        node.outMat.needsUpdate = true;
      }

      syncPhotonPalette(dark);

      if (rafId === null) {
        renderer.render(scene, camera);
      }
    };

    applyThemeToScene(isDarkRef.current);
    applyThemeRef.current = applyThemeToScene;

    let viewWidth = host.clientWidth || window.innerWidth;
    let viewHeight = host.clientHeight || window.innerHeight;
    let placement: PlacementResult = {
      assemblyX: 1.8,
      assemblyY: 0.35,
      prismScale: 0.9,
      prismCenterPxX: viewWidth * 0.68,
      prismCenterPxY: viewHeight * 0.43,
      prismRadiusPx: 72,
      padTop: 76,
      padBottom: viewHeight - 60,
      blockerRightPx: 0,
      isCompact: window.innerWidth < 1024,
      isSmall: window.innerWidth < 640,
      maxSpreadRad: 0.36,
    };

    let cachedBounds: HeroBounds = {
      copyRect: null,
      cardsRect: null,
      h1Rect: null,
    };
    let solvedRadialDists = PRISM_RAYS.map(() => 110);

    const prefersReducedMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const canHover = window.matchMedia?.("(hover: hover)").matches ?? false;

    const pointerTarget = { x: 0, y: 0 };
    const pointerSmooth = { x: 0, y: 0 };
    const raycaster = new THREE.Raycaster();
    const scratchNdc = new THREE.Vector2();
    const scratchProj = new THREE.Vector3();
    const scratchScreenPt: ScreenPoint = { x: 0, y: 0 };

    const screenSnapshot: ScreenGeometrySnapshot = {
      prismCx: 0,
      prismCy: 0,
      prismR: 48,
      incidentStart: { x: 0, y: 0 },
      entryPt: { x: 0, y: 0 },
      rayExits: PRISM_RAYS.map(() => ({ x: 0, y: 0 })),
      rayFars: PRISM_RAYS.map(() => ({ x: 0, y: 0 })),
    };

    const prismCornerOffsets = [
      new THREE.Vector3(0, topY, -extrudeDepth * 0.5),
      new THREE.Vector3(0, topY, extrudeDepth * 0.5),
      new THREE.Vector3(halfW, botY, -extrudeDepth * 0.5),
      new THREE.Vector3(halfW, botY, extrudeDepth * 0.5),
      new THREE.Vector3(-halfW, botY, -extrudeDepth * 0.5),
      new THREE.Vector3(-halfW, botY, extrudeDepth * 0.5),
    ];

    const entryHitTargets: THREE.Object3D[] = [
      frontPrismMesh,
      prismHitMesh,
      incidentHitMesh,
      entryFlare,
    ];
    const rayHitTargets: THREE.Object3D[] = rayNodes.map((n) => n.hitMesh);

    const projectWorldToScreen = (
      worldPos: THREE.Vector3,
      out: ScreenPoint
    ): void => {
      scratchProj.copy(worldPos).project(camera);
      out.x = (scratchProj.x * 0.5 + 0.5) * viewWidth;
      out.y = (-scratchProj.y * 0.5 + 0.5) * viewHeight;
    };

    // Build exact 3D-projected screen-space ray bases for all 7 beams
    const buildRayScreenBases = (): {
      prismCx: number;
      prismCy: number;
      prismR: number;
      bases: RayScreenBasis[];
    } => {
      assembly.updateMatrixWorld(true);
      prismRig.updateMatrixWorld(true);

      scratchProj.set(0, 0, 0).applyMatrix4(prismRig.matrixWorld);
      projectWorldToScreen(scratchProj, scratchScreenPt);
      const prismCx = scratchScreenPt.x;
      const prismCy = scratchScreenPt.y;

      let maxCornerDist = 26;
      for (let c = 0; c < prismCornerOffsets.length; c++) {
        scratchProj
          .copy(prismCornerOffsets[c])
          .applyMatrix4(prismRig.matrixWorld)
          .project(camera);
        const cx = (scratchProj.x * 0.5 + 0.5) * viewWidth;
        const cy = (-scratchProj.y * 0.5 + 0.5) * viewHeight;
        maxCornerDist = Math.max(maxCornerDist, Math.hypot(cx - prismCx, cy - prismCy));
      }

      const prismR = maxCornerDist;
      screenSnapshot.prismCx = prismCx;
      screenSnapshot.prismCy = prismCy;
      screenSnapshot.prismR = prismR;

      scratchProj.copy(entryLocal).applyMatrix4(assembly.matrixWorld);
      projectWorldToScreen(scratchProj, screenSnapshot.entryPt);

      scratchProj
        .set(
          entryLocal.x - Math.cos(incidentAngle) * incidentLen,
          entryLocal.y - Math.sin(incidentAngle) * incidentLen,
          0.02
        )
        .applyMatrix4(assembly.matrixWorld);
      projectWorldToScreen(scratchProj, screenSnapshot.incidentStart);

      const bases: RayScreenBasis[] = new Array(rayNodes.length);

      for (let i = 0; i < rayNodes.length; i++) {
        const node = rayNodes[i];
        const linkEl = labelLinkRefs.current[i];

        node.worldExit
          .set(0, 0, 0)
          .applyMatrix4(node.beamGroup.matrixWorld);
        node.worldFar
          .set(outBeamLen * 0.85, 0, 0)
          .applyMatrix4(node.beamGroup.matrixWorld);

        node.worldExit.project(camera);
        node.worldFar.project(camera);

        const ex = (node.worldExit.x * 0.5 + 0.5) * viewWidth;
        const ey = (-node.worldExit.y * 0.5 + 0.5) * viewHeight;
        const fx = (node.worldFar.x * 0.5 + 0.5) * viewWidth;
        const fy = (-node.worldFar.y * 0.5 + 0.5) * viewHeight;

        screenSnapshot.rayExits[i].x = ex;
        screenSnapshot.rayExits[i].y = ey;
        screenSnapshot.rayFars[i].x = fx;
        screenSnapshot.rayFars[i].y = fy;

        const rdx = fx - ex;
        const rdy = fy - ey;
        const rLen = Math.max(1e-4, Math.hypot(rdx, rdy));
        const ux = rdx / rLen;
        const uy = rdy / rLen;
        const angle = Math.atan2(uy, ux);

        const rawW =
          labelWidthsRef.current[i] ||
          linkEl?.offsetWidth ||
          PRISM_RAYS[i].label.length * 7.8 + 18;
        const rawH =
          labelHeightsRef.current[i] ||
          linkEl?.offsetHeight ||
          (placement.isSmall ? 18 : 20);

        // Collision box includes 1.13x hover-pop scale + crisp clearance margin
        const pillW = rawW * 1.13 + 3;
        const pillH = rawH * 1.13 + 3;

        const basis: RayScreenBasis = {
          ex,
          ey,
          ux,
          uy,
          angle,
          pillW,
          pillH,
          dMin: 28,
          dMax: 160,
        };

        const [dMin, dMax] = computeRayDistanceBounds(
          basis,
          viewWidth,
          placement,
          prismR
        );
        basis.dMin = dMin;
        basis.dMax = dMax;
        bases[i] = basis;
      }

      return { prismCx, prismCy, prismR, bases };
    };

    // Project labels strictly collinear along each ray: O_i + unitDir_i * dist_i
    const projectLabels = (recomputeSolver: boolean) => {
      if (viewWidth === 0 || viewHeight === 0) return;

      const { prismCx, prismCy, prismR, bases } = buildRayScreenBases();

      if (recomputeSolver) {
        solvedRadialDists = solveCollinearRadialDistances(
          bases,
          cachedBounds,
          prismCx,
          prismCy,
          prismR,
          placement.isCompact
        );
      }

      for (let i = 0; i < bases.length; i++) {
        const b = bases[i];
        const wrapEl = labelWrapRefs.current[i];
        if (!wrapEl) continue;

        const dist = THREE.MathUtils.clamp(solvedRadialDists[i], b.dMin, b.dMax);
        const ax = b.ex + b.ux * dist;
        const ay = b.ey + b.uy * dist;

        // Centered squarely along the ray centerline with exact rayAngle rotation
        wrapEl.style.transform = `translate3d(${ax.toFixed(2)}px, ${ay.toFixed(
          2
        )}px, 0) rotate(${b.angle.toFixed(5)}rad) translateY(-50%)`;
      }
    };

    const updateLayout = () => {
      viewWidth = host.clientWidth || window.innerWidth;
      viewHeight = host.clientHeight || window.innerHeight;
      if (viewWidth === 0 || viewHeight === 0) return;

      const cssWidth = window.innerWidth;
      const currentDpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      renderer.setPixelRatio(currentDpr);
      renderer.setSize(viewWidth, viewHeight, false);
      photonMat.uniforms.uPixelRatio.value = currentDpr;

      camera.aspect = viewWidth / viewHeight;
      camera.updateProjectionMatrix();

      const vFovRad = THREE.MathUtils.degToRad(camera.fov);
      const visH = 2 * Math.tan(vFovRad / 2) * camera.position.z;
      const visW = visH * camera.aspect;

      cachedBounds = queryHeroBounds(host);
      placement = computePlacement(
        viewWidth,
        viewHeight,
        cssWidth,
        visW,
        visH,
        cachedBounds
      );

      assembly.position.set(placement.assemblyX, placement.assemblyY, 0);
      assembly.scale.setScalar(placement.prismScale);

      for (let i = 0; i < rayNodes.length; i++) {
        const node = rayNodes[i];
        const exitY = THREE.MathUtils.lerp(0.52, -0.3, node.t);
        const exitX = (halfW * (topY - exitY)) / 1.5;
        node.exitLocal.set(exitX, exitY, 0);

        const dx = exitX - entryLocal.x;
        const dy = exitY - entryLocal.y;
        node.internalMesh.scale.set(Math.hypot(dx, dy), 1, 1);
        node.internalMesh.position.set(
          (entryLocal.x + exitX) * 0.5,
          (entryLocal.y + exitY) * 0.5,
          0.03
        );
        node.internalMesh.rotation.z = Math.atan2(dy, dx);

        node.currentAngle = getDispersionAngle(
          i,
          PRISM_RAYS.length,
          placement.maxSpreadRad
        );
        node.beamGroup.position.set(exitX, exitY, 0.02);
        node.beamGroup.rotation.z = -node.currentAngle;
      }

      if (prefersReducedMotion || rafId === null) {
        prismRig.rotation.set(0.24, -0.34, 0.03);
        renderer.render(scene, camera);
        projectLabels(true);
      } else {
        projectLabels(true);
      }
    };

    relayoutRef.current = updateLayout;

    const resolveHoverFromClient = (
      clientX: number,
      clientY: number,
      target: EventTarget | null
    ): HoverState => {
      if (labelHoverRef.current) {
        return labelHoverRef.current;
      }

      const targetEl = target instanceof Element ? target : null;
      const prismLabelEl = targetEl?.closest("[data-prism-label]");
      if (prismLabelEl instanceof HTMLElement && prismLabelEl.dataset.prismLabel) {
        return prismLabelEl.dataset.prismLabel;
      }

      if (
        targetEl?.closest('a, button, [role="button"], [data-hero-cards], nav')
      ) {
        return "none";
      }

      const rect = host.getBoundingClientRect();
      if (
        rect.width <= 0 ||
        rect.height <= 0 ||
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        return "none";
      }

      const localX = clientX - rect.left;
      const localY = clientY - rect.top;

      scratchNdc.set(
        (localX / rect.width) * 2 - 1,
        -(localY / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(scratchNdc, camera);

      const entryHits = raycaster.intersectObjects(entryHitTargets, false);
      if (entryHits.length > 0) {
        return "entry";
      }

      const rayHits = raycaster.intersectObjects(rayHitTargets, false);
      if (rayHits.length > 0) {
        const hitRayId = rayHits[0].object.userData?.rayId;
        if (typeof hitRayId === "string") {
          return hitRayId;
        }
      }

      const prismDist = Math.hypot(
        localX - screenSnapshot.prismCx,
        localY - screenSnapshot.prismCy
      );
      if (prismDist <= Math.max(28, screenSnapshot.prismR * 1.15)) {
        return "entry";
      }

      const incidentDistSq = pointToSegmentDistanceSq(
        localX,
        localY,
        screenSnapshot.incidentStart.x,
        screenSnapshot.incidentStart.y,
        screenSnapshot.entryPt.x,
        screenSnapshot.entryPt.y
      );
      if (incidentDistSq <= 24 * 24) {
        return "entry";
      }

      let bestRayIndex = -1;
      let bestDistSq = 22 * 22;
      for (let i = 0; i < rayNodes.length; i++) {
        const exitPt = screenSnapshot.rayExits[i];
        if (localX < exitPt.x - 10) continue;
        const farPt = screenSnapshot.rayFars[i];
        const distSq = pointToSegmentDistanceSq(
          localX,
          localY,
          exitPt.x,
          exitPt.y,
          farPt.x,
          farPt.y
        );
        if (distSq < bestDistSq) {
          bestDistSq = distSq;
          bestRayIndex = i;
        }
      }

      return bestRayIndex >= 0 ? PRISM_RAYS[bestRayIndex].id : "none";
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;

      if (canHover) {
        const nx = (event.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        const ny = (event.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
        pointerTarget.x = THREE.MathUtils.clamp(nx, -1, 1);
        pointerTarget.y = THREE.MathUtils.clamp(ny, -1, 1);
      }

      const detected = resolveHoverFromClient(
        event.clientX,
        event.clientY,
        event.target
      );
      commitHoverState(detected);
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (event.pointerType !== "touch" && event.pointerType !== "pen") return;

      const targetEl = event.target instanceof Element ? event.target : null;
      if (targetEl?.closest("[data-prism-label]")) {
        return;
      }
      if (
        targetEl?.closest('a, button, [role="button"], [data-hero-cards], nav')
      ) {
        touchLockedHoverRef.current = "none";
        commitHoverState("none");
        return;
      }

      const detected = resolveHoverFromClient(
        event.clientX,
        event.clientY,
        event.target
      );
      if (detected === "none" || detected === touchLockedHoverRef.current) {
        touchLockedHoverRef.current = "none";
        commitHoverState("none");
      } else {
        touchLockedHoverRef.current = detected;
        commitHoverState(detected);
      }
    };

    const handlePointerLeave = () => {
      if (touchLockedHoverRef.current !== "none") return;
      pointerTarget.x = 0;
      pointerTarget.y = 0;
      if (!labelHoverRef.current) {
        commitHoverState("none");
      }
    };

    const updatePhotons = (
      dtSec: number,
      elapsedSec: number,
      activeHover: HoverState
    ) => {
      const dark = isDarkRef.current;
      const isEntryHover = activeHover === "entry";
      const hasRayHover = activeHover !== "none" && !isEntryHover;

      const speedMult = 1.0 + entryIntensitySmooth * 1.55;
      photonClockSec += dtSec * speedMult;

      const incDirX = Math.cos(incidentAngle);
      const incDirY = Math.sin(incidentAngle);
      const incPerpX = -incDirY;
      const incPerpY = incDirX;

      const levY = prismRig.position.y;

      for (let i = 0; i < photonSeeds.length; i++) {
        const seed = photonSeeds[i];
        const i3 = i * 3;

        if (seed.kind === "incident") {
          const s = (seed.phase + photonClockSec * seed.speed) % 1;
          const distBack = (1 - s) * (incidentLen * 0.62);
          const taper = 1 - s * 0.78;
          const wave = Math.sin(elapsedSec * 2.4 + seed.phase * 18) * 0.015;
          const lat = seed.lateral * taper + wave;

          photonPositions[i3] = entryLocal.x - incDirX * distBack + incPerpX * lat;
          photonPositions[i3 + 1] =
            entryLocal.y + levY * 0.65 - incDirY * distBack + incPerpY * lat;
          photonPositions[i3 + 2] = 0.05;

          const edgeFade = Math.sin(s * Math.PI);
          const boost = 1 + entryIntensitySmooth * 0.9;
          photonSizes[i] = seed.baseSize * (1 + entryIntensitySmooth * 0.55);
          photonAlphas[i] =
            edgeFade * (dark ? 0.85 : 0.78) * boost * (hasRayHover ? 0.65 : 1);
        } else if (seed.kind === "sparkle") {
          const theta =
            seed.angleOffset + elapsedSec * seed.speed * (1 + entryIntensitySmooth);
          const pulse =
            0.55 + 0.45 * Math.sin(elapsedSec * 3.8 + seed.phase * 14);
          const rad = seed.radius * (1 + entryIntensitySmooth * 0.95);

          photonPositions[i3] = entryLocal.x + Math.cos(theta) * rad;
          photonPositions[i3 + 1] = entryLocal.y + levY + Math.sin(theta) * rad;
          photonPositions[i3 + 2] = 0.09;

          photonSizes[i] = seed.baseSize * (1 + entryIntensitySmooth * 0.85);
          photonAlphas[i] =
            pulse * (dark ? 0.72 : 0.68) * (1 + entryIntensitySmooth * 0.85);
        } else {
          const node = rayNodes[seed.rayIndex];
          const isThisHovered = activeHover === node.ray.id;
          const raySpeed = isThisHovered ? 1.75 : isEntryHover ? 1.5 : 1.0;
          const s = (seed.phase + photonClockSec * seed.speed * raySpeed) % 1;
          const angle = node.beamGroup.rotation.z;
          const dirX = Math.cos(angle);
          const dirY = Math.sin(angle);
          const perpX = -dirY;
          const perpY = dirX;

          const travel = s * (outBeamLen * 0.86);
          const ripple =
            Math.sin(elapsedSec * 2.8 + seed.angleOffset + s * 9.0) * 0.024;
          const lat = seed.lateral * (0.5 + s * 0.8) + ripple;

          photonPositions[i3] = node.exitLocal.x + dirX * travel + perpX * lat;
          photonPositions[i3 + 1] =
            node.exitLocal.y + levY * 0.45 + dirY * travel + perpY * lat;
          photonPositions[i3 + 2] = 0.06;

          const fadeIn = Math.min(1, s / 0.08);
          const fadeOut = Math.pow(Math.max(0, 1 - s), 0.78);
          const rayDim = hasRayHover && !isThisHovered ? 0.34 : 1.0;
          const rayFlare = isThisHovered ? 1.55 : isEntryHover ? 1.35 : 1.0;

          photonSizes[i] = seed.baseSize * rayFlare;
          photonAlphas[i] =
            fadeIn * fadeOut * (dark ? 0.88 : 0.82) * rayDim * rayFlare;
        }
      }

      posAttr.needsUpdate = true;
      sizeAttr.needsUpdate = true;
      alphaAttr.needsUpdate = true;
    };

    const renderFrame = (now: number) => {
      if (lastRenderedMs && now - lastRenderedMs < frameIntervalMs) {
        rafId = window.requestAnimationFrame(renderFrame);
        return;
      }
      lastRenderedMs = now;
      const dt = Math.min(now - lastTickMs, 64);
      const dtSec = dt * 0.001;
      lastTickMs = now;
      activeElapsedMs += dt;
      const elapsedSec = activeElapsedMs * 0.001;

      const activeHover = labelHoverRef.current ?? hoverStateRef.current;
      const isEntryHover = activeHover === "entry";
      const hasRayHover = activeHover !== "none" && !isEntryHover;
      const dark = isDarkRef.current;

      const lerpRate = Math.min(1, dtSec * 8.5);
      entryIntensitySmooth +=
        ((isEntryHover ? 1 : 0) - entryIntensitySmooth) * lerpRate;

      const scrollTarget = THREE.MathUtils.clamp(
        window.scrollY / Math.max(1, viewHeight),
        0,
        1.5
      );
      scrollSmooth += (scrollTarget - scrollSmooth) * 0.08;

      if (!prefersReducedMotion) {
        pointerSmooth.x += (pointerTarget.x - pointerSmooth.x) * 0.06;
        pointerSmooth.y += (pointerTarget.y - pointerSmooth.y) * 0.06;

        const rotX =
          0.24 +
          Math.sin(elapsedSec * 0.72) * 0.14 +
          Math.cos(elapsedSec * 0.37) * 0.05 +
          pointerSmooth.y * 0.14 +
          scrollSmooth * 0.18;
        const rotY =
          -0.34 +
          Math.cos(elapsedSec * 0.54) * 0.21 +
          Math.sin(elapsedSec * 0.29) * 0.07 +
          pointerSmooth.x * 0.2 +
          scrollSmooth * 0.26;
        const rotZ =
          0.03 + Math.sin(elapsedSec * 0.43) * 0.05 - pointerSmooth.x * 0.04;

        prismRig.rotation.set(rotX, rotY, rotZ);
        prismRig.position.y =
          Math.sin(elapsedSec * 1.05) * 0.06 +
          Math.cos(elapsedSec * 0.63) * 0.024;

        assembly.position.x = placement.assemblyX + pointerSmooth.x * 0.06;
        assembly.position.y =
          placement.assemblyY +
          scrollSmooth * 0.22 -
          pointerSmooth.y * 0.04;

        const breath = Math.sin(elapsedSec * 0.75);
        for (let i = 0; i < rayNodes.length; i++) {
          const node = rayNodes[i];
          const micro = pointerSmooth.y * 0.018 + breath * 0.006;
          node.beamGroup.rotation.z =
            -node.currentAngle + micro * (0.4 + i * 0.08);
        }

        for (let i = 0; i < shaderUniformsTime.length; i++) {
          shaderUniformsTime[i].value = elapsedSec;
        }
      } else {
        prismRig.rotation.set(0.24, -0.34, 0.03);
        prismRig.position.y = 0;
        assembly.position.set(placement.assemblyX, placement.assemblyY, 0);
      }

      // Modulate crystal surge, caustic flare & beams smoothly on hover
      backGlassMat.uniforms.uSurge.value = entryIntensitySmooth;
      frontGlassMat.uniforms.uSurge.value = entryIntensitySmooth;

      incidentMat.uniforms.uSurge.value = entryIntensitySmooth;
      incidentMat.uniforms.uOpacity.value = dark
        ? 0.92 + entryIntensitySmooth * 0.55 - (hasRayHover ? 0.14 : 0)
        : 0.74 + entryIntensitySmooth * 0.48 - (hasRayHover ? 0.12 : 0);

      entryFlare.position.y = entryLocal.y + prismRig.position.y * 0.85;
      entryFlare.scale.setScalar(1 + entryIntensitySmooth * 0.55);
      entryFlareMat.uniforms.uOpacity.value = dark
        ? 0.76 + entryIntensitySmooth * 0.72
        : 0.56 + entryIntensitySmooth * 0.58;

      edgesMat.opacity = (dark ? 0.48 : 0.46) + entryIntensitySmooth * 0.36;
      innerEdgesMat.opacity = (dark ? 0.28 : 0.25) + entryIntensitySmooth * 0.42;

      for (let i = 0; i < rayNodes.length; i++) {
        const node = rayNodes[i];
        const isThisHovered = activeHover === node.ray.id;
        const targetBoost = isThisHovered ? 1 : isEntryHover ? 0.78 : 0;
        node.smoothBoost += (targetBoost - node.smoothBoost) * lerpRate;

        const dimFactor = hasRayHover && !isThisHovered ? 0.36 : 1.0;
        const baseOutOpacity = dark ? 0.68 : 0.78;
        const baseIntOpacity = dark ? 0.36 : 0.46;

        node.outMat.uniforms.uSurge.value = node.smoothBoost;
        node.outMat.uniforms.uOpacity.value =
          (baseOutOpacity + node.smoothBoost * 0.62) * dimFactor;

        node.internalMat.uniforms.uSurge.value = node.smoothBoost;
        node.internalMat.uniforms.uOpacity.value =
          (baseIntOpacity + node.smoothBoost * 0.58) * dimFactor;
      }

      updatePhotons(dtSec, elapsedSec, activeHover);

      renderer.render(scene, camera);
      projectLabels(false);

      if (!hasRevealed) {
        hasRevealed = true;
        setSceneReady(true);
        setLabelsReady(true);
      }

      if (!prefersReducedMotion && !document.hidden && isInViewport) {
        rafId = window.requestAnimationFrame(renderFrame);
      } else {
        rafId = null;
      }
    };

    const syncLoopState = () => {
      const shouldRun = !prefersReducedMotion && !document.hidden && isInViewport;
      if (shouldRun && rafId === null) {
        lastTickMs = performance.now();
        lastRenderedMs = 0;
        rafId = window.requestAnimationFrame(renderFrame);
      } else if (!shouldRun && rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const handleVisibilityChange = () => {
      syncLoopState();
    };

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        isInViewport = entry.isIntersecting;
        syncLoopState();
      },
      { threshold: 0.01, rootMargin: "80px 0px" }
    );
    intersectionObserver.observe(host);

    const resizeObserver = new ResizeObserver(updateLayout);
    resizeObserver.observe(host);
    const copyEl = document.querySelector("[data-hero-copy]");
    const cardsEl = document.querySelector("[data-hero-cards]");
    if (copyEl) resizeObserver.observe(copyEl);
    if (cardsEl) resizeObserver.observe(cardsEl);

    labelLeaveHoverRef.current = (clientX, clientY, related) => {
      commitHoverState(resolveHoverFromClient(clientX, clientY, related));
    };

    let introSettleTimerA = 0;
    let introSettleTimerB = 0;
    const handleIntroDone = () => {
      window.requestAnimationFrame(updateLayout);
      introSettleTimerA = window.setTimeout(updateLayout, 350);
      introSettleTimerB = window.setTimeout(updateLayout, 1050);
    };

    measureLabelDimensions();
    updateLayout();

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerdown", handlePointerDown, { passive: true });
    window.addEventListener("pointerleave", handlePointerLeave);
    window.addEventListener("blur", handlePointerLeave);
    window.addEventListener("portfolio:intro-done", handleIntroDone);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    // Kick off initial render even if reduced motion is active
    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      applyThemeRef.current = null;
      relayoutRef.current = null;
      labelLeaveHoverRef.current = null;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (introSettleTimerA) window.clearTimeout(introSettleTimerA);
      if (introSettleTimerB) window.clearTimeout(introSettleTimerB);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("pointerleave", handlePointerLeave);
      window.removeEventListener("blur", handlePointerLeave);
      window.removeEventListener("portfolio:intro-done", handleIntroDone);
      intersectionObserver.disconnect();
      resizeObserver.disconnect();
      for (const item of disposables) {
        item.dispose();
      }
      renderer.dispose();
      if (canvas.parentElement === host) {
        host.removeChild(canvas);
      }
    };
  }, [commitHoverState, measureLabelDimensions]);

  useEffect(() => {
    const onResize = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    };
    const initTimer = window.setTimeout(onResize, 0);
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      window.clearTimeout(initTimer);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  const isEntryPop = hoverState === "entry";
  const hasSpecificHover = hoverState !== "none" && !isEntryPop;

  return (
    <div
      className={`pointer-events-none absolute inset-0 transition-opacity duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        sceneReady ? "opacity-100" : "opacity-0"
      }`}
    >
      <div
        ref={hostRef}
        className="pointer-events-none relative z-0 h-full w-full overflow-hidden"
      >
        {webglFallback ? (
          <CssPrismFallback
            viewport={viewport}
            isDark={isDark}
            hoverState={hoverState}
            onHoverChange={commitHoverState}
          />
        ) : null}
      </div>

      {/* Interactive collinear ray-locked 7 spectral ray labels */}
      <div
        aria-label="Spectral portfolio highlights"
        className="pointer-events-none absolute inset-0 z-20 overflow-hidden transition-opacity duration-300"
      >
        {PRISM_RAYS.map((ray, index) => {
          const rayColor = getRayDisplayColor(ray, isDark);
          const labelInkColor = getRayLabelColor(ray, isDark);
          const isThisPop = hoverState === ray.id;
          const isPopped = isThisPop || isEntryPop;
          const isDimmed = hasSpecificHover && !isThisPop;

          const fallbackTransform = webglFallback
            ? computeFallbackLabelTransform(
                index,
                viewport.width,
                viewport.height
              )
            : undefined;

          const pillBg = isPopped
            ? isDark
              ? "rgba(8, 10, 18, 0.90)"
              : "rgba(255, 255, 255, 0.95)"
            : isDark
              ? "rgba(6, 6, 10, 0.66)"
              : "rgba(245, 247, 252, 0.84)";

          const pillBorder = isPopped
            ? labelInkColor
            : isDark
              ? `${rayColor}38`
              : `${labelInkColor}28`;

          const pillStyle: CSSProperties = {
            color: labelInkColor,
            backgroundColor: pillBg,
            borderColor: pillBorder,
            boxShadow: isPopped
              ? isDark
                ? `0 0 22px ${rayColor}70, 0 6px 18px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.22)`
                : `0 8px 20px -6px ${rayColor}55, 0 0 14px ${rayColor}36, inset 0 1px 0 rgba(255,255,255,0.95)`
              : "none",
            textShadow: isDark
              ? `0 0 ${isPopped ? 14 : 9}px ${rayColor}`
              : "none",
            opacity: !labelsReady
              ? 0
              : isPopped
                ? 1
                : isDimmed
                  ? 0.38
                  : isDark
                    ? 0.92
                    : 0.98,
            transform: isThisPop
              ? "scale(1.16)"
              : isEntryPop
                ? "scale(1.1)"
                : "scale(1)",
          };

          return (
            <div
              key={ray.id}
              ref={(el) => {
                labelWrapRefs.current[index] = el;
              }}
              className="pointer-events-none absolute left-0 top-0 origin-top-left"
              style={{
                transform: fallbackTransform,
              }}
            >
              <a
                ref={(el) => {
                  labelLinkRefs.current[index] = el;
                }}
                href={ray.href}
                data-prism-label={ray.id}
                aria-label={`${ray.label} — Jump to ${ray.href.slice(1)} section`}
                onClick={(event) => {
                  smoothScrollToHash(event, ray.href);
                  commitHoverState(ray.id);
                }}
                onPointerEnter={() => {
                  labelHoverRef.current = ray.id;
                  commitHoverState(ray.id);
                }}
                onPointerLeave={(event) => {
                  if (labelHoverRef.current === ray.id) {
                    labelHoverRef.current = null;
                  }
                  if (labelLeaveHoverRef.current) {
                    labelLeaveHoverRef.current(
                      event.clientX,
                      event.clientY,
                      event.relatedTarget
                    );
                  } else {
                    commitHoverState("none");
                  }
                }}
                onFocus={() => {
                  labelHoverRef.current = ray.id;
                  commitHoverState(ray.id);
                }}
                onBlur={() => {
                  if (labelHoverRef.current === ray.id) {
                    labelHoverRef.current = null;
                  }
                  commitHoverState("none");
                }}
                className="pointer-events-auto inline-flex origin-left items-center whitespace-nowrap rounded-full border px-1.5 py-px font-mono text-[8.5px] font-medium uppercase tracking-[0.09em] transition-[transform,opacity,background-color,border-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:outline-offset-2 sm:px-2 sm:py-0.5 sm:text-[9px] sm:tracking-[0.12em] xl:px-2.5 xl:text-[10px] xl:tracking-[0.18em]"
                style={pillStyle}
              >
                {ray.label}
              </a>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function computeFallbackLabelTransform(
  index: number,
  width: number,
  height: number
): string {
  const isCompact = width < 1024;
  const isSmall = width < 640;
  const originX = isCompact ? width * (isSmall ? 0.18 : 0.22) : width * 0.68;
  const originY = isCompact ? height * 0.19 : height * 0.44;
  const angle = getDispersionAngle(index, PRISM_RAYS.length, 0.36);
  const rayOriginY = originY + (index - 3) * 3.5;
  const staggerDist = isSmall
    ? index % 2 === 0
      ? 48
      : 128
    : isCompact
      ? index % 2 === 0
        ? 64
        : 156
      : index % 2 === 0
        ? 84
        : 184;

  const ax = originX + Math.cos(angle) * staggerDist;
  const ay = rayOriginY + Math.sin(angle) * staggerDist;

  return `translate3d(${ax.toFixed(2)}px, ${ay.toFixed(
    2
  )}px, 0) rotate(${angle.toFixed(5)}rad) translateY(-50%)`;
}

function CssPrismFallback({
  viewport,
  isDark,
  hoverState,
  onHoverChange,
}: {
  viewport: ViewportSize;
  isDark: boolean;
  hoverState: HoverState;
  onHoverChange: (next: HoverState) => void;
}) {
  const isCompact = viewport.width < 1024;
  const isSmall = viewport.width < 640;
  const prismLeft = isCompact ? (isSmall ? "18%" : "22%") : "68%";
  const prismTop = isCompact ? "19%" : "44%";
  const isEntry = hoverState === "entry";
  const hasSpecific = hoverState !== "none" && !isEntry;

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <div
        onPointerEnter={() => onHoverChange("entry")}
        onPointerLeave={() => onHoverChange("none")}
        onClick={() => onHoverChange(isEntry ? "none" : "entry")}
        className="pointer-events-auto absolute origin-right cursor-pointer transition-all duration-300"
        style={{
          right: isCompact ? (isSmall ? "82%" : "78%") : "32%",
          top: prismTop,
          width: isCompact ? "22%" : "68%",
          height: isEntry ? "4px" : "2.5px",
          background: isDark
            ? "linear-gradient(90deg, transparent, rgba(255,255,255,0.75) 55%, #ffffff)"
            : "linear-gradient(90deg, transparent, rgba(99,102,241,0.72) 55%, #475569)",
          boxShadow: isDark
            ? `0 0 ${isEntry ? 26 : 16}px rgba(255,255,255,0.85)`
            : `0 0 ${isEntry ? 20 : 12}px rgba(99,102,241,0.45)`,
          transform: "translateY(-50%) rotate(-3deg)",
        }}
      />

      {PRISM_RAYS.map((ray, index) => {
        const angle = getDispersionAngle(index, PRISM_RAYS.length, 0.36);
        const offsetY = (index - 3) * 3.5;
        const color = getRayDisplayColor(ray, isDark);
        const isThis = hoverState === ray.id;
        const opacity =
          isThis || isEntry ? 1 : hasSpecific ? 0.32 : isDark ? 0.8 : 0.85;

        return (
          <div
            key={ray.id}
            onPointerEnter={() => onHoverChange(ray.id)}
            onPointerLeave={() => onHoverChange("none")}
            className="pointer-events-auto absolute origin-left cursor-pointer transition-all duration-300"
            style={{
              left: prismLeft,
              top: `calc(${prismTop} + ${offsetY}px)`,
              width: isCompact ? "76%" : "34%",
              height: isThis || isEntry ? "3px" : "2px",
              opacity,
              background: `linear-gradient(90deg, ${color}, ${color}99 48%, transparent 100%)`,
              boxShadow: `0 0 ${isThis || isEntry ? 20 : 12}px ${color}`,
              transform: `rotate(${angle}rad)`,
            }}
          />
        );
      })}

      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        onPointerEnter={() => onHoverChange("entry")}
        onPointerLeave={() => onHoverChange("none")}
        onClick={() => onHoverChange(isEntry ? "none" : "entry")}
        className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer transition-transform duration-500 ${
          isSmall ? "w-16" : isCompact ? "w-24" : "w-44"
        } ${isEntry ? "scale-105" : "scale-100"}`}
        style={{ left: prismLeft, top: prismTop }}
      >
        <svg
          viewBox="0 0 160 150"
          className="h-auto w-full"
          style={{
            filter: isDark
              ? `drop-shadow(0 0 ${isEntry ? 36 : 24}px rgba(125,211,252,0.34))`
              : `drop-shadow(0 12px 26px rgba(79,70,229,0.22))`,
          }}
          fill="none"
        >
          <defs>
            <linearGradient
              id="prismBGlassGrad"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              <stop
                offset="0%"
                stopColor={isDark ? "#ffffff" : "#e0e7ff"}
                stopOpacity={isDark ? "0.34" : "0.62"}
              />
              <stop
                offset="48%"
                stopColor={isDark ? "#7dd3fc" : "#818cf8"}
                stopOpacity={isDark ? "0.14" : "0.24"}
              />
              <stop
                offset="100%"
                stopColor={isDark ? "#c084fc" : "#38bdf8"}
                stopOpacity={isDark ? "0.26" : "0.36"}
              />
            </linearGradient>
          </defs>
          <polygon
            points="80,10 148,132 12,132"
            fill="url(#prismBGlassGrad)"
            stroke={isDark ? "rgba(255,255,255,0.52)" : "rgba(79,70,229,0.5)"}
            strokeWidth="1.6"
          />
        </svg>
      </button>
    </div>
  );
}

export default PrismCanvas;
