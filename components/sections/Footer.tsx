'use client';

import { SITE_IDENTITY } from '@/lib/portfolio-data';
import { VisitorCounter } from '@/components/ui/visitor-counter';

export function Footer() {
  const scrollToTop = () => {
    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    window.scrollTo({
      top: 0,
      behavior: prefersReduced ? 'auto' : 'smooth',
    });
  };

  return (
    <footer className="relative z-10 border-t border-dashed border-(--border-dashed) bg-(--surface-void) text-(--ink-primary) transition-colors duration-300">
      <div className="mx-auto max-w-6xl px-6 py-12 sm:px-10 sm:py-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12 md:items-start">
          {/* Identity & Location */}
          <div className="space-y-4 md:col-span-5">
            <p className="font-display text-xl font-light uppercase tracking-[0.06em] text-(--ink-primary) sm:text-2xl">
              {SITE_IDENTITY.fullName}
            </p>
            <p className="max-w-sm font-mono text-xs leading-relaxed text-(--ink-secondary)">
              {SITE_IDENTITY.heroSubtitle}
            </p>
            <div className="flex flex-col gap-2 pt-1 font-mono text-xs text-(--ink-secondary)">
              <span className="inline-flex items-center gap-2">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="size-3.5 shrink-0 text-(--accent)"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
                {SITE_IDENTITY.location}
              </span>
              <a
                href={`mailto:${SITE_IDENTITY.email}`}
                className="inline-flex w-fit items-center gap-2 rounded-sm outline-none transition-colors hover:text-(--ink-primary) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="size-3.5 shrink-0 text-(--accent)"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect width="20" height="16" x="2" y="4" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
                {SITE_IDENTITY.email}
              </a>
            </div>
          </div>

          {/* Verified Profiles */}
          <div className="space-y-4 md:col-span-7">
            <p className="label-mono text-(--ink-muted)">Verified Profiles</p>
            <ul className="flex flex-wrap gap-2.5">
              {SITE_IDENTITY.profiles.map((profile) => {
                const isExternal = profile.url.startsWith('http');

                return (
                  <li key={profile.id}>
                    <a
                      href={profile.url}
                      target={isExternal ? '_blank' : undefined}
                      rel={isExternal ? 'noopener noreferrer' : undefined}
                      data-glass="true"
                      className="relative inline-flex items-center gap-2 overflow-hidden rounded-full border border-(--border-glass) bg-(--surface-glass) px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-(--ink-secondary) shadow-(--shadow-card) outline-none transition-colors hover:border-(--border-glass-hover) hover:bg-(--surface-glass-hover) hover:text-(--ink-primary) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)"
                    >
                      <span>{profile.label}</span>
                      <span
                        aria-hidden="true"
                        className="text-(--ink-subtle)"
                      >
                        ·
                      </span>
                      <span className="normal-case tracking-normal text-(--ink-muted)">
                        {profile.handle}
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        {/* Bottom Metadata Bar */}
        <div className="mt-10 flex flex-col gap-4 border-t border-dashed border-(--border-dashed) pt-8 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-4">
            <p className="font-mono text-xs text-(--ink-muted)">
              © {new Date().getFullYear()} {SITE_IDENTITY.fullName}. All rights reserved.
            </p>
            <VisitorCounter compact />
          </div>

          <button
            type="button"
            onClick={scrollToTop}
            aria-label="Scroll to top"
            data-glass="true"
            className="group relative inline-flex w-fit items-center gap-2 overflow-hidden rounded-full border border-(--border-glass) bg-(--surface-glass) px-4 py-2 font-mono text-[11px] uppercase tracking-[0.18em] text-(--ink-secondary) shadow-(--shadow-card) outline-none transition-colors hover:border-(--border-glass-hover) hover:bg-(--surface-glass-hover) hover:text-(--ink-primary) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)"
          >
            <span>Back to top</span>
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-3.5 text-(--ink-muted) transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:text-(--ink-primary)"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 19V5M5 12l7-7 7 7" />
            </svg>
          </button>
        </div>
      </div>
    </footer>
  );
}
