"use client";

import { ArrowUp } from "lucide-react";
import { SITE_IDENTITY } from "@/lib/portfolio-data";
import { VisitorCounter } from "@/components/ui/visitor-counter";

export function Footer() {
  const scrollToTop = () => {
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    window.scrollTo({
      top: 0,
      behavior: prefersReduced ? "auto" : "smooth",
    });
  };

  return (
    <footer className="relative z-10 border-t border-dashed border-(--border-dashed) bg-(--surface-void) text-(--ink-primary) transition-colors duration-300">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-7 sm:flex-row sm:items-center sm:justify-between sm:px-10">
        <p
          suppressHydrationWarning
          className="font-mono text-xs text-(--ink-muted)"
        >
          © {new Date().getFullYear()} {SITE_IDENTITY.fullName}. All rights
          reserved.
        </p>

        <div className="flex flex-wrap items-center justify-between gap-3 sm:contents">
          <VisitorCounter compact />

          <button
            type="button"
            onClick={scrollToTop}
            aria-label="Back to top"
            data-glass="true"
            className="group relative inline-flex w-fit items-center gap-2 overflow-hidden rounded-full border border-(--border-glass) bg-(--surface-glass) px-4 py-1.5 font-mono text-[11px] uppercase tracking-[0.18em] text-(--ink-secondary) shadow-(--shadow-card) outline-none transition-colors hover:border-(--border-glass-hover) hover:bg-(--surface-glass-hover) hover:text-(--ink-primary) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)"
          >
            <span>Back to top</span>
            <ArrowUp
              aria-hidden="true"
              className="size-3.5 text-(--ink-muted) transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:text-(--ink-primary)"
            />
          </button>
        </div>
      </div>
    </footer>
  );
}
