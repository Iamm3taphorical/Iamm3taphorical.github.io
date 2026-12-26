"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface IntroAnimationProps {
  children: React.ReactNode;
}

const PREFIX_TEXT = 'System.out.println("';
const HIGHLIGHT_TEXT = "Hello World!";
const SUFFIX_TEXT = '");';
const FULL_TEXT = `${PREFIX_TEXT}${HIGHLIGHT_TEXT}${SUFFIX_TEXT}`;

const PREFIX_LEN = PREFIX_TEXT.length;
const HIGHLIGHT_END = PREFIX_LEN + HIGHLIGHT_TEXT.length;

const INITIAL_DELAY_MS = 110;
const CHAR_INTERVAL_MS = 30;
const POST_TYPE_BEAT_MS = 400;
const DISSOLVE_DURATION_MS = 520;
const SKIP_DISSOLVE_MS = 280;

type IntroPhase = "typing" | "beat" | "dissolving" | "done";

export function IntroAnimation({ children }: IntroAnimationProps) {
  const [phase, setPhase] = useState<IntroPhase>("typing");
  const [charCount, setCharCount] = useState(0);
  const [isSkipping, setIsSkipping] = useState(false);

  const dispatchedRef = useRef(false);
  const phaseRef = useRef<IntroPhase>("typing");

  const dispatchDone = useCallback(() => {
    if (dispatchedRef.current || typeof window === "undefined") return;
    dispatchedRef.current = true;
    window.dispatchEvent(new CustomEvent("portfolio:intro-done"));
  }, []);

  const beginDissolve = useCallback(
    (fast = false) => {
      if (phaseRef.current === "dissolving" || phaseRef.current === "done") {
        return;
      }
      phaseRef.current = "dissolving";
      setIsSkipping(fast);
      setPhase("dissolving");
      dispatchDone();
    },
    [dispatchDone]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;

    const prefersReducedMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

    if (prefersReducedMotion) {
      const reducedTimer = window.setTimeout(() => {
        phaseRef.current = "done";
        dispatchDone();
        setPhase("done");
      }, 0);

      return () => {
        window.clearTimeout(reducedTimer);
      };
    }

    let typeTimer: number | undefined;
    let beatTimer: number | undefined;
    let index = 0;

    const startTimer = window.setTimeout(() => {
      const step = () => {
        if (phaseRef.current === "dissolving" || phaseRef.current === "done") {
          return;
        }
        index += 1;
        setCharCount(index);

        if (index < FULL_TEXT.length) {
          typeTimer = window.setTimeout(step, CHAR_INTERVAL_MS);
        } else {
          phaseRef.current = "beat";
          setPhase("beat");
          beatTimer = window.setTimeout(() => {
            beginDissolve(false);
          }, POST_TYPE_BEAT_MS);
        }
      };

      step();
    }, INITIAL_DELAY_MS);

    return () => {
      if (startTimer !== undefined) window.clearTimeout(startTimer);
      if (typeTimer !== undefined) window.clearTimeout(typeTimer);
      if (beatTimer !== undefined) window.clearTimeout(beatTimer);
    };
  }, [beginDissolve, dispatchDone]);

  useEffect(() => {
    if (phase !== "dissolving") return;

    const duration = isSkipping ? SKIP_DISSOLVE_MS : DISSOLVE_DURATION_MS;
    const finishTimer = window.setTimeout(() => {
      phaseRef.current = "done";
      setPhase("done");
    }, duration);

    return () => window.clearTimeout(finishTimer);
  }, [phase, isSkipping]);

  useEffect(() => {
    if (phase === "done") return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        beginDissolve(true);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [phase, beginDissolve]);

  const visiblePrefix = FULL_TEXT.slice(0, Math.min(charCount, PREFIX_LEN));
  const visibleHighlight =
    charCount > PREFIX_LEN
      ? FULL_TEXT.slice(PREFIX_LEN, Math.min(charCount, HIGHLIGHT_END))
      : "";
  const visibleSuffix =
    charCount > HIGHLIGHT_END ? FULL_TEXT.slice(HIGHLIGHT_END, charCount) : "";

  const isDissolving = phase === "dissolving";

  return (
    <>
      {phase !== "done" && (
        <div
          role="presentation"
          aria-hidden={isDissolving}
          onClick={() => beginDissolve(true)}
          style={{
            transitionDuration: `${isSkipping ? SKIP_DISSOLVE_MS : DISSOLVE_DURATION_MS}ms`,
          }}
          className={`fixed inset-0 z-[100] flex cursor-pointer select-none flex-col items-center justify-center bg-(--surface-void) px-4 text-(--ink-primary) transition-[opacity,transform] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isDissolving
              ? "pointer-events-none scale-[1.018] opacity-0"
              : "opacity-100"
          }`}
        >
          {/* Ambient subtle backdrop glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden"
          >
            <div
              className="absolute left-1/2 top-1/2 h-72 w-[34rem] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-75 blur-3xl"
              style={{
                background:
                  "radial-gradient(circle, var(--blob-body-2) 0%, var(--blob-body-1) 45%, transparent 72%)",
              }}
            />
          </div>

          {/* Minimal .glass terminal */}
          <div className="glass relative w-full max-w-xl overflow-hidden rounded-2xl px-4 py-4 sm:px-8 sm:py-6">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px"
              style={{
                background:
                  "linear-gradient(90deg, transparent, var(--hairline-top), transparent)",
              }}
            />

            {/* Terminal header */}
            <div className="mb-4 flex items-center justify-between border-b border-(--border-glass) pb-3">
              <div className="flex items-center gap-2">
                <span className="size-2.5 rounded-full bg-[#ef4444]/80 dark:bg-[#ff4d5e]/75" />
                <span className="size-2.5 rounded-full bg-[#f59e0b]/85 dark:bg-[#ffd84d]/75" />
                <span className="size-2.5 rounded-full bg-[#10b981]/80 dark:bg-[#4ade80]/75" />
                <span className="ml-2 font-mono text-[11px] uppercase tracking-[0.22em] text-(--ink-muted)">
                  portfolio.java
                </span>
              </div>
              <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-(--ink-subtle)">
                main
              </span>
            </div>

            {/* Typed Java statement */}
            <div className="overflow-x-auto py-1 font-mono text-[13px] tracking-tight whitespace-nowrap sm:text-xl md:text-2xl">
              <span className="text-(--ink-secondary)">{visiblePrefix}</span>
              {visibleHighlight && (
                <span className="bg-gradient-to-r from-[#0284c7] via-[#4f46e5] to-[#0284c7] dark:from-[#38bdf8] dark:via-[#a5b4fc] dark:to-[#38bdf8] bg-clip-text font-medium text-transparent drop-shadow-[0_0_10px_rgba(79,70,229,0.22)] dark:drop-shadow-[0_0_12px_rgba(56,189,248,0.4)]">
                  {visibleHighlight}
                </span>
              )}
              <span className="text-(--ink-secondary)">{visibleSuffix}</span>
              <span
                aria-hidden="true"
                className="ml-0.5 inline-block h-[1.15em] w-[2px] -translate-y-[1px] bg-[#0284c7] dark:bg-[#38bdf8] align-middle shadow-[0_0_8px_rgba(2,132,199,0.45)] dark:shadow-[0_0_10px_#38bdf8] animate-pulse"
              />
            </div>

            {/* Terminal-level optical light sweep */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-y-0 -left-1/3 w-2/5 skew-x-[-20deg] bg-gradient-to-r from-transparent via-[#4f46e5]/20 dark:via-white/25 to-transparent transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isDissolving ? "translate-x-[420%]" : "-translate-x-full"
              }`}
            />
          </div>

          <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.26em] text-(--ink-subtle)">
            Click or press Esc to skip
          </p>

          {/* Full-width horizontal optical sweep */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 top-1/2 h-24 -translate-y-1/2 overflow-hidden transition-opacity duration-300 ${
              isDissolving ? "opacity-100" : "opacity-0"
            }`}
          >
            <div
              className={`h-full w-1/2 bg-[linear-gradient(90deg,transparent_0%,rgba(2,132,199,0.28)_34%,rgba(79,70,229,0.34)_50%,rgba(124,58,237,0.26)_66%,transparent_100%)] dark:bg-[linear-gradient(90deg,transparent_0%,rgba(56,189,248,0.42)_34%,rgba(255,255,255,0.5)_50%,rgba(165,180,252,0.42)_66%,transparent_100%)] blur-md transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isDissolving ? "translate-x-[260%]" : "-translate-x-full"
              }`}
            />
            <div
              className={`absolute inset-y-1/2 h-[2px] w-2/3 -translate-y-1/2 bg-[linear-gradient(90deg,transparent_0%,#0284c7_28%,#4f46e5_50%,#7c3aed_72%,transparent_100%)] dark:bg-[linear-gradient(90deg,transparent_0%,#38bdf8_28%,#ffffff_50%,#a5b4fc_72%,transparent_100%)] shadow-[0_0_18px_rgba(79,70,229,0.5)] dark:shadow-[0_0_24px_rgba(255,255,255,0.9)] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isDissolving ? "translate-x-[240%]" : "-translate-x-full"
              }`}
            />
          </div>
        </div>
      )}

      {children}
    </>
  );
}

export default IntroAnimation;
