"use client";

import { useEffect, useState } from "react";
import {
  GITHUB_PROFILE_BASELINE,
  VISITOR_COUNTER_CONFIG,
} from "@/lib/portfolio-data";

interface VisitorResult {
  totalVisits: number;
  isLive: boolean;
}

let inFlightVisitRequest: Promise<VisitorResult> | null = null;

function readCachedVisits(): number {
  if (typeof window === "undefined") {
    return GITHUB_PROFILE_BASELINE;
  }

  try {
    const raw = window.localStorage.getItem(
      VISITOR_COUNTER_CONFIG.localStorageKey
    );
    const parsed = raw ? Number(raw) : NaN;
    if (Number.isFinite(parsed) && parsed >= GITHUB_PROFILE_BASELINE) {
      return Math.floor(parsed);
    }
  } catch {
    // Ignore storage access failures in restricted browsing contexts.
  }

  return GITHUB_PROFILE_BASELINE;
}

function writeCachedVisits(totalVisits: number): void {
  try {
    window.localStorage.setItem(
      VISITOR_COUNTER_CONFIG.localStorageKey,
      String(totalVisits)
    );
  } catch {
    // Ignore storage write failures.
  }
}

function fetchVisitorCountOnce(): Promise<VisitorResult> {
  if (inFlightVisitRequest) {
    return inFlightVisitRequest;
  }

  inFlightVisitRequest = (async (): Promise<VisitorResult> => {
    const cachedCount = readCachedVisits();
    const {
      apiBaseUrl,
      namespace,
      key,
      githubProfileBaseline,
      sessionStorageKey,
    } = VISITOR_COUNTER_CONFIG;
    const baseline = Math.max(GITHUB_PROFILE_BASELINE, githubProfileBaseline);
    const path = `${encodeURIComponent(namespace)}/${encodeURIComponent(key)}`;
    const hitUrl = `${apiBaseUrl}/hit/${path}`;
    const getUrl = `${apiBaseUrl}/get/${path}`;

    let alreadyCounted = false;
    try {
      alreadyCounted = Boolean(window.sessionStorage.getItem(sessionStorageKey));
    } catch {
      alreadyCounted = false;
    }

    try {
      let hitTriggered = !alreadyCounted;
      let response = await fetch(alreadyCounted ? getUrl : hitUrl, {
        cache: "no-store",
      });

      if (alreadyCounted && response.status === 404) {
        hitTriggered = true;
        response = await fetch(hitUrl, { cache: "no-store" });
      }

      if (!response.ok) {
        throw new Error(`Visitor counter returned HTTP ${response.status}`);
      }

      const data = (await response.json()) as { value?: unknown };
      const parsedValue = Number(data?.value ?? 0);
      const safeCount =
        Number.isFinite(parsedValue) && parsedValue > 0
          ? Math.floor(parsedValue)
          : 0;
      const totalVisits = Math.max(baseline, baseline + safeCount, cachedCount);

      if (hitTriggered) {
        try {
          window.sessionStorage.setItem(sessionStorageKey, "1");
        } catch {
          // Ignore sessionStorage errors.
        }
      }

      writeCachedVisits(totalVisits);

      return { totalVisits, isLive: true };
    } catch {
      return {
        totalVisits: Math.max(GITHUB_PROFILE_BASELINE, cachedCount),
        isLive: false,
      };
    }
  })();

  return inFlightVisitRequest;
}

export function VisitorCounter({ compact = false }: { compact?: boolean }) {
  const [count, setCount] = useState<number>(GITHUB_PROFILE_BASELINE);
  const [displayCount, setDisplayCount] = useState<number>(
    GITHUB_PROFILE_BASELINE
  );
  const [isLive, setIsLive] = useState<boolean>(false);

  useEffect(() => {
    let active = true;

    fetchVisitorCountOnce().then((result) => {
      if (!active) return;
      const safeTotal = Number.isFinite(result.totalVisits)
        ? Math.max(GITHUB_PROFILE_BASELINE, Math.floor(result.totalVisits))
        : GITHUB_PROFILE_BASELINE;
      setCount(safeTotal);
      setIsLive(result.isLive);
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (displayCount === count) {
      return;
    }

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let frameId = 0;
    const startValue = displayCount;
    const delta = count - startValue;

    if (prefersReducedMotion || Math.abs(delta) <= 1) {
      frameId = window.requestAnimationFrame(() => {
        setDisplayCount(count);
      });
      return () => window.cancelAnimationFrame(frameId);
    }

    const duration = 650;
    const startTime = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayCount(Math.round(startValue + delta * eased));
      if (progress < 1) {
        frameId = window.requestAnimationFrame(step);
      }
    };

    frameId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frameId);
  }, [count, displayCount]);

  const formattedCount = displayCount.toLocaleString("en-US");

  if (compact) {
    return (
      <span
        className="label-mono inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-1.5 text-white/75 backdrop-blur-md"
        aria-label={`Portfolio visits: ${formattedCount} plus`}
      >
        <span aria-hidden="true" className="relative flex size-2">
          <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400/60 motion-safe:animate-ping" />
          <span className="relative inline-flex size-2 rounded-full bg-cyan-300 shadow-[0_0_10px_#34d399]" />
        </span>
        <span>
          Visits ·{" "}
          <span className="tabular-nums text-white">{formattedCount}+</span>
        </span>
      </span>
    );
  }

  return (
    <div
      data-glass="true"
      className="relative overflow-hidden rounded-3xl border border-white/15 bg-white/[0.04] p-6 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_20px_50px_-24px_rgba(0,0,0,0.7)] sm:p-7"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent"
      />

      <div className="flex items-center justify-between gap-3">
        <span className="label-mono text-white/55">Portfolio Visits</span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-emerald-300">
          <span aria-hidden="true" className="relative flex size-1.5">
            <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400/75 motion-safe:animate-ping" />
            <span className="relative inline-flex size-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
          </span>
          {isLive ? "Live" : "Seeded"}
        </span>
      </div>

      <div className="mt-4 flex items-baseline gap-2">
        <span
          className="font-display text-4xl font-light tracking-[0.02em] text-white tabular-nums sm:text-5xl"
          aria-live="polite"
        >
          {formattedCount}
        </span>
        <span className="font-mono text-xs uppercase tracking-[0.2em] text-cyan-300/80">
          +
        </span>
      </div>

      <p className="mt-3 font-mono text-xs leading-relaxed text-white/55">
        Live global counter · Seeded from GitHub profile visits (
        {GITHUB_PROFILE_BASELINE.toLocaleString("en-US")})
      </p>
    </div>
  );
}
