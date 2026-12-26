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
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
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

const DESKTOP_DISPERSION_ANGLES = [
  -0.321887,
  -0.183087,
  -0.0473758,
  0.0839848,
  0.210182,
  0.330855,
  0.44604,
] as const;

const TABLET_DISPERSION_ANGLES = [
  -0.18,
  -0.12,
  -0.06,
  0.0,
  0.06,
  0.12,
  0.18,
] as const;

const MOBILE_DISPERSION_ANGLES = [
  -0.15,
  -0.1,
  -0.05,
  0.0,
  0.05,
  0.1,
  0.15,
] as const;

const INCIDENT_PHOTON_COUNT = 44;
const SPARKLE_PHOTON_COUNT = 30;
const RAY_PHOTONS_PER_BEAM = 24;
const TOTAL_PHOTON_COUNT =
  INCIDENT_PHOTON_COUNT +
  SPARKLE_PHOTON_COUNT +
  RAY_PHOTONS_PER_BEAM * PRISM_RAYS.length;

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
    float coreExp = mix(22.0, 12.5, uSurge);
    float haloExp = mix(4.5, 2.7, uSurge);
    float core = exp(-dist * dist * coreExp);
    float halo = exp(-dist * dist * haloExp) * mix(0.42, 0.72, uSurge);
    float along = uDirection > 0.0 ? vUv.x : (1.0 - vUv.x);
    float entryFade = smoothstep(0.0, 0.035, along);
    float tailFade = pow(max(0.0, 1.0 - along), mix(0.76, 0.56, uSurge));
    float waveSpeed = mix(1.5, 3.2, uSurge);
    float shimmer = 0.9 + 0.1 * sin(along * 12.0 - uTime * waveSpeed + uSeed);
    float rawAlpha = (core + halo) * entryFade * tailFade * shimmer * uOpacity;
    float alpha = clamp(rawAlpha, 0.0, 1.0);
    vec3 darkCol = mix(uColor, uRimColor, core * mix(0.42, 0.62, uSurge));
    vec3 lightCol = mix(uRimColor, uColor, smoothstep(0.08, 0.78, core));
    vec3 col = mix(darkCol, lightCol, uIsLight) * (1.0 + max(0.0, rawAlpha - 1.0) * 0.45);
    gl_FragColor = vec4(col, alpha);
  }
`;

const FRESNEL_VERTEX_SHADER = `
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormalView = normalize(normalMatrix * normal);
    vViewPos = -mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const FRESNEL_FRAGMENT_SHADER = `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uOpacity;
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  void main() {
    vec3 viewDir = normalize(vViewPos);
    float fresnel = pow(1.0 - abs(dot(normalize(vNormalView), viewDir)), 2.35);
    vec3 tint = mix(uColorA, uColorB, fresnel * 0.52);
    float alpha = clamp(fresnel * uOpacity, 0.0, 1.0);
    gl_FragColor = vec4(tint, alpha);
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
    vec2 centered = vUv - vec2(0.5);
    float r = length(centered) * 2.0;
    float glow = exp(-r * r * 4.8);
    float core = exp(-r * r * 18.0);
    float alpha = clamp((glow + core * 0.5) * uOpacity, 0.0, 1.0);
    vec3 col = mix(uColor, uCoreColor, core * 0.72);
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
    float core = exp(-r * r * 7.5);
    float halo = smoothstep(1.0, 0.12, r) * 0.45;
    float alpha = clamp((core + halo) * vAlpha, 0.0, 1.0);
    vec3 col = mix(mix(vColor, uCoreTint, core * 0.55), vColor, uIsLight * 0.75);
    gl_FragColor = vec4(col, alpha);
  }
`;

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
  cssWidth: number
): number {
  const palette =
    cssWidth < 640
      ? MOBILE_DISPERSION_ANGLES
      : cssWidth < 1024
        ? TABLET_DISPERSION_ANGLES
        : DESKTOP_DISPERSION_ANGLES;
  if (index < palette.length) {
    return palette[index];
  }
  const t = total <= 1 ? 0.5 : index / (total - 1);
  if (cssWidth < 640) return -0.15 + t * 0.3;
  if (cssWidth < 1024) return -0.18 + t * 0.36;
  return -0.32 + t * 0.77;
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
  "software-builder": "#a1420a",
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
    const targetRadiusPx = isSmall
      ? THREE.MathUtils.clamp(viewWidth * 0.088, 30, 40)
      : THREE.MathUtils.clamp(viewWidth * 0.065, 42, 52);
    const prismScale = targetRadiusPx / (1.06 * pxPerUnit);

    // Mobile/tablet NavBar ends at ~48-50px; skyTop 60px preserves safe gap while maximizing sky span
    const skyTop = 60;
    const rawBlockerTop = Math.min(
      bounds.copyRect?.top ?? Infinity,
      bounds.h1Rect?.top ?? Infinity,
      bounds.cardsRect?.top ?? Infinity
    );
    const skyBottom = Number.isFinite(rawBlockerTop)
      ? Math.max(skyTop + 148, rawBlockerTop - 12)
      : viewHeight * 0.35;

    const minCenterY = skyTop + targetRadiusPx + 10;
    const maxCenterY = Math.max(minCenterY, skyBottom - targetRadiusPx - 14);
    const desiredCenterY = viewHeight * (isSmall ? 0.205 : 0.195);
    const prismCenterPxY = THREE.MathUtils.clamp(
      desiredCenterY,
      minCenterY,
      maxCenterY
    );

    const rightReservePx = isSmall ? 204 : 252;
    const minCenterX = targetRadiusPx + 20;
    const maxCenterX = Math.max(
      minCenterX,
      viewWidth - rightReservePx - targetRadiusPx
    );
    const desiredCenterX = viewWidth * (isSmall ? 0.22 : 0.245);
    const prismCenterPxX = THREE.MathUtils.clamp(
      desiredCenterX,
      minCenterX,
      maxCenterX
    );

    return {
      assemblyX: (prismCenterPxX / viewWidth - 0.5) * visW,
      assemblyY: (0.5 - prismCenterPxY / viewHeight) * visH,
      prismScale,
      prismCenterPxX,
      prismCenterPxY,
      prismRadiusPx: targetRadiusPx,
      padTop: skyTop,
      padBottom: skyBottom,
      blockerRightPx: 0,
      isCompact: true,
      isSmall,
    };
  }

  // Desktop (>= 1024px): place in safe corridor strictly right of cards/copy/h1
  const blockerRightPx = Math.max(
    bounds.copyRect?.right ?? 0,
    bounds.cardsRect?.right ?? 0,
    bounds.h1Rect?.right ?? 0
  );
  const corridorLeft =
    blockerRightPx > 0 ? blockerRightPx + 36 : viewWidth * 0.54;
  const minLabelReservePx = 228;
  const availableCorridor = viewWidth - corridorLeft - minLabelReservePx;

  let targetRadiusPx = THREE.MathUtils.clamp(viewWidth * 0.06, 52, 84);
  if (availableCorridor > 0 && availableCorridor < targetRadiusPx * 2 + 12) {
    targetRadiusPx = THREE.MathUtils.clamp(
      (availableCorridor - 10) * 0.5,
      40,
      84
    );
  }
  const prismScale = targetRadiusPx / (1.06 * pxPerUnit);

  const minCenterX = corridorLeft + targetRadiusPx + 6;
  const maxCenterX = viewWidth - minLabelReservePx - targetRadiusPx;
  const desiredCenterX = viewWidth * 0.685;

  let prismCenterPxX: number;
  const isHorizontalTight = minCenterX > maxCenterX;
  if (!isHorizontalTight) {
    prismCenterPxX = THREE.MathUtils.clamp(
      desiredCenterX,
      minCenterX,
      maxCenterX
    );
  } else {
    prismCenterPxX = Math.max(
      corridorLeft + targetRadiusPx * 0.72,
      Math.min(maxCenterX, viewWidth - minLabelReservePx - targetRadiusPx)
    );
  }

  const cardsTopPx = bounds.cardsRect?.top ?? viewHeight * 0.5;
  const padTop = 76;
  const padBottom = viewHeight - 64;
  const minCenterY = padTop + targetRadiusPx + 16;
  const maxCenterY = Math.max(minCenterY, padBottom - targetRadiusPx - 24);

  let desiredCenterY = viewHeight * 0.43;
  if (isHorizontalTight || availableCorridor < 170) {
    // Elevate cleanly above cards top when horizontal corridor is tight at ~1024px
    desiredCenterY = Math.min(desiredCenterY, cardsTopPx - targetRadiusPx - 24);
  }
  const prismCenterPxY = THREE.MathUtils.clamp(
    desiredCenterY,
    minCenterY,
    maxCenterY
  );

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
  };
}

export function PrismCanvas() {
  const hostRef = useRef<HTMLDivElement>(null);
  const labelWrapRefs = useRef<(HTMLDivElement | null)[]>([]);
  const labelLinkRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const labelWidthsRef = useRef<number[]>([]);

  const { resolvedTheme } = useTheme();
  const domIsDark = useSyncExternalStore(
    subscribeThemeClass,
    getIsDarkSnapshot,
    getIsDarkServerSnapshot
  );
  const isDark = resolvedTheme ? resolvedTheme === "dark" : domIsDark;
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
  const labelLeaveHoverRef = useRef<((clientX: number, clientY: number, related: EventTarget | null) => void) | null>(null);

  const commitHoverState = useCallback((next: HoverState) => {
    if (hoverStateRef.current === next) return;
    hoverStateRef.current = next;
    setHoverState(next);
  }, []);

  useEffect(() => {
    isDarkRef.current = isDark;
    applyThemeRef.current?.(isDark);
  }, [isDark]);

  const measureLabelWidths = useCallback(() => {
    labelWidthsRef.current = PRISM_RAYS.map((ray, index) => {
      const el = labelLinkRefs.current[index];
      return el ? el.offsetWidth : ray.label.length * 8.6 + 20;
    });
  }, []);

  useEffect(() => {
    measureLabelWidths();
    let cancelled = false;
    document.fonts?.ready.then(() => {
      if (!cancelled) {
        measureLabelWidths();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [measureLabelWidths, viewport.width]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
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

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;

    const canvas = renderer.domElement;
    canvas.style.display = "block";
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    host.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    camera.position.set(0, 0, 10);

    // Studio RoomEnvironment IBL for realistic glass refraction & specular reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnvironment = new RoomEnvironment();
    const envRenderTarget = pmremGenerator.fromScene(roomEnvironment, 0.04);
    scene.environment = envRenderTarget.texture;
    roomEnvironment.dispose();
    disposables.push(envRenderTarget, pmremGenerator);

    // Optical lighting rig
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.55);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xf8fafc, 2.5);
    keyLight.position.set(-3.5, 4.2, 5.5);
    scene.add(keyLight);

    const cyanLight = new THREE.PointLight(0x38bdf8, 4.2, 16);
    cyanLight.position.set(2.4, 1.3, 3.2);
    scene.add(cyanLight);

    const violetLight = new THREE.PointLight(0xc084fc, 3.4, 16);
    violetLight.position.set(1.8, -2.0, 2.8);
    scene.add(violetLight);

    const warmLight = new THREE.PointLight(0xffd8a8, 2.4, 16);
    warmLight.position.set(-3.2, -1.2, 2.2);
    scene.add(warmLight);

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

    // Back crystal tint layer for internal refraction depth
    const backGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f1b2e,
      transparent: true,
      opacity: 0.16,
      roughness: 0.08,
      metalness: 0.02,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      iridescence: 0.9,
      iridescenceIOR: 1.42,
      envMapIntensity: 1.25,
      side: THREE.BackSide,
      depthWrite: false,
    });
    disposables.push(backGlassMat);
    const backPrismMesh = new THREE.Mesh(prismGeo, backGlassMat);
    backPrismMesh.renderOrder = 1;
    prismRig.add(backPrismMesh);

    // Physical optical glass material with real transmission, IOR & dispersion
    const frontGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x203454,
      transmission: 0.92,
      thickness: 1.35,
      ior: 1.52,
      dispersion: 1.25,
      iridescence: 1,
      iridescenceIOR: 1.46,
      iridescenceThicknessRange: [140, 520],
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.5,
      roughness: 0.05,
      metalness: 0.0,
      reflectivity: 1,
      attenuationColor: new THREE.Color(0x7dd3fc),
      attenuationDistance: 1.45,
      transparent: true,
      opacity: 0.6,
      side: THREE.FrontSide,
      depthWrite: false,
    });
    disposables.push(frontGlassMat);
    const prismMesh = new THREE.Mesh(prismGeo, frontGlassMat);
    prismMesh.renderOrder = 2;
    prismRig.add(prismMesh);

    // Fresnel rim overlay shader
    const fresnelMat = new THREE.ShaderMaterial({
      vertexShader: FRESNEL_VERTEX_SHADER,
      fragmentShader: FRESNEL_FRAGMENT_SHADER,
      uniforms: {
        uColorA: { value: new THREE.Color("#bae6fd") },
        uColorB: { value: new THREE.Color("#c084fc") },
        uOpacity: { value: 0.56 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    disposables.push(fresnelMat);
    const fresnelMesh = new THREE.Mesh(prismGeo, fresnelMat);
    fresnelMesh.scale.setScalar(1.005);
    fresnelMesh.renderOrder = 3;
    prismRig.add(fresnelMesh);

    // Crisp glowing specular edges
    const edgesGeo = new THREE.EdgesGeometry(prismGeo, 20);
    const edgesMat = new THREE.LineBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.48,
    });
    disposables.push(edgesGeo, edgesMat);
    const edgeLines = new THREE.LineSegments(edgesGeo, edgesMat);
    edgeLines.renderOrder = 4;
    prismRig.add(edgeLines);

    const innerGlowEdgesMat = new THREE.LineBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
    });
    disposables.push(innerGlowEdgesMat);
    const innerEdgeLines = new THREE.LineSegments(edgesGeo, innerGlowEdgesMat);
    innerEdgeLines.scale.setScalar(0.992);
    innerEdgeLines.renderOrder = 4;
    prismRig.add(innerEdgeLines);

    // Invisible slightly-generous hit target for reliable raycasting on prism
    const hitInvisibleMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    disposables.push(hitInvisibleMat);
    const prismHitMesh = new THREE.Mesh(prismGeo, hitInvisibleMat);
    prismHitMesh.scale.setScalar(1.16);
    prismRig.add(prismHitMesh);

    // Entry point along left glass facet
    const entryLocal = new THREE.Vector3(-(halfW * (topY - 0.24)) / 1.5, 0.24, 0);

    // Incident light beam from the left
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
    incidentMesh.renderOrder = 5;
    assembly.add(incidentMesh);

    const incidentHitGeo = new THREE.PlaneGeometry(incidentLen, 0.72);
    disposables.push(incidentHitGeo);
    const incidentHitMesh = new THREE.Mesh(incidentHitGeo, hitInvisibleMat);
    incidentHitMesh.position.copy(incidentMesh.position);
    incidentHitMesh.rotation.z = incidentAngle;
    assembly.add(incidentHitMesh);

    // Entry caustic impact flare
    const flareGeo = new THREE.PlaneGeometry(1.05, 1.05);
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

    // Shared geometries for spectral rays
    const outBeamLen = 7.4;
    const outBeamGeo = new THREE.PlaneGeometry(outBeamLen, 0.36);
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
      worldTip: THREE.Vector3;
      worldFar: THREE.Vector3;
      smoothBoost: number;
    }

    const rayNodes: RayNode[] = PRISM_RAYS.map((ray, index) => {
      const t = PRISM_RAYS.length <= 1 ? 0.5 : index / (PRISM_RAYS.length - 1);
      const exitY = THREE.MathUtils.lerp(0.36, -0.18, t);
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
      internalMesh.renderOrder = 5;
      assembly.add(internalMesh);

      const initialAngle = getDispersionAngle(
        index,
        PRISM_RAYS.length,
        window.innerWidth
      );
      const beamGroup = new THREE.Group();
      beamGroup.position.set(exitLocal.x, exitLocal.y, 0.02);
      beamGroup.rotation.z = -initialAngle;
      assembly.add(beamGroup);

      const outMat = createBeamMaterial(
        beamColor,
        isDarkRef.current ? "#ffffff" : beamColor,
        0.7,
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
        worldTip: new THREE.Vector3(),
        worldFar: new THREE.Vector3(),
        smoothBoost: 0,
      };
    });

    // Animated THREE.Points photon particle stream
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

    const applyThemeToScene = (dark: boolean) => {
      const isLight = !dark;
      ambientLight.intensity = dark ? 0.55 : 0.95;
      keyLight.intensity = dark ? 2.5 : 2.1;
      cyanLight.intensity = dark ? 4.2 : 2.6;
      violetLight.intensity = dark ? 3.4 : 2.2;
      warmLight.intensity = dark ? 2.4 : 1.8;

      if (dark) {
        backGlassMat.color.setHex(0x0f1b2e);
        backGlassMat.opacity = 0.16;
        frontGlassMat.color.setHex(0x203454);
        frontGlassMat.attenuationColor.setHex(0x7dd3fc);
        frontGlassMat.attenuationDistance = 1.45;
        frontGlassMat.opacity = 0.6;
        frontGlassMat.envMapIntensity = 1.5;

        fresnelMat.uniforms.uColorA.value.set("#bae6fd");
        fresnelMat.uniforms.uColorB.value.set("#c084fc");
        fresnelMat.blending = THREE.AdditiveBlending;

        edgesMat.color.setHex(0xe2e8f0);
        innerGlowEdgesMat.color.setHex(0x7dd3fc);
        innerGlowEdgesMat.blending = THREE.AdditiveBlending;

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
        backGlassMat.color.setHex(0xcbd5e1);
        backGlassMat.opacity = 0.14;
        frontGlassMat.color.setHex(0xdbeafe);
        frontGlassMat.attenuationColor.setHex(0x6366f1);
        frontGlassMat.attenuationDistance = 1.9;
        frontGlassMat.opacity = 0.72;
        frontGlassMat.envMapIntensity = 1.5;

        fresnelMat.uniforms.uColorA.value.set("#4f46e5");
        fresnelMat.uniforms.uColorB.value.set("#0284c7");
        fresnelMat.blending = THREE.NormalBlending;

        edgesMat.color.setHex(0x334155);
        innerGlowEdgesMat.color.setHex(0x4f46e5);
        innerGlowEdgesMat.blending = THREE.NormalBlending;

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

      fresnelMat.needsUpdate = true;
      innerGlowEdgesMat.needsUpdate = true;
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
      padBottom: viewHeight - 64,
      blockerRightPx: 0,
      isCompact: window.innerWidth < 1024,
      isSmall: window.innerWidth < 640,
    };

    let rafId: number | null = null;
    let activeElapsedMs = 0;
    let photonClockSec = 0;
    let lastTickMs = performance.now();
    let hasRevealed = false;
    let entryIntensitySmooth = 0;
    let scrollSmooth = 0;

    const prefersReducedMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const canHover = window.matchMedia?.("(hover: hover)").matches ?? false;

    const pointerTarget = { x: 0, y: 0 };
    const pointerSmooth = { x: 0, y: 0 };
    const raycaster = new THREE.Raycaster();
    const scratchNdc = new THREE.Vector2();
    const scratchDir = new THREE.Vector3();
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
      prismMesh,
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

    const projectLabels = () => {
      if (viewWidth === 0 || viewHeight === 0) return;

      assembly.updateMatrixWorld(true);
      prismRig.updateMatrixWorld(true);

      // Compute exact projected prism center & outer screen radius
      scratchProj.set(0, 0, 0).applyMatrix4(prismRig.matrixWorld);
      projectWorldToScreen(scratchProj, scratchScreenPt);
      const prismCx = scratchScreenPt.x;
      const prismCy = scratchScreenPt.y;

      let maxCornerDist = 28;
      let prismMaxRightPx = prismCx + 28;
      for (let c = 0; c < prismCornerOffsets.length; c++) {
        scratchProj
          .copy(prismCornerOffsets[c])
          .applyMatrix4(prismRig.matrixWorld)
          .project(camera);
        const cx = (scratchProj.x * 0.5 + 0.5) * viewWidth;
        const cy = (-scratchProj.y * 0.5 + 0.5) * viewHeight;
        maxCornerDist = Math.max(maxCornerDist, Math.hypot(cx - prismCx, cy - prismCy));
        prismMaxRightPx = Math.max(prismMaxRightPx, cx);
      }

      const prismScreenRadius = maxCornerDist;
      screenSnapshot.prismCx = prismCx;
      screenSnapshot.prismCy = prismCy;
      screenSnapshot.prismR = prismScreenRadius;

      // Project incident beam endpoints for screen-space proximity detection
      scratchProj
        .copy(entryLocal)
        .applyMatrix4(assembly.matrixWorld);
      projectWorldToScreen(scratchProj, screenSnapshot.entryPt);

      scratchProj
        .set(
          entryLocal.x - Math.cos(incidentAngle) * incidentLen,
          entryLocal.y - Math.sin(incidentAngle) * incidentLen,
          0.02
        )
        .applyMatrix4(assembly.matrixWorld);
      projectWorldToScreen(scratchProj, screenSnapshot.incidentStart);

      const isCompact = placement.isCompact;
      const isSmall = placement.isSmall;
      const padX = isSmall ? 10 : 16;
      const padTop = placement.padTop;
      const padBottom = placement.padBottom;
      const minAnchorDist = Math.max(46, prismScreenRadius * 0.92);
      const desiredLabelWorldDist = isCompact
        ? isSmall
          ? 1.55
          : 1.4
        : 1.05;

      const labelCount = rayNodes.length;
      const computedX = new Array<number>(labelCount);
      const computedY = new Array<number>(labelCount);
      const computedAngle = new Array<number>(labelCount);
      const minYBounds = new Array<number>(labelCount);
      const maxYBounds = new Array<number>(labelCount);
      let maxMeasuredPillH = isSmall ? 20 : 21;

      for (let i = 0; i < labelCount; i++) {
        const node = rayNodes[i];
        const linkEl = labelLinkRefs.current[i];

        node.worldExit.copy(node.exitLocal).applyMatrix4(assembly.matrixWorld);
        const worldAngle = node.beamGroup.rotation.z;
        scratchDir.set(Math.cos(worldAngle), Math.sin(worldAngle), 0);

        node.worldTip
          .copy(node.exitLocal)
          .addScaledVector(scratchDir, desiredLabelWorldDist)
          .applyMatrix4(assembly.matrixWorld);

        node.worldFar
          .copy(node.exitLocal)
          .addScaledVector(scratchDir, outBeamLen * 0.86)
          .applyMatrix4(assembly.matrixWorld);

        node.worldExit.project(camera);
        node.worldTip.project(camera);
        node.worldFar.project(camera);

        const exPx = (node.worldExit.x * 0.5 + 0.5) * viewWidth;
        const eyPx = (-node.worldExit.y * 0.5 + 0.5) * viewHeight;
        const tipPxX = (node.worldTip.x * 0.5 + 0.5) * viewWidth;
        const tipPxY = (-node.worldTip.y * 0.5 + 0.5) * viewHeight;

        screenSnapshot.rayExits[i].x = exPx;
        screenSnapshot.rayExits[i].y = eyPx;
        screenSnapshot.rayFars[i].x = (node.worldFar.x * 0.5 + 0.5) * viewWidth;
        screenSnapshot.rayFars[i].y =
          (-node.worldFar.y * 0.5 + 0.5) * viewHeight;

        const beamAngle = Math.atan2(tipPxY - eyPx, tipPxX - exPx);
        const cosA = Math.cos(beamAngle);
        const sinA = Math.sin(beamAngle);

        const rawW =
          labelWidthsRef.current[i] ||
          linkEl?.offsetWidth ||
          PRISM_RAYS[i].label.length * 8.4 + 20;
        const rawH = linkEl?.offsetHeight || (isSmall ? 20 : 21);
        maxMeasuredPillH = Math.max(maxMeasuredPillH, rawH);
        const tiltW = rawW * (isCompact ? 1.06 : 1.14);
        const popW = rawW * 1.16 + 4;

        // Guarantee label starts strictly outside projected prism outer radius
        const tipDist = Math.hypot(tipPxX - exPx, tipPxY - eyPx);
        const safeDist = Math.max(minAnchorDist, tipDist, prismScreenRadius * 0.96);
        let ax = exPx + cosA * safeDist;
        let ay = eyPx + sinA * safeDist;

        // Ensure anchor is also clear of prism right silhouette
        const minPrismClearX = Math.max(
          exPx + minAnchorDist * Math.max(0.5, cosA),
          prismMaxRightPx + 10
        );
        const minDesktopClearX =
          !isCompact && placement.blockerRightPx > 0
            ? placement.blockerRightPx + 24
            : padX;
        const minSafeX = Math.max(padX, minPrismClearX, minDesktopClearX);

        const maxRight = viewWidth - padX;
        if (ax + popW * cosA > maxRight && cosA > 0.1) {
          const shiftBack = (ax + popW * cosA - maxRight) / cosA;
          const maxAllowedShift = Math.max(0, (ax - minSafeX) / cosA);
          const actualShift = Math.min(shiftBack, maxAllowedShift);
          ax -= actualShift * cosA;
          ay -= actualShift * sinA;
        }

        const safeMaxX = Math.max(minSafeX, maxRight - Math.max(0, popW * cosA));
        ax = THREE.MathUtils.clamp(ax, minSafeX, safeMaxX);

        const pillHeight = rawH + 2;
        const minTopY =
          padTop + pillHeight + Math.max(0, -tiltW * sinA);
        const maxBaseY = Math.max(
          minTopY,
          padBottom - Math.max(0, tiltW * sinA) - 4
        );
        ay = THREE.MathUtils.clamp(ay, minTopY, maxBaseY);

        computedX[i] = ax;
        computedY[i] = ay;
        computedAngle[i] = beamAngle;
        minYBounds[i] = minTopY;
        maxYBounds[i] = maxBaseY;
      }

      // Enforce non-overlapping vertical minimum spacing across all 7 labels
      const usableRange = Math.max(
        (maxMeasuredPillH + 2) * Math.max(1, labelCount - 1),
        maxYBounds[labelCount - 1] - minYBounds[0]
      );
      const targetMinGap = isSmall ? 26 : isCompact ? 28 : 34;
      const minSafeFloor = maxMeasuredPillH + 2.5;
      const minGap = Math.min(
        targetMinGap,
        Math.max(minSafeFloor, usableRange / Math.max(1, labelCount - 1))
      );

      // 1) Initial forward separation
      for (let i = 1; i < labelCount; i++) {
        computedY[i] = Math.max(
          minYBounds[i],
          Math.max(computedY[i], computedY[i - 1] + minGap)
        );
      }

      // 2) Backward pull from bottom boundary
      computedY[labelCount - 1] = Math.min(
        maxYBounds[labelCount - 1],
        computedY[labelCount - 1]
      );
      for (let i = labelCount - 2; i >= 0; i--) {
        computedY[i] = Math.min(
          computedY[i],
          computedY[i + 1] - minGap,
          maxYBounds[i]
        );
      }

      // 3) Post-clamp forward pass so clamping top label never compresses into label[1..6]
      computedY[0] = Math.max(minYBounds[0], computedY[0]);
      for (let i = 1; i < labelCount; i++) {
        computedY[i] = Math.max(
          minYBounds[i],
          Math.max(computedY[i], computedY[i - 1] + minGap)
        );
      }

      for (let i = 0; i < labelCount; i++) {
        const wrapEl = labelWrapRefs.current[i];
        if (!wrapEl) continue;
        wrapEl.style.transform = `translate3d(${computedX[i].toFixed(
          2
        )}px, ${computedY[i].toFixed(2)}px, 0) rotate(${computedAngle[
          i
        ].toFixed(5)}rad) translateY(calc(-100% - 2px))`;
      }
    };

    const updateLayout = () => {
      viewWidth = host.clientWidth || window.innerWidth;
      viewHeight = host.clientHeight || window.innerHeight;
      if (viewWidth === 0 || viewHeight === 0) return;

      const cssWidth = window.innerWidth;
      const currentDpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(currentDpr);
      renderer.setSize(viewWidth, viewHeight, false);
      photonMat.uniforms.uPixelRatio.value = currentDpr;

      camera.aspect = viewWidth / viewHeight;
      camera.updateProjectionMatrix();

      const vFovRad = THREE.MathUtils.degToRad(camera.fov);
      const visH = 2 * Math.tan(vFovRad / 2) * camera.position.z;
      const visW = visH * camera.aspect;

      const bounds = queryHeroBounds(host);
      placement = computePlacement(
        viewWidth,
        viewHeight,
        cssWidth,
        visW,
        visH,
        bounds
      );

      assembly.position.set(placement.assemblyX, placement.assemblyY, 0);
      assembly.scale.setScalar(placement.prismScale);

      const isCompact = placement.isCompact;
      for (let i = 0; i < rayNodes.length; i++) {
        const node = rayNodes[i];
        const exitY = isCompact
          ? THREE.MathUtils.lerp(0.44, -0.24, node.t)
          : THREE.MathUtils.lerp(0.36, -0.18, node.t);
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

        node.currentAngle = getDispersionAngle(i, PRISM_RAYS.length, cssWidth);
        node.beamGroup.position.set(exitX, exitY, 0.02);
        node.beamGroup.rotation.z = -node.currentAngle;
      }

      if (prefersReducedMotion || rafId === null) {
        prismRig.rotation.set(0.24, -0.34, 0.03);
        renderer.render(scene, camera);
        projectLabels();
      }
    };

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
        targetEl?.closest(
          'a, button, [role="button"], [data-hero-cards], nav'
        )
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

      // 1) THREE.Raycaster 3D intersection against prism crystal, incident ray & 7 spectral beams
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

      // 2) Screen-space beam & prism proximity fallback
      const prismDist = Math.hypot(
        localX - screenSnapshot.prismCx,
        localY - screenSnapshot.prismCy
      );
      if (prismDist <= Math.max(28, screenSnapshot.prismR * 1.14)) {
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
      let bestDistSq = 20 * 20;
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

    const handleIntroDone = () => {
      window.requestAnimationFrame(updateLayout);
    };

    updateLayout();

    const resizeObserver = new ResizeObserver(updateLayout);
    resizeObserver.observe(host);
    const copyEl = document.querySelector("[data-hero-copy]");
    const cardsEl = document.querySelector("[data-hero-cards]");
    if (copyEl) resizeObserver.observe(copyEl);
    if (cardsEl) resizeObserver.observe(cardsEl);

    labelLeaveHoverRef.current = (clientX, clientY, related) => {
      commitHoverState(resolveHoverFromClient(clientX, clientY, related));
    };

    const heroSection = document.getElementById("home");
    const mutationObserver = new MutationObserver(() => {
      updateLayout();
    });
    if (heroSection) {
      mutationObserver.observe(heroSection, { childList: true, subtree: true });
    }

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerdown", handlePointerDown, { passive: true });
    window.addEventListener("pointerleave", handlePointerLeave);
    window.addEventListener("blur", handlePointerLeave);
    window.addEventListener("portfolio:intro-done", handleIntroDone);

    const updatePhotons = (dtSec: number, elapsedSec: number, activeHover: HoverState) => {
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
          const pulse = 0.55 + 0.45 * Math.sin(elapsedSec * 3.8 + seed.phase * 14);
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
            Math.sin(elapsedSec * 2.8 + seed.angleOffset + s * 9.0) * 0.025;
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

        // Multi-axis 3D precession + levitation + subtle scroll-linked parallax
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
          scrollSmooth * 0.24 -
          pointerSmooth.y * 0.04;

        const breath = Math.sin(elapsedSec * 0.75);
        for (let i = 0; i < rayNodes.length; i++) {
          const node = rayNodes[i];
          const micro = pointerSmooth.y * 0.02 + breath * 0.007;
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

      // Smoothly modulate beam, crystal rim & caustic flare intensities on hover
      incidentMat.uniforms.uSurge.value = entryIntensitySmooth;
      incidentMat.uniforms.uOpacity.value = dark
        ? 0.92 + entryIntensitySmooth * 0.55 - (hasRayHover ? 0.14 : 0)
        : 0.74 + entryIntensitySmooth * 0.48 - (hasRayHover ? 0.12 : 0);

      entryFlare.position.y = entryLocal.y + prismRig.position.y * 0.85;
      entryFlare.scale.setScalar(1 + entryIntensitySmooth * 0.55);
      entryFlareMat.uniforms.uOpacity.value = dark
        ? 0.76 + entryIntensitySmooth * 0.72
        : 0.56 + entryIntensitySmooth * 0.58;

      fresnelMat.uniforms.uOpacity.value = dark
        ? 0.54 + entryIntensitySmooth * 0.42
        : 0.42 + entryIntensitySmooth * 0.36;
      edgesMat.opacity = (dark ? 0.46 : 0.44) + entryIntensitySmooth * 0.38;
      innerGlowEdgesMat.opacity =
        (dark ? 0.26 : 0.24) + entryIntensitySmooth * 0.42;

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
      projectLabels();

      if (!hasRevealed) {
        hasRevealed = true;
        setSceneReady(true);
        setLabelsReady(true);
      }

      if (!prefersReducedMotion && !document.hidden) {
        rafId = window.requestAnimationFrame(renderFrame);
      } else {
        rafId = null;
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else if (!prefersReducedMotion && rafId === null) {
        lastTickMs = performance.now();
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      applyThemeRef.current = null;
      labelLeaveHoverRef.current = null;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("pointerleave", handlePointerLeave);
      window.removeEventListener("blur", handlePointerLeave);
      window.removeEventListener("portfolio:intro-done", handleIntroDone);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      scene.environment = null;
      for (const item of disposables) {
        item.dispose();
      }
      renderer.dispose();
      if (canvas.parentElement === host) {
        host.removeChild(canvas);
      }
    };
  }, [commitHoverState]);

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
      className={`pointer-events-none absolute inset-0 transition-opacity duration-[1200ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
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

      {/* Interactive projected 7 spectral ray labels */}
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
                ray.label,
                viewport.width,
                viewport.height
              )
            : undefined;

          const pillBg = isPopped
            ? isDark
              ? "rgba(10, 12, 22, 0.84)"
              : "rgba(255, 255, 255, 0.92)"
            : isDark
              ? "transparent"
              : "rgba(245, 247, 252, 0.68)";

          const pillStyle: CSSProperties = {
            color: labelInkColor,
            backgroundColor: pillBg,
            borderColor: isPopped
              ? labelInkColor
              : isDark
                ? "transparent"
                : "rgba(15, 23, 42, 0.06)",
            boxShadow: isPopped
              ? isDark
                ? `0 0 22px ${rayColor}66, 0 6px 18px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.22)`
                : `0 8px 22px -6px ${rayColor}55, 0 0 16px ${rayColor}38, inset 0 1px 0 rgba(255,255,255,0.95)`
              : "none",
            textShadow: isDark
              ? `0 0 ${isPopped ? 14 : 11}px ${rayColor}`
              : "none",
            opacity: !labelsReady
              ? 0
              : isPopped
                ? 1
                : isDimmed
                  ? 0.42
                  : isDark
                    ? 0.88
                    : 0.96,
            transform: isThisPop
              ? "scale(1.2)"
              : isEntryPop
                ? "scale(1.13)"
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
                className={`pointer-events-auto inline-flex origin-left items-center whitespace-nowrap rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.16em] transition-[transform,opacity,background-color,border-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:outline-offset-2 xl:px-2.5 xl:text-[10px] xl:tracking-[0.21em] ${
                  isPopped || !isDark ? "backdrop-blur-md" : ""
                }`}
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
  label: string,
  width: number,
  height: number
): string {
  const isCompact = width < 1024;
  const isSmall = width < 640;
  const originX = isCompact ? width * 0.24 : width * 0.68;
  const originY = isCompact ? height * 0.205 : height * 0.43;
  const angle = getDispersionAngle(index, PRISM_RAYS.length, width);
  const spreadY = (index - 3) * (isSmall ? 12 : isCompact ? 16 : 22);
  const beamDist = isSmall ? 84 : isCompact ? 118 : 165;

  let ax = originX + Math.cos(angle) * beamDist;
  let ay = originY + spreadY + Math.sin(angle) * beamDist;

  const estW = label.length * 8.4 + 24;
  const cosA = Math.cos(angle);
  const minX = isCompact ? originX + 46 : width * 0.6 + 24;
  const maxX = Math.max(minX, width - 16 - Math.max(0, estW * cosA * 1.15));
  ax = THREE.MathUtils.clamp(ax, minX, maxX);

  const minY = isCompact ? 84 : 100;
  const maxY = isCompact ? Math.max(minY + 140, height * 0.31) : height - 74;
  ay = THREE.MathUtils.clamp(ay, minY, maxY);

  return `translate3d(${ax.toFixed(2)}px, ${ay.toFixed(
    2
  )}px, 0) rotate(${angle.toFixed(5)}rad) translateY(calc(-100% - 2px))`;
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
  const prismLeft = isCompact ? "24%" : "68%";
  const prismTop = isCompact ? "20.5%" : "43%";
  const isEntry = hoverState === "entry";
  const hasSpecific = hoverState !== "none" && !isEntry;

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {/* Incident light ray */}
      <div
        onPointerEnter={() => onHoverChange("entry")}
        onPointerLeave={() => onHoverChange("none")}
        onClick={() => onHoverChange(isEntry ? "none" : "entry")}
        className="pointer-events-auto absolute origin-right cursor-pointer transition-all duration-300"
        style={{
          right: isCompact ? "76%" : "32%",
          top: prismTop,
          width: isCompact ? "26%" : "68%",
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

      {/* Dispersed CSS spectral rays */}
      {PRISM_RAYS.map((ray, index) => {
        const angle = getDispersionAngle(index, PRISM_RAYS.length, viewport.width);
        const offsetY = (index - 3) * (isSmall ? 6 : isCompact ? 8 : 10);
        const color = getRayDisplayColor(ray, isDark);
        const isThis = hoverState === ray.id;
        const opacity = isThis || isEntry ? 1 : hasSpecific ? 0.32 : isDark ? 0.8 : 0.85;

        return (
          <div
            key={ray.id}
            onPointerEnter={() => onHoverChange(ray.id)}
            onPointerLeave={() => onHoverChange("none")}
            className="pointer-events-auto absolute origin-left cursor-pointer blur-[0.35px] transition-all duration-300"
            style={{
              left: prismLeft,
              top: `calc(${prismTop} + ${offsetY}px)`,
              width: isCompact ? "74%" : "34%",
              height: isThis || isEntry ? "3px" : "2px",
              opacity,
              background: `linear-gradient(90deg, ${color}, ${color}99 48%, transparent 100%)`,
              boxShadow: `0 0 ${isThis || isEntry ? 20 : 12}px ${color}`,
              transform: `rotate(${angle}rad)`,
            }}
          />
        );
      })}

      {/* Translucent glass triangle SVG */}
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        onPointerEnter={() => onHoverChange("entry")}
        onPointerLeave={() => onHoverChange("none")}
        onClick={() => onHoverChange(isEntry ? "none" : "entry")}
        className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer transition-transform duration-500 ${
          isSmall ? "w-20" : isCompact ? "w-28" : "w-44"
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
              id="prismGlassGrad"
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
            fill="url(#prismGlassGrad)"
            stroke={isDark ? "rgba(255,255,255,0.52)" : "rgba(79,70,229,0.5)"}
            strokeWidth="1.6"
          />
        </svg>
      </button>
    </div>
  );
}

export default PrismCanvas;
