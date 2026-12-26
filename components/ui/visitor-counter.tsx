"use client";

import { useEffect, useRef, useState } from "react";
import {
  GITHUB_PROFILE_BASELINE,
  VISITOR_COUNTER_CONFIG,
} from "@/lib/portfolio-data";

interface VisitorResult {
  previousVisits: number;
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
    const previousVisits = readCachedVisits();
    const { apiBaseUrl, namespace, key, githubProfileBaseline } =
      VISITOR_COUNTER_CONFIG;
    const baseline = Math.max(GITHUB_PROFILE_BASELINE, githubProfileBaseline);
    const path = `${encodeURIComponent(namespace)}/${encodeURIComponent(key)}`;
    const hitUrl = `${apiBaseUrl}/hit/${path}`;

    try {
      const response = await fetch(hitUrl, { cache: "no-store" });

      if (!response.ok) {
        throw new Error(`Visitor counter returned HTTP ${response.status}`);
      }

      const data = (await response.json()) as { value?: unknown };
      const parsedValue = Number(data?.value ?? 0);
      const safeCount =
        Number.isFinite(parsedValue) && parsedValue > 0
          ? Math.floor(parsedValue)
          : 0;
      const totalVisits = Math.max(baseline, baseline + safeCount);

      writeCachedVisits(totalVisits);

      return { previousVisits, totalVisits, isLive: true };
    } catch {
      return {
        previousVisits,
        totalVisits: Math.max(baseline, previousVisits),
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
  const displayCountRef = useRef<number>(GITHUB_PROFILE_BASELINE);
  const hasSeededFromCacheRef = useRef<boolean>(false);

  useEffect(() => {
    let active = true;
    let settled = false;

    const cachedBeforeFetch = readCachedVisits();
    const seedFrameId = window.requestAnimationFrame(() => {
      if (!active || settled || hasSeededFromCacheRef.current) return;
      hasSeededFromCacheRef.current = true;
      if (cachedBeforeFetch > GITHUB_PROFILE_BASELINE) {
        displayCountRef.current = cachedBeforeFetch;
        setDisplayCount(cachedBeforeFetch);
        setCount(cachedBeforeFetch);
      }
    });

    fetchVisitorCountOnce().then((result) => {
      if (!active) return;
      settled = true;
      window.cancelAnimationFrame(seedFrameId);

      const safeTotal = Number.isFinite(result.totalVisits)
        ? Math.max(GITHUB_PROFILE_BASELINE, Math.floor(result.totalVisits))
        : GITHUB_PROFILE_BASELINE;
      const safePrevious = Number.isFinite(result.previousVisits)
        ? Math.max(GITHUB_PROFILE_BASELINE, Math.floor(result.previousVisits))
        : GITHUB_PROFILE_BASELINE;

      if (!hasSeededFromCacheRef.current) {
        hasSeededFromCacheRef.current = true;
        if (safePrevious !== safeTotal) {
          displayCountRef.current = safePrevious;
          setDisplayCount(safePrevious);
        }
      }

      setCount(safeTotal);
      setIsLive(result.isLive);
    });

    return () => {
      active = false;
      window.cancelAnimationFrame(seedFrameId);
    };
  }, []);

  useEffect(() => {
    const startValue = displayCountRef.current;
    if (startValue === count) {
      return;
    }

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let frameId = 0;

    if (prefersReducedMotion) {
      frameId = window.requestAnimationFrame(() => {
        displayCountRef.current = count;
        setDisplayCount(count);
      });
      return () => window.cancelAnimationFrame(frameId);
    }

    const delta = count - startValue;
    const duration = Math.abs(delta) <= 2 ? 480 : 650;
    const startTime = performance.now();
    let lastCommitted = startValue;

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextValue = Math.round(startValue + delta * eased);

      if (nextValue !== lastCommitted) {
        lastCommitted = nextValue;
        displayCountRef.current = nextValue;
        setDisplayCount(nextValue);
      }

      if (progress < 1) {
        frameId = window.requestAnimationFrame(step);
      } else if (lastCommitted !== count) {
        displayCountRef.current = count;
        setDisplayCount(count);
      }
    };

    frameId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frameId);
  }, [count]);

  const formattedCount = displayCount.toLocaleString("en-US");

  if (compact) {
    return (
      <span
        className="label-mono inline-flex items-center gap-2 rounded-full border border-(--border-glass) bg-(--surface-glass) px-3.5 py-1.5 text-(--ink-secondary) shadow-(--shadow-card) backdrop-blur-md"
        aria-label={`Portfolio visits: ${formattedCount} plus`}
      >
        <span aria-hidden="true" className="relative flex size-2">
          <span className="absolute inline-flex h-full w-full rounded-full bg-(--badge-emerald-text)/55 motion-safe:animate-ping" />
          <span className="relative inline-flex size-2 rounded-full bg-(--badge-emerald-text) shadow-[0_0_8px_var(--badge-emerald-text)]" />
        </span>
        <span>
          Visits ·{" "}
          <span className="tabular-nums text-(--ink-primary)">
            {formattedCount}+
          </span>
        </span>
      </span>
    );
  }

  return (
    <div
      data-glass="true"
      className="relative overflow-hidden rounded-3xl border border-(--border-glass) bg-(--surface-glass) p-6 shadow-(--shadow-card) backdrop-blur-xl sm:p-7"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-(--hairline-top) to-transparent"
      />

      <div className="flex items-center justify-between gap-3">
        <span className="label-mono text-(--ink-muted)">Portfolio Visits</span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-(--badge-emerald-border) bg-(--badge-emerald-bg) px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-(--badge-emerald-text)">
          <span aria-hidden="true" className="relative flex size-1.5">
            <span className="absolute inline-flex h-full w-full rounded-full bg-(--badge-emerald-text)/60 motion-safe:animate-ping" />
            <span className="relative inline-flex size-1.5 rounded-full bg-(--badge-emerald-text) shadow-[0_0_8px_var(--badge-emerald-text)]" />
          </span>
          {isLive ? "Live" : "Seeded"}
        </span>
      </div>

      <div className="mt-4 flex items-baseline gap-2">
        <span
          className="font-display text-4xl font-light tracking-[0.02em] text-(--ink-primary) tabular-nums sm:text-5xl"
          aria-live="polite"
        >
          {formattedCount}
        </span>
        <span className="font-mono text-xs uppercase tracking-[0.2em] text-(--badge-sky-text)">
          +
        </span>
      </div>

      <p className="mt-3 font-mono text-xs leading-relaxed text-(--ink-muted)">
        Live global counter · Seeded from GitHub profile visits (
        {GITHUB_PROFILE_BASELINE.toLocaleString("en-US")})
      </p>
    </div>
  );
}
