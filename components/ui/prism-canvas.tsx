"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { PRISM_RAYS } from "@/lib/portfolio-data";

const DISPERSION_ANGLES = [
  -0.321887,
  -0.183087,
  -0.0473758,
  0.0839848,
  0.210182,
  0.330855,
  0.44604,
] as const;

const MOBILE_DISPERSION_ANGLES = [
  -0.41,
  -0.27,
  -0.13,
  0.01,
  0.14,
  0.27,
  0.39,
] as const;

const BEAM_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BEAM_FRAGMENT_SHADER = `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uTime;
  uniform float uSeed;
  uniform float uDirection;
  varying vec2 vUv;

  void main() {
    float dist = abs(vUv.y - 0.5) * 2.0;
    float core = exp(-dist * dist * 24.0);
    float halo = exp(-dist * dist * 4.5) * 0.42;
    float along = uDirection > 0.0 ? vUv.x : (1.0 - vUv.x);
    float entryFade = smoothstep(0.0, 0.035, along);
    float tailFade = pow(max(0.0, 1.0 - along), 0.72);
    float shimmer = 0.9 + 0.1 * sin(along * 12.0 - uTime * 1.5 + uSeed);
    float alpha = (core + halo) * entryFade * tailFade * shimmer * uOpacity;
    vec3 col = mix(uColor, vec3(1.0), core * 0.42);
    gl_FragColor = vec4(col * alpha, alpha);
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
  uniform float uOpacity;
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  void main() {
    vec3 viewDir = normalize(vViewPos);
    float fresnel = pow(1.0 - abs(dot(normalize(vNormalView), viewDir)), 2.4);
    vec3 tint = mix(vec3(0.75, 0.88, 1.0), vec3(0.78, 0.58, 0.99), fresnel * 0.45);
    float alpha = fresnel * uOpacity;
    gl_FragColor = vec4(tint * alpha, alpha);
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
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float r = length(vUv - vec2(0.5)) * 2.0;
    float glow = exp(-r * r * 5.0);
    float alpha = glow * uOpacity;
    gl_FragColor = vec4(uColor * alpha, alpha);
  }
`;

function getDispersionAngle(
  index: number,
  total: number,
  isNarrow = false
): number {
  const palette = isNarrow ? MOBILE_DISPERSION_ANGLES : DISPERSION_ANGLES;
  if (index < palette.length) {
    return palette[index];
  }
  const t = total <= 1 ? 0.5 : index / (total - 1);
  return isNarrow ? -0.41 + t * 0.8 : -0.32 + t * 0.77;
}

function createBeamMaterial(
  color: string,
  opacity: number,
  seed: number,
  direction: number
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: BEAM_VERTEX_SHADER,
    fragmentShader: BEAM_FRAGMENT_SHADER,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uTime: { value: 0 },
      uSeed: { value: seed },
      uDirection: { value: direction },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

export function PrismCanvas() {
  const hostRef = useRef<HTMLDivElement>(null);
  const labelRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const labelWidthsRef = useRef<number[]>([]);
  const [sceneReady, setSceneReady] = useState(false);
  const [labelsReady, setLabelsReady] = useState(false);
  const [webglFallback, setWebglFallback] = useState(false);
  const [viewport, setViewport] = useState({ width: 1440, height: 900 });

  useEffect(() => {
    labelWidthsRef.current = PRISM_RAYS.map((ray, index) => {
      const el = labelRefs.current[index];
      return el ? el.offsetWidth : ray.label.length * 8.6;
    });
  }, [viewport.width]);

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
    renderer.toneMappingExposure = 1.15;

    const canvas = renderer.domElement;
    canvas.style.display = "block";
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    host.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    camera.position.set(0, 0, 10);

    // Optical lighting for crystalline bevel reflections
    scene.add(new THREE.AmbientLight(0xffffff, 0.55));
    const keyLight = new THREE.DirectionalLight(0xf8fafc, 2.4);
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

    // Root optical assembly
    const assembly = new THREE.Group();
    scene.add(assembly);

    const prismRig = new THREE.Group();
    assembly.add(prismRig);

    // Equilateral triangular prism geometry
    const triRadius = 1.0;
    const topY = triRadius;
    const botY = -triRadius * 0.5;
    const halfW = triRadius * Math.cos(Math.PI / 6);

    const triShape = new THREE.Shape();
    triShape.moveTo(0, topY);
    triShape.lineTo(halfW, botY);
    triShape.lineTo(-halfW, botY);
    triShape.closePath();

    const extrudeDepth = 1.05;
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

    const backGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xcbe7ff,
      transparent: true,
      opacity: 0.1,
      roughness: 0.08,
      metalness: 0.04,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      iridescence: 0.9,
      iridescenceIOR: 1.42,
      side: THREE.BackSide,
      depthWrite: false,
    });
    disposables.push(backGlassMat);
    prismRig.add(new THREE.Mesh(prismGeo, backGlassMat));

    const frontGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.2,
      roughness: 0.05,
      metalness: 0.06,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      iridescence: 1,
      iridescenceIOR: 1.48,
      reflectivity: 1,
      side: THREE.FrontSide,
      depthWrite: false,
    });
    disposables.push(frontGlassMat);
    prismRig.add(new THREE.Mesh(prismGeo, frontGlassMat));

    const fresnelMat = new THREE.ShaderMaterial({
      vertexShader: FRESNEL_VERTEX_SHADER,
      fragmentShader: FRESNEL_FRAGMENT_SHADER,
      uniforms: { uOpacity: { value: 0.52 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    disposables.push(fresnelMat);
    const fresnelMesh = new THREE.Mesh(prismGeo, fresnelMat);
    fresnelMesh.scale.setScalar(1.004);
    prismRig.add(fresnelMesh);

    const edgesGeo = new THREE.EdgesGeometry(prismGeo, 20);
    const edgesMat = new THREE.LineBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.42,
    });
    disposables.push(edgesGeo, edgesMat);
    prismRig.add(new THREE.LineSegments(edgesGeo, edgesMat));

    const innerGlowEdgesMat = new THREE.LineBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
    });
    disposables.push(innerGlowEdgesMat);
    const innerEdgeLines = new THREE.LineSegments(edgesGeo, innerGlowEdgesMat);
    innerEdgeLines.scale.setScalar(0.99);
    prismRig.add(innerEdgeLines);

    // Entry point along left glass facet
    const entryLocal = new THREE.Vector3(-(halfW * (topY - 0.24)) / 1.5, 0.24, 0);

    // Incident white light beam from the left
    const incidentLen = 9.5;
    const incidentAngle = 0.05; // gentle angle gliding cleanly above hero cards
    const incidentGeo = new THREE.PlaneGeometry(incidentLen, 0.24);
    const incidentMat = createBeamMaterial("#ffffff", 0.92, 0.3, -1.0);
    shaderUniformsTime.push(incidentMat.uniforms.uTime);
    disposables.push(incidentGeo, incidentMat);

    const incidentMesh = new THREE.Mesh(incidentGeo, incidentMat);
    incidentMesh.position.set(
      entryLocal.x - Math.cos(incidentAngle) * (incidentLen * 0.5),
      entryLocal.y - Math.sin(incidentAngle) * (incidentLen * 0.5),
      0.02
    );
    incidentMesh.rotation.z = incidentAngle;
    assembly.add(incidentMesh);

    // Entry impact flare
    const flareGeo = new THREE.PlaneGeometry(0.95, 0.95);
    const entryFlareMat = new THREE.ShaderMaterial({
      vertexShader: FLARE_VERTEX_SHADER,
      fragmentShader: FLARE_FRAGMENT_SHADER,
      uniforms: {
        uColor: { value: new THREE.Color("#f0f9ff") },
        uOpacity: { value: 0.72 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    disposables.push(flareGeo, entryFlareMat);
    const entryFlare = new THREE.Mesh(flareGeo, entryFlareMat);
    entryFlare.position.set(entryLocal.x, entryLocal.y, 0.08);
    assembly.add(entryFlare);

    // Shared geometries for rays
    const outBeamLen = 7.4;
    const outBeamGeo = new THREE.PlaneGeometry(outBeamLen, 0.34);
    const internalBeamGeo = new THREE.PlaneGeometry(1, 0.14);
    disposables.push(outBeamGeo, internalBeamGeo);

    interface RayNode {
      t: number;
      exitLocal: THREE.Vector3;
      desktopAngle: number;
      mobileAngle: number;
      internalMesh: THREE.Mesh;
      beamGroup: THREE.Group;
      outMesh: THREE.Mesh;
      worldExit: THREE.Vector3;
      worldTip: THREE.Vector3;
    }

    const rayNodes: RayNode[] = PRISM_RAYS.map((ray, index) => {
      const t = PRISM_RAYS.length <= 1 ? 0.5 : index / (PRISM_RAYS.length - 1);
      const exitY = THREE.MathUtils.lerp(0.36, -0.18, t);
      const exitX = (halfW * (topY - exitY)) / 1.5;
      const exitLocal = new THREE.Vector3(exitX, exitY, 0);

      // Internal dispersion streak from entryLocal -> exitLocal
      const delta = new THREE.Vector3().subVectors(exitLocal, entryLocal);
      const internalLen = delta.length();
      const internalAngle = Math.atan2(delta.y, delta.x);
      const internalMat = createBeamMaterial(ray.color, 0.34, index * 0.7, 1.0);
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
      assembly.add(internalMesh);

      // External dispersed spectral beam
      const desktopAngle = getDispersionAngle(index, PRISM_RAYS.length, false);
      const mobileAngle = getDispersionAngle(index, PRISM_RAYS.length, true);
      const worldAngle = -desktopAngle;
      const beamGroup = new THREE.Group();
      beamGroup.position.set(exitLocal.x, exitLocal.y, 0.02);
      beamGroup.rotation.z = worldAngle;
      assembly.add(beamGroup);

      const outMat = createBeamMaterial(ray.color, 0.68, 1.2 + index * 0.65, 1.0);
      shaderUniformsTime.push(outMat.uniforms.uTime);
      disposables.push(outMat);

      const outMesh = new THREE.Mesh(outBeamGeo, outMat);
      outMesh.position.set(outBeamLen * 0.5, 0, 0);
      beamGroup.add(outMesh);

      return {
        t,
        exitLocal,
        desktopAngle,
        mobileAngle,
        internalMesh,
        beamGroup,
        outMesh,
        worldExit: new THREE.Vector3(),
        worldTip: new THREE.Vector3(),
      };
    });

    let viewWidth = host.clientWidth || window.innerWidth;
    let viewHeight = host.clientHeight || window.innerHeight;
    let currentPrismScale = 1;
    let rafId: number | null = null;
    let activeElapsedMs = 0;
    let lastTickMs = performance.now();
    let hasRevealed = false;

    const prefersReducedMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const scratchDir = new THREE.Vector3();

    // Pointer interactivity on fine-pointer devices
    const pointerTarget = { x: 0, y: 0 };
    const pointerSmooth = { x: 0, y: 0 };
    const canHover = window.matchMedia?.("(hover: hover)").matches ?? false;

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" && !canHover) return;
      const nx = (event.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (event.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      pointerTarget.x = THREE.MathUtils.clamp(nx, -1, 1);
      pointerTarget.y = THREE.MathUtils.clamp(ny, -1, 1);
    };

    if (canHover) {
      window.addEventListener("pointermove", handlePointerMove, { passive: true });
    }

    const projectLabels = () => {
      if (viewWidth === 0 || viewHeight === 0) return;

      const isNarrow = viewWidth < 640;
      const labelDist = isNarrow ? 1.95 : 1.05;
      const padX = isNarrow ? 12 : 16;
      const padTop = isNarrow ? 18 : 22;
      const padBottom = isNarrow ? viewHeight * 0.3 : viewHeight - 76;

      assembly.updateMatrixWorld(true);

      let prevAnchorY = -Infinity;

      for (let i = 0; i < rayNodes.length; i++) {
        const span = labelRefs.current[i];
        if (!span) continue;

        const node = rayNodes[i];
        node.worldExit.copy(node.exitLocal).applyMatrix4(assembly.matrixWorld);

        const worldAngle = node.beamGroup.rotation.z;
        scratchDir.set(Math.cos(worldAngle), Math.sin(worldAngle), 0);
        node.worldTip
          .copy(node.exitLocal)
          .addScaledVector(scratchDir, labelDist)
          .applyMatrix4(assembly.matrixWorld);

        node.worldExit.project(camera);
        node.worldTip.project(camera);

        const exPx = (node.worldExit.x * 0.5 + 0.5) * viewWidth;
        const eyPx = (-node.worldExit.y * 0.5 + 0.5) * viewHeight;
        let ax = (node.worldTip.x * 0.5 + 0.5) * viewWidth;
        let ay = (-node.worldTip.y * 0.5 + 0.5) * viewHeight;

        const angle = Math.atan2(ay - eyPx, ax - exPx);
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);

        const labelW =
          labelWidthsRef.current[i] ||
          span.offsetWidth ||
          PRISM_RAYS[i].label.length * 8.4;

        // Slide anchor backward along the exact beam line if right edge would clip
        const maxRight = viewWidth - padX;
        const rightEndX = ax + labelW * cosA;
        if (rightEndX > maxRight && cosA > 0.1) {
          const shiftBack = (rightEndX - maxRight) / cosA;
          const distFromExit = Math.hypot(ax - exPx, ay - eyPx);
          const allowedShift = Math.min(shiftBack, Math.max(0, distFromExit - 18));
          ax -= allowedShift * cosA;
          ay -= allowedShift * sinA;
        }

        // Slide along beam if bottom edge on mobile would cross into hero text zone
        const labelBottomY = Math.max(ay, ay + labelW * sinA);
        if (labelBottomY > padBottom && sinA > 0.05) {
          const shiftBackY = (labelBottomY - padBottom) / sinA;
          const distFromExit = Math.hypot(ax - exPx, ay - eyPx);
          const allowedShift = Math.min(shiftBackY, Math.max(0, distFromExit - 16));
          ax -= allowedShift * cosA;
          ay -= allowedShift * sinA;
        }

        // Final safe boundary clamp
        const safeMaxX = Math.max(padX, maxRight - Math.max(0, labelW * cosA));
        ax = THREE.MathUtils.clamp(ax, padX, safeMaxX);

        const minTopY = padTop + Math.max(0, -labelW * sinA) + 14;
        const maxBaseY = Math.max(minTopY, padBottom - Math.max(0, labelW * sinA));
        ay = THREE.MathUtils.clamp(ay, minTopY, maxBaseY);

        if (isNarrow && prevAnchorY > -Infinity && ay - prevAnchorY < 18) {
          ay = Math.min(maxBaseY, prevAnchorY + 18);
        }
        prevAnchorY = ay;

        span.style.transform = `translate(${ax.toFixed(2)}px, ${ay.toFixed(
          2
        )}px) rotate(${angle.toFixed(5)}rad) translateY(calc(-100% - 3px))`;
      }
    };

    const updateLayout = () => {
      viewWidth = host.clientWidth || window.innerWidth;
      viewHeight = host.clientHeight || window.innerHeight;
      if (viewWidth === 0 || viewHeight === 0) return;

      const currentDpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(currentDpr);
      renderer.setSize(viewWidth, viewHeight, false);

      camera.aspect = viewWidth / viewHeight;
      camera.updateProjectionMatrix();

      const vFovRad = THREE.MathUtils.degToRad(camera.fov);
      const visH = 2 * Math.tan(vFovRad / 2) * camera.position.z;
      const visW = visH * camera.aspect;

      const isNarrow = viewWidth < 640;
      if (isNarrow) {
        // Place prism in upper sky (~16% height, left-center) strictly above mobile hero text
        assembly.position.set(-visW * 0.29, visH * 0.34, 0);
        currentPrismScale = THREE.MathUtils.clamp(visW * 0.145, 0.44, 0.62);
      } else {
        // Place prism in clean open space to the right of MAHIR DYAN on desktop
        assembly.position.set(visW * 0.23, visH * 0.08, 0);
        currentPrismScale = THREE.MathUtils.clamp(visW * 0.098, 0.72, 1.22);
      }
      assembly.scale.setScalar(currentPrismScale);

      // Update beam fan geometry & spread between mobile & desktop
      for (let i = 0; i < rayNodes.length; i++) {
        const node = rayNodes[i];
        const exitY = isNarrow
          ? THREE.MathUtils.lerp(0.46, -0.26, node.t)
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

        node.beamGroup.position.set(exitX, exitY, 0.02);
        node.beamGroup.rotation.z = isNarrow
          ? -node.mobileAngle
          : -node.desktopAngle;
      }

      if (prefersReducedMotion || rafId === null) {
        prismRig.rotation.set(0.2, -0.28, 0.03);
        renderer.render(scene, camera);
        projectLabels();
      }
    };

    updateLayout();

    const resizeObserver = new ResizeObserver(updateLayout);
    resizeObserver.observe(host);

    const renderFrame = (now: number) => {
      const dt = Math.min(now - lastTickMs, 64);
      lastTickMs = now;
      activeElapsedMs += dt;
      const elapsedSec = activeElapsedMs * 0.001;
      const isNarrow = viewWidth < 640;

      if (!prefersReducedMotion) {
        pointerSmooth.x += (pointerTarget.x - pointerSmooth.x) * 0.055;
        pointerSmooth.y += (pointerTarget.y - pointerSmooth.y) * 0.055;

        const breath = Math.sin(elapsedSec * 0.75);
        const sway = Math.cos(elapsedSec * 0.52);

        prismRig.rotation.x = 0.2 + breath * 0.05 + pointerSmooth.y * 0.08;
        prismRig.rotation.y = -0.28 + sway * 0.07 + pointerSmooth.x * 0.11;
        prismRig.rotation.z = 0.03 + Math.sin(elapsedSec * 0.4) * 0.025;

        // Subtle optical dispersion micro-modulation
        for (let i = 0; i < rayNodes.length; i++) {
          const node = rayNodes[i];
          const baseWorldAngle = isNarrow
            ? -node.mobileAngle
            : -node.desktopAngle;
          const micro = pointerSmooth.y * 0.022 + breath * 0.008;
          node.beamGroup.rotation.z = baseWorldAngle + micro * (0.4 + i * 0.08);
        }

        for (let i = 0; i < shaderUniformsTime.length; i++) {
          shaderUniformsTime[i].value = elapsedSec;
        }
      } else {
        prismRig.rotation.set(0.2, -0.28, 0.03);
      }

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
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (canHover) {
        window.removeEventListener("pointermove", handlePointerMove);
      }
      resizeObserver.disconnect();
      for (const item of disposables) {
        item.dispose();
      }
      renderer.dispose();
      if (canvas.parentElement === host) {
        host.removeChild(canvas);
      }
    };
  }, []);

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

  return (
    <div
      className={`absolute inset-0 transition-opacity duration-[1200ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        sceneReady ? "opacity-100" : "opacity-0"
      }`}
    >
      <div
        ref={hostRef}
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          overflow: "hidden",
          pointerEvents: "none",
        }}
      >
        {webglFallback && <CssPrismFallback viewport={viewport} />}
      </div>

      {/* Projected 7 spectral ray labels */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[5] overflow-hidden transition-opacity duration-300"
      >
        {PRISM_RAYS.map((ray, index) => {
          const fallbackTransform = webglFallback
            ? computeFallbackLabelTransform(
                index,
                ray.label,
                viewport.width,
                viewport.height
              )
            : undefined;

          return (
            <span
              key={ray.id}
              ref={(el) => {
                labelRefs.current[index] = el;
              }}
              data-on={labelsReady ? "true" : undefined}
              className="absolute left-0 top-0 origin-top-left whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.25em] opacity-0 transition-opacity duration-1000 data-[on=true]:opacity-90"
              style={{
                color: ray.color,
                textShadow: `0 0 12px ${ray.color}`,
                transform: fallbackTransform,
              }}
            >
              {ray.label}
            </span>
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
  const isNarrow = width < 640;
  const originX = isNarrow ? width * 0.26 : width * 0.68;
  const originY = isNarrow ? height * 0.16 : height * 0.48;
  const angle = getDispersionAngle(index, PRISM_RAYS.length, isNarrow);
  const spreadY = (index - 3) * (isNarrow ? 10 : 20);
  const beamDist = isNarrow ? 98 : 165;

  let ax = originX + Math.cos(angle) * beamDist;
  let ay = originY + spreadY + Math.sin(angle) * beamDist;

  const estW = label.length * 8.4;
  const cosA = Math.cos(angle);
  const maxX = width - 16 - Math.max(0, estW * cosA);
  ax = Math.min(Math.max(12, ax), Math.max(12, maxX));
  const maxY = isNarrow ? height * 0.3 : height - 76;
  ay = Math.min(Math.max(24, ay), maxY);

  return `translate(${ax.toFixed(2)}px, ${ay.toFixed(
    2
  )}px) rotate(${angle.toFixed(5)}rad) translateY(calc(-100% - 3px))`;
}

function CssPrismFallback({
  viewport,
}: {
  viewport: { width: number; height: number };
}) {
  const isNarrow = viewport.width < 640;
  const prismLeft = isNarrow ? "21%" : "65%";
  const prismTop = isNarrow ? "16%" : "48%";

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {/* Incident white ray */}
      <div
        className="absolute h-[2px] origin-right bg-gradient-to-r from-transparent via-white/70 to-white shadow-[0_0_16px_rgba(255,255,255,0.8)]"
        style={{
          right: isNarrow ? "79%" : "35%",
          top: prismTop,
          width: isNarrow ? "25%" : "68%",
          transform: "translateY(-50%) rotate(-4deg)",
        }}
      />

      {/* Dispersed CSS spectral rays */}
      {PRISM_RAYS.map((ray, index) => {
        const angle = getDispersionAngle(index, PRISM_RAYS.length, isNarrow);
        const offsetY = (index - 3) * (isNarrow ? 6 : 9);
        return (
          <div
            key={ray.id}
            className="absolute h-[2px] origin-left opacity-80 blur-[0.4px]"
            style={{
              left: prismLeft,
              top: `calc(${prismTop} + ${offsetY}px)`,
              width: isNarrow ? "76%" : "38%",
              background: `linear-gradient(90deg, ${ray.color}, ${ray.color}88 45%, transparent 100%)`,
              boxShadow: `0 0 14px ${ray.color}`,
              transform: `rotate(${angle}rad)`,
            }}
          />
        );
      })}

      {/* Translucent glass triangle SVG */}
      <svg
        viewBox="0 0 160 150"
        className={`absolute -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_0_28px_rgba(125,211,252,0.22)] ${
          isNarrow ? "w-20" : "w-44"
        }`}
        style={{ left: prismLeft, top: prismTop }}
        fill="none"
      >
        <defs>
          <linearGradient id="prismGlassGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.34" />
            <stop offset="48%" stopColor="#7dd3fc" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#c084fc" stopOpacity="0.24" />
          </linearGradient>
        </defs>
        <polygon
          points="80,10 148,132 12,132"
          fill="url(#prismGlassGrad)"
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="1.5"
        />
      </svg>
    </div>
  );
}

export default PrismCanvas;
