'use client';

import {
  Fragment,
  useEffect,
  useState,
  type CSSProperties,
  type MouseEvent,
} from 'react';
import dynamic from 'next/dynamic';
import {
  HERO_GATEWAYS,
  MARQUEE_ROLES,
  SITE_IDENTITY,
} from '@/lib/portfolio-data';

const PrismCanvas = dynamic(
  () => import('@/components/ui/prism-canvas').then((module) => module.PrismCanvas),
  { ssr: false }
);

const MARQUEE_DOT_COLORS = [
  '#d6b981',
  '#94a3b8',
  '#38bdf8',
  '#ffd84d',
  '#ff4d5e',
  '#ff9a3c',
  '#6d7cff',
  '#4ade80',
  '#c084fc',
  '#a5b4fc',
] as const;

export function HeroGateway() {
  const [entranceCycle, setEntranceCycle] = useState(0);
  const [prismReady, setPrismReady] = useState(false);

  useEffect(() => {
    const setTimer = window.setTimeout.bind(window);
    const clearTimer = window.clearTimeout.bind(window);

    if ('requestIdleCallback' in window) {
      const idleId = window.requestIdleCallback(
        () => setPrismReady(true),
        { timeout: 1200 }
      );
      return () => window.cancelIdleCallback(idleId);
    }

    const timerId = setTimer(() => setPrismReady(true), 200);
    return () => clearTimer(timerId);
  }, []);

  useEffect(() => {
    let triggered = false;
    const handleIntroDone = () => {
      if (triggered) return;
      triggered = true;
      setEntranceCycle((prev) => prev + 1);
    };

    window.addEventListener('portfolio:intro-done', handleIntroDone);
    return () => {
      window.removeEventListener('portfolio:intro-done', handleIntroDone);
    };
  }, []);

  const handleGatewayClick = (
    event: MouseEvent<HTMLAnchorElement>,
    href: string
  ) => {
    if (!href.startsWith('#')) return;
    const target = document.getElementById(href.slice(1));
    if (!target) return;

    event.preventDefault();
    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const targetTop = target.getBoundingClientRect().top + window.scrollY - 72;

    window.scrollTo({
      top: Math.max(0, targetTop),
      behavior: prefersReduced ? 'auto' : 'smooth',
    });
    window.history.replaceState(null, '', href);
  };

  const nameWords = SITE_IDENTITY.fullName.split(' ');
  let letterCounter = 0;

  return (
    <section
      id="home"
      aria-label="Hero introduction"
      className="relative isolate min-h-dvh w-full overflow-hidden"
    >
      {/* Ambient studio/obsidian background & drifting radial glow blobs */}
      <div
        aria-hidden="true"
        className="absolute inset-0 overflow-hidden bg-(--surface-void) transition-colors duration-300"
      >
        <div
          className="glow-blob absolute -left-24 top-1/4 size-80 opacity-85 will-change-transform motion-safe:animate-drift-1 dark:opacity-100 sm:size-[28rem]"
          style={{ '--c': 'var(--blob-hero-1)' } as CSSProperties}
        />
        <div
          className="glow-blob absolute -right-24 bottom-1/4 size-72 opacity-85 will-change-transform motion-safe:animate-drift-2 dark:opacity-100 sm:size-[26rem]"
          style={{ '--c': 'var(--blob-hero-2)' } as CSSProperties}
        />
        <div
          className="glow-blob absolute left-1/3 top-0 size-64 opacity-85 will-change-transform motion-safe:animate-drift-3 dark:opacity-100"
          style={{ '--c': 'var(--blob-hero-3)' } as CSSProperties}
        />
      </div>

      {/* Interactive 3D optical prism & spectral rays */}
      {prismReady ? <PrismCanvas /> : null}

      {/* Main hero content wrapper with safe top clearance for fixed NavBar */}
      <div className="pointer-events-none relative z-10 mx-auto flex min-h-dvh w-full max-w-6xl flex-col justify-end gap-5 px-6 pb-20 pt-24 transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] sm:justify-center sm:gap-10 sm:px-10 sm:pb-32 sm:pt-28">
        <div
          key={`hero-copy-${entranceCycle}`}
          data-hero-copy="true"
          className="max-w-xl"
        >
          <p
            className="font-mono text-[11px] uppercase tracking-[0.3em] text-(--ink-muted) motion-safe:animate-rise"
            style={{ animationDelay: '0.2s' }}
          >
            {SITE_IDENTITY.heroEyebrow}
          </p>

          <h1
            aria-label={SITE_IDENTITY.fullName}
            className="relative mt-3 font-display text-[clamp(2.35rem,6.1vw,5.15rem)] font-light uppercase leading-[1.02] tracking-[0.045em] [font-kerning:none] sm:mt-4 sm:whitespace-nowrap"
          >
            {nameWords.map((word, wordIndex) => (
              <Fragment key={`${word}-${wordIndex}`}>
                {wordIndex > 0 ? ' ' : null}
                <span className="inline-block whitespace-nowrap">
                  {Array.from(word).map((char, charIndex) => {
                    const currentLetterIndex = letterCounter;
                    letterCounter += 1;
                    const delay = (0.26 + currentLetterIndex * 0.06).toFixed(2);
                    const isFirstLetter = currentLetterIndex === 0;

                    return (
                      <span
                        key={`${wordIndex}-${charIndex}-${char}`}
                        aria-hidden="true"
                        className="relative inline-block bg-gradient-to-b from-(--name-grad-from) to-(--name-grad-to) bg-clip-text pb-2 text-transparent motion-safe:animate-letter"
                        style={{ animationDelay: `${delay}s` }}
                      >
                        {char}
                        {isFirstLetter ? (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 pb-2 text-(--ink-primary) [text-shadow:0_0_16px_rgba(79,70,229,0.28),0_0_34px_rgba(14,165,233,0.18)] [transform-origin:50%_0.495em] will-change-transform dark:text-white/85 dark:[text-shadow:0_0_18px_#fff,0_0_42px_#fff7ea]"
                          >
                            {char}
                          </span>
                        ) : null}
                      </span>
                    );
                  })}
                </span>
              </Fragment>
            ))}

            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 animate-[fade-in_1s_ease_backwards] max-sm:hidden"
              style={{ animationDelay: '1.6s' }}
            >
              <span className="absolute inset-0 bg-[linear-gradient(105deg,transparent_42%,#4f46e5_47%,#0284c7_50%,#7c3aed_53%,transparent_58%)] bg-[length:300%_100%] bg-clip-text pb-2 text-transparent motion-safe:animate-shine dark:bg-[linear-gradient(105deg,transparent_42%,#ffd8a8_47%,#ffffff_50%,#a5f3fc_53%,transparent_58%)]">
                {SITE_IDENTITY.fullName}
              </span>
            </span>
          </h1>

          <p
            className="mt-3 max-w-md font-mono text-sm leading-relaxed text-(--ink-secondary) motion-safe:animate-rise sm:mt-5"
            style={{ animationDelay: '0.8s' }}
          >
            {SITE_IDENTITY.heroSubtitle}
          </p>
        </div>

        <nav
          key={`hero-nav-${entranceCycle}`}
          data-hero-cards="true"
          aria-label="Explore portfolio"
          className="pointer-events-auto grid w-full max-w-xl grid-cols-1 gap-3 text-left sm:grid-cols-2 sm:gap-4"
        >
          {HERO_GATEWAYS.map((card, index) => (
            <a
              key={card.id}
              href={card.href}
              onClick={(event) => handleGatewayClick(event, card.href)}
              style={{
                animationDelay: `${(0.86 + index * 0.06).toFixed(2)}s`,
              }}
              className="group block rounded-3xl outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--accent) motion-safe:animate-rise"
            >
              <span
                data-glass="true"
                className="relative flex h-full flex-col gap-2 overflow-hidden rounded-3xl border border-(--border-glass) bg-(--surface-glass) p-5 shadow-(--shadow-card) backdrop-blur-xl transition-[transform,border-color,background-color,box-shadow] duration-300 ease-[cubic-bezier(0.34,1.4,0.64,1)] group-hover:-translate-y-1 group-hover:border-(--border-glass-hover) group-hover:bg-(--surface-glass-hover) group-active:scale-[0.98] motion-reduce:group-hover:translate-y-0 sm:p-7"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-(--hairline-top) to-transparent"
                />
                <span className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-(--ink-muted)">
                  <span
                    aria-hidden="true"
                    className="size-1.5 rounded-full"
                    style={{
                      backgroundColor: card.accent,
                      boxShadow: `0 0 8px ${card.accent}`,
                    }}
                  />
                  {card.eyebrow}
                </span>
                <span className="flex items-center justify-between text-xl font-medium tracking-tight text-(--ink-primary) sm:text-2xl">
                  {card.title}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="size-5 shrink-0 text-(--ink-muted) transition-transform duration-300 group-hover:translate-x-1 group-hover:text-(--ink-primary)"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </span>
                <span className="text-sm leading-relaxed text-(--ink-secondary)">
                  {card.description}
                </span>
              </span>
            </a>
          ))}
        </nav>
      </div>

      {/* Bottom spectral marquee */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 transition-opacity duration-300">
        <div
          key={`hero-marquee-${entranceCycle}`}
          className="motion-safe:animate-[fade-in_0.8s_ease_backwards]"
          style={{ animationDelay: '1.2s' }}
        >
          <div className="overflow-hidden border-t border-dashed border-(--border-dashed) bg-(--marquee-bg) transition-colors duration-300">
            <p className="sr-only">
              Who I am: {MARQUEE_ROLES.join(', ')}
            </p>
            <div
              aria-hidden="true"
              className="flex w-max motion-safe:animate-marquee"
            >
              {[0, 1].map((trackIndex) => (
                <ul
                  key={trackIndex}
                  className="flex shrink-0 items-center py-3.5"
                >
                  {MARQUEE_ROLES.map((role, roleIndex) => {
                    const dotColor =
                      MARQUEE_DOT_COLORS[roleIndex % MARQUEE_DOT_COLORS.length];

                    return (
                      <li
                        key={`${trackIndex}-${role}`}
                        className="flex items-center gap-3 px-6 font-mono text-[11px] uppercase tracking-[0.3em] text-(--ink-secondary) sm:px-8"
                      >
                        <span
                          className="size-1.5 rounded-full"
                          style={{
                            backgroundColor: dotColor,
                            boxShadow: `0 0 10px ${dotColor}`,
                          }}
                        />
                        {role}
                      </li>
                    );
                  })}
                </ul>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
