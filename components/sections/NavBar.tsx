'use client';

import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { SITE_IDENTITY } from '@/lib/portfolio-data';

interface NavItem {
  key: string;
  label: string;
  href: string;
  targetIds: readonly string[];
}

const NAV_ITEMS: readonly NavItem[] = [
  { key: 'home', label: 'Home', href: '#home', targetIds: ['home'] },
  { key: 'about', label: 'About', href: '#about', targetIds: ['about'] },
  {
    key: 'experience',
    label: 'Experience',
    href: '#experience',
    targetIds: ['experience'],
  },
  {
    key: 'education',
    label: 'Education',
    href: '#education',
    targetIds: ['education'],
  },
  {
    key: 'projects',
    label: 'Projects',
    href: '#projects',
    targetIds: ['projects'],
  },
  {
    key: 'skills',
    label: 'Skills',
    href: '#skills',
    targetIds: ['skills', 'focus'],
  },
  {
    key: 'credentials',
    label: 'Credentials',
    href: '#awards',
    targetIds: ['credentials', 'awards', 'certifications'],
  },
  {
    key: 'contact',
    label: 'Contact',
    href: '#contact',
    targetIds: ['contact'],
  },
];

const ID_TO_NAV_KEY: Record<string, string> = {
  home: 'home',
  about: 'about',
  experience: 'experience',
  education: 'education',
  projects: 'projects',
  skills: 'skills',
  focus: 'skills',
  credentials: 'credentials',
  awards: 'credentials',
  certifications: 'credentials',
  contact: 'contact',
};

function resolveSectionElement(targetIds: readonly string[]): HTMLElement | null {
  for (const id of targetIds) {
    const el = document.getElementById(id);
    if (el) return el;
  }
  return null;
}

export function NavBar() {
  const [isVisible, setIsVisible] = useState(false);
  const [activeKey, setActiveKey] = useState('home');
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileShellRef = useRef<HTMLDivElement | null>(null);

  const syncScrollAndActive = useCallback(() => {
    const threshold = window.innerHeight * 0.45;
    const scrolledPast = window.scrollY > threshold;
    setIsVisible(scrolledPast);
    if (!scrolledPast) {
      setMobileOpen(false);
    }

    const docEl = document.documentElement;
    if (window.innerHeight + window.scrollY >= docEl.scrollHeight - 40) {
      if (document.getElementById('contact')) {
        setActiveKey('contact');
        return;
      }
    }

    const anchorLine = window.innerHeight * 0.36;
    let resolvedKey = 'home';

    for (const item of NAV_ITEMS) {
      for (const id of item.targetIds) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= anchorLine) {
          resolvedKey = item.key;
        }
      }
    }

    setActiveKey(resolvedKey);
  }, []);

  useEffect(() => {
    let rafId = 0;

    const scheduleSync = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        syncScrollAndActive();
      });
    };

    scheduleSync();

    const observer = new IntersectionObserver(
      (entries) => {
        const visibleEntry = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (a, b) =>
              Math.abs(a.boundingClientRect.top) -
              Math.abs(b.boundingClientRect.top)
          )[0];

        if (visibleEntry?.target.id) {
          const mapped = ID_TO_NAV_KEY[visibleEntry.target.id];
          if (mapped) {
            setActiveKey(mapped);
          }
        }
      },
      {
        rootMargin: '-32% 0px -55% 0px',
        threshold: 0,
      }
    );

    const observeAllSections = () => {
      observer.disconnect();
      for (const id of Object.keys(ID_TO_NAV_KEY)) {
        const el = document.getElementById(id);
        if (el) {
          observer.observe(el);
        }
      }
    };

    observeAllSections();

    const mutationObserver = new MutationObserver(() => {
      observeAllSections();
    });
    mutationObserver.observe(document.body, {
      childList: true,
      subtree: true,
    });

    window.addEventListener('scroll', scheduleSync, { passive: true });
    window.addEventListener('resize', scheduleSync, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      observer.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener('scroll', scheduleSync);
      window.removeEventListener('resize', scheduleSync);
    };
  }, [syncScrollAndActive]);

  useEffect(() => {
    if (!mobileOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (
        mobileShellRef.current &&
        event.target instanceof Node &&
        !mobileShellRef.current.contains(event.target)
      ) {
        setMobileOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('pointerdown', handlePointerDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [mobileOpen]);

  const handleLinkClick = (
    event: MouseEvent<HTMLAnchorElement>,
    item: NavItem
  ) => {
    const target = resolveSectionElement(item.targetIds);
    setMobileOpen(false);

    if (!target) return;
    event.preventDefault();

    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const offset = item.key === 'home' ? 0 : 72;
    const targetTop =
      item.key === 'home'
        ? 0
        : target.getBoundingClientRect().top + window.scrollY - offset;

    window.scrollTo({
      top: Math.max(0, targetTop),
      behavior: prefersReduced ? 'auto' : 'smooth',
    });
    setActiveKey(item.key);
    window.history.replaceState(null, '', `#${target.id}`);
  };

  const activeItem =
    NAV_ITEMS.find((item) => item.key === activeKey) ?? NAV_ITEMS[0];

  return (
    <>
      {/* Desktop Floating Glass Dock */}
      <header
        aria-hidden={!isVisible}
        className={`pointer-events-none fixed inset-x-0 top-5 z-40 hidden justify-center px-6 transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:flex ${
          isVisible
            ? 'translate-y-0 opacity-100'
            : '-translate-y-4 opacity-0'
        }`}
      >
        <nav
          aria-label="Primary navigation"
          className={`relative flex items-center gap-1 rounded-full border border-white/15 bg-[#09090d]/75 p-1.5 shadow-[0_8px_32px_rgba(0,0,0,0.45)] backdrop-blur-xl ${
            isVisible ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent"
          />

          {NAV_ITEMS.map((item) => {
            const isActive = activeKey === item.key;

            return (
              <a
                key={item.key}
                href={item.href}
                tabIndex={isVisible ? 0 : -1}
                aria-current={isActive ? 'location' : undefined}
                onClick={(event) => handleLinkClick(event, item)}
                className={`relative inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.16em] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a5b4fc] ${
                  isActive
                    ? 'border-white/15 bg-white/[0.11] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                    : 'border-transparent text-white/60 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                {isActive ? (
                  <span
                    aria-hidden="true"
                    className="size-1.5 rounded-full bg-[#a5b4fc] shadow-[0_0_8px_#a5b4fc]"
                  />
                ) : null}
                {item.label}
              </a>
            );
          })}
        </nav>
      </header>

      {/* Mobile Floating Glass Menu Pill & Drawer */}
      <div
        ref={mobileShellRef}
        aria-hidden={!isVisible}
        className={`pointer-events-none fixed right-4 top-4 z-40 flex flex-col items-end gap-2.5 transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:hidden ${
          isVisible
            ? 'translate-y-0 opacity-100'
            : '-translate-y-3 opacity-0'
        }`}
      >
        <button
          type="button"
          tabIndex={isVisible ? 0 : -1}
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav-drawer"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={() => setMobileOpen((prev) => !prev)}
          className={`relative inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-[#09090d]/85 px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.18em] text-white shadow-[0_8px_32px_rgba(0,0,0,0.5)] backdrop-blur-xl transition-colors hover:border-white/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a5b4fc] ${
            isVisible ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full bg-[#a5b4fc] shadow-[0_0_8px_#a5b4fc]"
          />
          <span>{activeItem.label}</span>
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-4 text-white/75"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {mobileOpen ? (
              <path d="M18 6 6 18M6 6l12 12" />
            ) : (
              <path d="M4 7h16M4 12h16M4 17h16" />
            )}
          </svg>
        </button>

        {mobileOpen && isVisible ? (
          <nav
            id="mobile-nav-drawer"
            aria-label="Mobile navigation"
            className="pointer-events-auto relative w-[min(17.5rem,calc(100vw-2rem))] overflow-hidden rounded-3xl border border-white/15 bg-[#09090d]/95 p-3 shadow-[0_24px_60px_rgba(0,0,0,0.7)] backdrop-blur-xl"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent"
            />
            <div className="mb-2 flex items-center justify-between border-b border-dashed border-white/12 px-2 pb-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-white/45">
                {SITE_IDENTITY.fullName}
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#a5b4fc]">
                Navigate
              </span>
            </div>
            <ul className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const isActive = activeKey === item.key;

                return (
                  <li key={item.key}>
                    <a
                      href={item.href}
                      aria-current={isActive ? 'location' : undefined}
                      onClick={(event) => handleLinkClick(event, item)}
                      className={`flex items-center justify-between rounded-2xl border px-3.5 py-2.5 font-mono text-[11px] uppercase tracking-[0.18em] transition-colors ${
                        isActive
                          ? 'border-white/15 bg-white/[0.1] text-white'
                          : 'border-transparent text-white/65 hover:bg-white/[0.06] hover:text-white'
                      }`}
                    >
                      <span>{item.label}</span>
                      {isActive ? (
                        <span
                          aria-hidden="true"
                          className="size-1.5 rounded-full bg-[#a5b4fc] shadow-[0_0_8px_#a5b4fc]"
                        />
                      ) : null}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
        ) : null}
      </div>
    </>
  );
}
