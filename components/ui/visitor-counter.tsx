"use client";

import { useEffect, useRef, useState } from "react";
import {
  GITHUB_PROFILE_BASELINE,
  VISITOR_COUNTER_CONFIG,
} from "@/lib/portfolio-data";

interface VisitorHitResult {
  totalVisits: number;
  isLive: boolean;
}

const BASELINE = Math.max(
  GITHUB_PROFILE_BASELINE,
  VISITOR_COUNTER_CONFIG.githubProfileBaseline
);
const STRICT_MODE_DEDUPE_WINDOW_MS = 500;
const COUNTED_SESSION_VALUE = "true";

let inFlightHitRequest: Promise<VisitorHitResult> | null = null;
let sessionVisitCountedInMemory = false;
let lastHitDedupeEntry: {
  startedAt: number;
  promise: Promise<VisitorHitResult>;
} | null = null;

function hasCountedCurrentSessionVisit(): boolean {
  if (sessionVisitCountedInMemory) {
    return true;
  }

  try {
    return (
      window.sessionStorage.getItem(VISITOR_COUNTER_CONFIG.sessionStorageKey) ===
      COUNTED_SESSION_VALUE
    );
  } catch {
    return false;
  }
}

function markCurrentSessionVisitCounted(): void {
  sessionVisitCountedInMemory = true;

  try {
    window.sessionStorage.setItem(
      VISITOR_COUNTER_CONFIG.sessionStorageKey,
      COUNTED_SESSION_VALUE
    );
  } catch {
    // The in-memory guard still prevents duplicate hits during this page load.
  }
}

function clearCurrentSessionVisitCounted(): void {
  sessionVisitCountedInMemory = false;

  try {
    window.sessionStorage.removeItem(VISITOR_COUNTER_CONFIG.sessionStorageKey);
  } catch {
    // A later page load can retry the count when storage is unavailable.
  }
}

function readCachedVisits(): number | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(
      VISITOR_COUNTER_CONFIG.localStorageKey
    );
    if (!raw || raw.trim() === "") {
      return null;
    }
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= BASELINE) {
      return Math.floor(parsed);
    }
  } catch {
    // Ignore storage access errors in restricted browsing contexts.
  }

  return null;
}

function writeCachedVisits(totalVisits: number): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(
      VISITOR_COUNTER_CONFIG.localStorageKey,
      String(totalVisits)
    );
  } catch {
    // Ignore storage write errors in restricted browsing contexts.
  }
}

function buildCountUrl(operation: "get" | "hit"): string {
  const { apiBaseUrl, namespace, key } = VISITOR_COUNTER_CONFIG;
  const path = `${encodeURIComponent(namespace)}/${encodeURIComponent(key)}`;
  const cacheBust =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

  // Query param cache-busting avoids custom headers that trigger CORS preflight.
  return `${apiBaseUrl}/${operation}/${path}?_cb=${encodeURIComponent(cacheBust)}`;
}

function parseCounterValue(rawValue: unknown): number {
  if (typeof rawValue === "number") {
    return rawValue;
  }
  if (typeof rawValue === "string" && rawValue.trim() !== "") {
    return Number(rawValue);
  }
  return NaN;
}

function fetchLiveVisitorCount(forceRefresh = false): Promise<VisitorHitResult> {
  if (inFlightHitRequest) {
    return inFlightHitRequest;
  }

  const now = Date.now();
  if (
    !forceRefresh &&
    lastHitDedupeEntry &&
    now - lastHitDedupeEntry.startedAt < STRICT_MODE_DEDUPE_WINDOW_MS
  ) {
    return lastHitDedupeEntry.promise;
  }

  const shouldCountVisit = !hasCountedCurrentSessionVisit();
  if (shouldCountVisit) {
    markCurrentSessionVisitCounted();
  }

  const request = (async (): Promise<VisitorHitResult> => {
    try {
      const response = await fetch(
        buildCountUrl(shouldCountVisit ? "hit" : "get"),
        {
          method: "GET",
          cache: "no-store",
          mode: "cors",
          credentials: "omit",
        }
      );

      if (!response.ok) {
        throw new Error(`Visitor counter returned HTTP ${response.status}`);
      }

      const data = (await response.json()) as { value?: unknown };
      const parsedValue = parseCounterValue(data?.value);

      if (!Number.isFinite(parsedValue) || parsedValue < 0) {
        throw new Error("Visitor counter returned an invalid count payload");
      }

      // Live server count is authoritative; localStorage never caps or overrides it.
      const totalVisits = BASELINE + Math.floor(parsedValue);
      writeCachedVisits(totalVisits);

      return {
        totalVisits,
        isLive: true,
      };
    } catch {
      if (shouldCountVisit) {
        clearCurrentSessionVisitCounted();
      }

      const cached = readCachedVisits();
      return {
        totalVisits: cached !== null ? Math.max(BASELINE, cached) : BASELINE,
        isLive: false,
      };
    }
  })().finally(() => {
    if (inFlightHitRequest === request) {
      inFlightHitRequest = null;
    }
  });

  inFlightHitRequest = request;
  lastHitDedupeEntry = { startedAt: now, promise: request };
  return request;
}

export function VisitorCounter({ compact = false }: { compact?: boolean }) {
  const [count, setCount] = useState<number>(BASELINE);
  const [displayCount, setDisplayCount] = useState<number>(BASELINE);
  const [isLive, setIsLive] = useState<boolean>(false);

  const displayCountRef = useRef<number>(BASELINE);
  const hasLiveResultRef = useRef<boolean>(false);

  useEffect(() => {
    let active = true;

    const seedFrameId = window.requestAnimationFrame(() => {
      if (!active || hasLiveResultRef.current) {
        return;
      }

      const cached = readCachedVisits();
      if (cached !== null && cached > BASELINE) {
        displayCountRef.current = cached;
        setDisplayCount(cached);
        setCount(cached);
      }
    });

    const syncLiveCount = (forceRefresh: boolean) => {
      void fetchLiveVisitorCount(forceRefresh).then((result) => {
        if (!active) {
          return;
        }

        window.cancelAnimationFrame(seedFrameId);

        const safeTotal = Number.isFinite(result.totalVisits)
          ? Math.max(BASELINE, Math.floor(result.totalVisits))
          : BASELINE;

        if (result.isLive) {
          hasLiveResultRef.current = true;
          setCount(safeTotal);
          setIsLive(true);
          return;
        }

        setIsLive(false);
        if (!hasLiveResultRef.current) {
          setCount(safeTotal);
        }
      });
    };

    syncLiveCount(false);

    const handlePageShow = (event: PageTransitionEvent) => {
      if (!event.persisted || !active) {
        return;
      }
      // A bfcache restore refreshes the total without counting a second visit.
      syncLiveCount(true);
    };

    window.addEventListener("pageshow", handlePageShow);

    return () => {
      active = false;
      window.cancelAnimationFrame(seedFrameId);
      window.removeEventListener("pageshow", handlePageShow);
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
    const duration = Math.abs(delta) <= 2 ? 420 : 620;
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
  const accessibleCount = count.toLocaleString("en-US");
  const formattedBaseline = BASELINE.toLocaleString("en-US");
  const countStatus = isLive
    ? "live total"
    : count > BASELINE
      ? "cached total; live count unavailable"
      : "baseline only; live count unavailable";

  if (compact) {
    return (
      <span
        data-glass="true"
        data-live={isLive ? "true" : "false"}
        aria-label={`Profile and site visits: ${accessibleCount}`}
        title={`Profile and site visits: ${accessibleCount} (${countStatus}; includes ${formattedBaseline} GitHub profile baseline)`}
        className="relative inline-flex items-center gap-2 overflow-hidden rounded-full border border-(--border-glass) bg-(--surface-glass) px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.18em] text-(--ink-secondary) shadow-(--shadow-card) transition-colors duration-300"
      >
        <span aria-hidden="true" className="relative flex size-2 shrink-0">
          {isLive ? (
            <>
              <span className="absolute inline-flex h-full w-full rounded-full bg-(--badge-emerald-text)/55 motion-safe:animate-ping" />
              <span className="relative inline-flex size-2 rounded-full bg-(--badge-emerald-text) shadow-[0_0_8px_var(--badge-emerald-text)]" />
            </>
          ) : (
            <span className="relative inline-flex size-2 rounded-full bg-(--ink-subtle)" />
          )}
        </span>
        <span className="whitespace-nowrap">
          Visits ·{" "}
          <span className="font-medium tabular-nums text-(--ink-primary)">
            {formattedCount}
          </span>
        </span>
      </span>
    );
  }

  return (
    <div
      data-glass="true"
      data-live={isLive ? "true" : "false"}
      className="relative overflow-hidden rounded-3xl border border-(--border-glass) bg-(--surface-glass) p-6 shadow-(--shadow-card) sm:p-7"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-(--hairline-top) to-transparent"
      />

      <div className="flex items-center justify-between gap-3">
        <span className="label-mono text-(--ink-muted)">
          Profile &amp; Site Visits
        </span>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.2em] ${
            isLive
              ? "border-(--badge-emerald-border) bg-(--badge-emerald-bg) text-(--badge-emerald-text)"
              : "border-(--border-glass) bg-(--surface-pill) text-(--ink-muted)"
          }`}
        >
          <span aria-hidden="true" className="relative flex size-1.5">
            {isLive ? (
              <>
                <span className="absolute inline-flex h-full w-full rounded-full bg-(--badge-emerald-text)/60 motion-safe:animate-ping" />
                <span className="relative inline-flex size-1.5 rounded-full bg-(--badge-emerald-text) shadow-[0_0_8px_var(--badge-emerald-text)]" />
              </>
            ) : (
              <span className="relative inline-flex size-1.5 rounded-full bg-(--ink-subtle)" />
            )}
          </span>
          {isLive ? "Live" : count > BASELINE ? "Cached" : "Baseline"}
        </span>
      </div>

      <div className="mt-4">
        <span
          className="font-display text-4xl font-light tracking-[0.02em] text-(--ink-primary) tabular-nums sm:text-5xl"
          aria-label={`Profile and site visits: ${accessibleCount}`}
        >
          {formattedCount}
        </span>
      </div>

      <p className="mt-3 font-mono text-xs leading-relaxed text-(--ink-muted)">
        Exact live total · Includes {formattedBaseline} GitHub profile baseline
      </p>
    </div>
  );
}
