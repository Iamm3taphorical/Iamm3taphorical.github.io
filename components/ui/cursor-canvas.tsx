"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useTheme } from "next-themes";

interface NodePoint {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface LineTrail {
  spring: number;
  friction: number;
  nodes: NodePoint[];
}

interface TrailConfig {
  friction: number;
  trails: number;
  size: number;
  dampening: number;
  tension: number;
  targetFPS: number;
  lineWidth: number;
  darkOpacity: number;
  lightOpacity: number;
}

const POINTER_INACTIVITY_MS = 2200;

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

function getTrailConfig(width: number): TrailConfig {
  const isTouchOnly =
    typeof window !== "undefined" &&
    (window.matchMedia?.("(hover: none)").matches ?? false);
  const isMobile = width < 768 || isTouchOnly;

  return {
    friction: 0.5,
    trails: isMobile ? 18 : 36,
    size: isMobile ? 20 : 28,
    dampening: 0.025,
    tension: 0.99,
    targetFPS: isMobile ? 24 : 30,
    lineWidth: isMobile ? 3 : 3.5,
    darkOpacity: isMobile ? 0.016 : 0.014,
    lightOpacity: isMobile ? 0.026 : 0.022,
  };
}

function createLines(
  config: TrailConfig,
  originX: number,
  originY: number
): LineTrail[] {
  const lines: LineTrail[] = [];
  for (let i = 0; i < config.trails; i++) {
    const springBase = 0.39 + (i / config.trails) * 0.09;
    const spring = springBase + 0.04 * Math.random() - 0.02;
    const friction = config.friction + 0.036 * Math.random() - 0.018;
    const nodes: NodePoint[] = [];
    for (let j = 0; j < config.size; j++) {
      nodes.push({ x: originX, y: originY, vx: 0, vy: 0 });
    }
    lines.push({ spring, friction, nodes });
  }
  return lines;
}

function computeAutonomousTarget(
  time: number,
  width: number,
  height: number
): { x: number; y: number } {
  const isNarrow = width < 640;
  const cx = width * (isNarrow ? 0.5 : 0.54);
  const cy = height * (isNarrow ? 0.34 : 0.48);
  const rx = width * (isNarrow ? 0.34 : 0.36);
  const ry = height * (isNarrow ? 0.2 : 0.31);

  const x =
    cx +
    rx *
      (0.62 * Math.sin(time * 1.0 + 0.3) +
        0.27 * Math.cos(time * 1.71 - 0.9) +
        0.11 * Math.sin(time * 2.57 + 1.8));
  const y =
    cy +
    ry *
      (0.6 * Math.sin(time * 1.34 + 1.1) +
        0.28 * Math.cos(time * 0.81 + 2.2) +
        0.12 * Math.cos(time * 2.23 - 0.6));

  return { x, y };
}

export function CursorCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { resolvedTheme } = useTheme();
  const domIsDark = useSyncExternalStore(
    subscribeThemeClass,
    getIsDarkSnapshot,
    getIsDarkServerSnapshot
  );
  const isDark = resolvedTheme ? resolvedTheme === "dark" : domIsDark;
  const isDarkRef = useRef(isDark);

  useEffect(() => {
    isDarkRef.current = isDark;
  }, [isDark]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia("(hover: none)").matches) {
      canvas.style.display = "none";
      return;
    }

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const motionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let reducedMotion = motionQuery?.matches ?? false;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let config = getTrailConfig(width);

    let autoTime = Math.random() * 12;
    const initialTarget = computeAutonomousTarget(autoTime, width, height);
    const pos = { x: initialTarget.x, y: initialTarget.y };
    const pointerPos = { x: initialTarget.x, y: initialTarget.y };

    let mode: "auto" | "pointer" = "auto";
    let lastInputTime = 0;
    let autoTransitionStart = 0;

    let huePhase = Math.random() * Math.PI * 2;
    const hueOffset = 285;
    const hueAmplitude = 85;

    let lines = createLines(config, pos.x, pos.y);
    let rafId: number | null = null;
    let frameTimeoutId: number | null = null;
    let scrollResumeTimeoutId: number | null = null;
    let lastFrameTime = performance.now();

    const updateStep = () => {
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        let spring = line.spring;
        const first = line.nodes[0];

        first.vx += (pos.x - first.x) * spring;
        first.vy += (pos.y - first.y) * spring;

        for (let j = 0; j < line.nodes.length; j++) {
          const node = line.nodes[j];
          if (j > 0) {
            const prev = line.nodes[j - 1];
            node.vx += (prev.x - node.x) * spring;
            node.vy += (prev.y - node.y) * spring;
            node.vx += prev.vx * config.dampening;
            node.vy += prev.vy * config.dampening;
          }

          node.vx *= line.friction;
          node.vy *= line.friction;
          node.x += node.vx;
          node.y += node.vy;
          spring *= config.tension;
        }
      }
    };

    const prewarmLines = () => {
      for (let w = 0; w < 24; w++) {
        autoTime += 0.012;
        const target = computeAutonomousTarget(autoTime, width, height);
        pos.x += (target.x - pos.x) * 0.25;
        pos.y += (target.y - pos.y) * 0.25;
        updateStep();
      }
    };

    const resizeCanvas = () => {
      const nextWidth = window.innerWidth;
      const nextHeight = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      width = nextWidth;
      height = nextHeight;

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const nextConfig = getTrailConfig(width);
      if (
        nextConfig.trails !== config.trails ||
        nextConfig.size !== config.size
      ) {
        config = nextConfig;
        lines = createLines(config, pos.x, pos.y);
        prewarmLines();
      } else {
        config = nextConfig;
      }
    };

    prewarmLines();

    const drawLines = (hue: number) => {
      const dark = isDarkRef.current;
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, width + 2, height + 2);
      ctx.globalCompositeOperation = dark ? "lighter" : "source-over";

      const baseOpacity = dark ? config.darkOpacity : config.lightOpacity;
      const effectiveOpacity = mode === "auto" ? baseOpacity * 0.7 : baseOpacity;
      const normalizedHue = ((Math.round(hue) % 360) + 360) % 360;
      ctx.strokeStyle = dark
        ? `hsla(${normalizedHue}, 100%, 58%, ${effectiveOpacity})`
        : `hsla(${normalizedHue}, 88%, 44%, ${effectiveOpacity})`;
      ctx.lineWidth = config.lineWidth;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      for (let i = 0; i < lines.length; i++) {
        const nodes = lines[i].nodes;
        if (nodes.length < 3) continue;

        ctx.beginPath();
        ctx.moveTo(nodes[0].x, nodes[0].y);

        for (let j = 1; j < nodes.length - 2; j++) {
          const node = nodes[j];
          const next = nodes[j + 1];
          const midX = 0.5 * (node.x + next.x);
          const midY = 0.5 * (node.y + next.y);
          ctx.quadraticCurveTo(node.x, node.y, midX, midY);
        }

        const secondLast = nodes[nodes.length - 2];
        const last = nodes[nodes.length - 1];
        ctx.quadraticCurveTo(secondLast.x, secondLast.y, last.x, last.y);
        ctx.stroke();
      }
    };

    const render = (now: number) => {
      rafId = null;
      if (reducedMotion || document.hidden) {
        return;
      }

      const elapsed = now - lastFrameTime;
      const frameInterval = 1000 / config.targetFPS;

      if (elapsed < frameInterval) {
        frameTimeoutId = window.setTimeout(() => {
          frameTimeoutId = null;
          if (!reducedMotion && !document.hidden) {
            rafId = window.requestAnimationFrame(render);
          }
        }, frameInterval - elapsed);
        return;
      }

      const clampedDt = Math.min(elapsed, 64);
      lastFrameTime = now - (elapsed % frameInterval);

      // Switch smoothly back to autonomous wandering after inactivity
      if (mode === "pointer" && now - lastInputTime > POINTER_INACTIVITY_MS) {
        mode = "auto";
        autoTransitionStart = now;
      }

      if (mode === "auto") {
        autoTime += clampedDt * 0.00072;
        const target = computeAutonomousTarget(autoTime, width, height);
        const transitionProgress = Math.min(
          1,
          (now - autoTransitionStart) / 1400
        );
        const lerp = 0.035 + transitionProgress * 0.14;
        pos.x += (target.x - pos.x) * lerp;
        pos.y += (target.y - pos.y) * lerp;
      } else {
        pos.x += (pointerPos.x - pos.x) * 0.42;
        pos.y += (pointerPos.y - pos.y) * 0.42;
      }

      huePhase += clampedDt * 0.00018;
      const hue = hueOffset + Math.sin(huePhase) * hueAmplitude;

      const substeps = Math.min(2, Math.max(1, Math.round(clampedDt / 16.67)));
      for (let s = 0; s < substeps; s++) {
        updateStep();
      }
      drawLines(hue);

      rafId = window.requestAnimationFrame(render);
    };

    const startLoop = () => {
      if (
        reducedMotion ||
        document.hidden ||
        rafId !== null ||
        frameTimeoutId !== null
      )
        return;
      canvas.style.display = "block";
      lastFrameTime = performance.now();
      rafId = window.requestAnimationFrame(render);
    };

    const stopLoop = (clearCanvas: boolean) => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (frameTimeoutId !== null) {
        window.clearTimeout(frameTimeoutId);
        frameTimeoutId = null;
      }
      if (clearCanvas) {
        ctx.globalCompositeOperation = "source-over";
        ctx.clearRect(0, 0, width + 2, height + 2);
      }
    };

    const activatePointerAt = (x: number, y: number) => {
      pointerPos.x = x;
      pointerPos.y = y;
      mode = "pointer";
      lastInputTime = performance.now();
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      activatePointerAt(event.clientX, event.clientY);
    };

    const handleMouseMove = (event: MouseEvent) => {
      // Fallback for browsers without PointerEvent pointerType differentiation
      if ("PointerEvent" in window) return;
      activatePointerAt(event.clientX, event.clientY);
    };

    const handleTouchStart = (event: TouchEvent) => {
      if (event.touches.length === 0) return;
      activatePointerAt(event.touches[0].clientX, event.touches[0].clientY);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopLoop(false);
      } else {
        startLoop();
      }
    };

    const handleScroll = () => {
      stopLoop(true);
      if (scrollResumeTimeoutId !== null) {
        window.clearTimeout(scrollResumeTimeoutId);
      }
      scrollResumeTimeoutId = window.setTimeout(() => {
        scrollResumeTimeoutId = null;
        startLoop();
      }, 180);
    };

    const handleMotionChange = (event: MediaQueryListEvent) => {
      reducedMotion = event.matches;
      if (reducedMotion) {
        stopLoop(true);
        canvas.style.display = "none";
      } else {
        startLoop();
      }
    };

    resizeCanvas();

    window.addEventListener("resize", resizeCanvas, { passive: true });
    window.addEventListener("orientationchange", resizeCanvas, {
      passive: true,
    });
    document.addEventListener("pointermove", handlePointerMove, {
      passive: true,
    });
    document.addEventListener("mousemove", handleMouseMove, { passive: true });
    document.addEventListener("touchstart", handleTouchStart, {
      passive: true,
    });
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("scroll", handleScroll, { passive: true });
    motionQuery?.addEventListener("change", handleMotionChange);

    if (reducedMotion) {
      canvas.style.display = "none";
    } else {
      startLoop();
    }

    return () => {
      stopLoop(true);
      if (scrollResumeTimeoutId !== null) {
        window.clearTimeout(scrollResumeTimeoutId);
      }
      window.removeEventListener("resize", resizeCanvas);
      window.removeEventListener("orientationchange", resizeCanvas);
      window.removeEventListener("scroll", handleScroll);
      document.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("touchstart", handleTouchStart);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      motionQuery?.removeEventListener("change", handleMotionChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[4] h-full w-full"
      style={{ mixBlendMode: isDark ? "screen" : "normal" }}
    />
  );
}

export default CursorCanvas;
