'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent,
} from 'react';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { useTheme } from 'next-themes';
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

const subscribeNoop = () => () => {};

function resolveSectionElement(targetIds: readonly string[]): HTMLElement | null {
  for (const id of targetIds) {
    const el = document.getElementById(id);
    if (el) return el;
  }
  return null;
}

export function NavBar() {
  const [activeKey, setActiveKey] = useState('home');
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileShellRef = useRef<HTMLDivElement | null>(null);
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );

  const syncScrollAndActive = useCallback(() => {
    const docEl = document.documentElement;
    if (
      window.scrollY > 80 &&
      window.innerHeight + window.scrollY >= docEl.scrollHeight - 40
    ) {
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

  const isDark = mounted ? resolvedTheme !== 'light' : true;
  const themeTooltip = mounted
    ? isDark
      ? 'Switch to light theme'
      : 'Switch to dark theme'
    : 'Toggle color theme';

  const handleToggleTheme = () => {
    setTheme(isDark ? 'light' : 'dark');
  };

  const activeItem =
    NAV_ITEMS.find((item) => item.key === activeKey) ?? NAV_ITEMS[0];

  return (
    <>
      {/* Desktop Always-Visible Frosted Glass Dock */}
      <header className="pointer-events-none fixed inset-x-0 top-4 z-40 hidden justify-center px-4 lg:flex">
        <nav
          aria-label="Primary navigation"
          className="pointer-events-auto relative flex items-center gap-1 rounded-full border border-(--border-glass) bg-(--surface-nav) p-1.5 shadow-(--shadow-card) backdrop-blur-xl transition-colors duration-300"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-(--hairline-top) to-transparent"
          />

          {NAV_ITEMS.map((item) => {
            const isActive = activeKey === item.key;

            return (
              <a
                key={item.key}
                href={item.href}
                aria-current={isActive ? 'location' : undefined}
                onClick={(event) => handleLinkClick(event, item)}
                className={`relative inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.16em] outline-none transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent) ${
                  isActive
                    ? 'border-(--border-glass-hover) bg-(--surface-pill-hover) text-(--ink-primary)'
                    : 'border-transparent bg-transparent text-(--ink-muted) hover:bg-(--surface-pill) hover:text-(--ink-primary)'
                }`}
              >
                {isActive ? (
                  <span
                    aria-hidden="true"
                    className="size-1.5 rounded-full bg-(--accent) shadow-[0_0_8px_var(--accent)]"
                  />
                ) : null}
                {item.label}
              </a>
            );
          })}

          <span
            aria-hidden="true"
            className="mx-1 h-4 w-px shrink-0 border-l border-dashed border-(--border-dashed)"
          />

          <button
            type="button"
            onClick={handleToggleTheme}
            aria-label="Toggle color theme"
            title={themeTooltip}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-transparent bg-transparent text-(--ink-secondary) outline-none transition-colors duration-200 hover:border-(--border-glass) hover:bg-(--surface-pill) hover:text-(--ink-primary) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)"
          >
            {mounted ? (
              isDark ? (
                <Sun aria-hidden="true" className="size-3.5" />
              ) : (
                <Moon aria-hidden="true" className="size-3.5" />
              )
            ) : (
              <span
                aria-hidden="true"
                className="size-3.5 rounded-full border border-current opacity-40"
              />
            )}
          </button>
        </nav>
      </header>

      {/* Mobile Always-Visible Top Bar & Drawer */}
      <div
        ref={mobileShellRef}
        className="pointer-events-none fixed inset-x-3 top-3 z-40 flex items-center justify-between gap-2 lg:hidden"
      >
        <a
          href="#home"
          onClick={(event) => handleLinkClick(event, NAV_ITEMS[0])}
          className="pointer-events-auto inline-flex min-w-0 items-center gap-2 rounded-full border border-(--border-glass) bg-(--surface-nav) px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-(--ink-primary) shadow-(--shadow-card) backdrop-blur-xl outline-none transition-colors duration-200 hover:border-(--border-glass-hover) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent) sm:text-[11px] sm:tracking-[0.16em]"
        >
          <span
            aria-hidden="true"
            className="size-1.5 shrink-0 rounded-full bg-(--accent) shadow-[0_0_8px_var(--accent)]"
          />
          <span className="truncate">{SITE_IDENTITY.fullName}</span>
          <span aria-hidden="true" className="shrink-0 text-(--ink-subtle)">
            ·
          </span>
          <span className="shrink-0 text-(--ink-muted)">{activeItem.label}</span>
        </a>

        <div className="pointer-events-auto flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={handleToggleTheme}
            aria-label="Toggle color theme"
            title={themeTooltip}
            className="inline-flex size-9 items-center justify-center rounded-full border border-(--border-glass) bg-(--surface-nav) text-(--ink-secondary) shadow-(--shadow-card) backdrop-blur-xl outline-none transition-colors duration-200 hover:border-(--border-glass-hover) hover:text-(--ink-primary) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)"
          >
            {mounted ? (
              isDark ? (
                <Sun aria-hidden="true" className="size-4" />
              ) : (
                <Moon aria-hidden="true" className="size-4" />
              )
            ) : (
              <span
                aria-hidden="true"
                className="size-4 rounded-full border border-current opacity-40"
              />
            )}
          </button>

          <button
            type="button"
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-(--border-glass) bg-(--surface-nav) px-3.5 font-mono text-[10px] uppercase tracking-[0.16em] text-(--ink-primary) shadow-(--shadow-card) backdrop-blur-xl outline-none transition-colors duration-200 hover:border-(--border-glass-hover) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent) sm:text-[11px]"
          >
            <span>{mobileOpen ? 'Close' : 'Menu'}</span>
            {mobileOpen ? (
              <X aria-hidden="true" className="size-3.5 text-(--ink-secondary)" />
            ) : (
              <Menu aria-hidden="true" className="size-3.5 text-(--ink-secondary)" />
            )}
          </button>
        </div>

        {mobileOpen ? (
          <nav
            id="mobile-nav-drawer"
            aria-label="Mobile navigation"
            className="pointer-events-auto absolute right-0 top-full mt-2.5 w-[min(17.5rem,calc(100vw-1.5rem))] overflow-hidden rounded-3xl border border-(--border-glass) bg-(--surface-nav) p-3 shadow-(--shadow-card) backdrop-blur-xl"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-(--hairline-top) to-transparent"
            />
            <div className="mb-2 flex items-center justify-between border-b border-dashed border-(--border-dashed) px-2 pb-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-(--ink-muted)">
                {SITE_IDENTITY.fullName}
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-(--accent)">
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
                      className={`flex items-center justify-between rounded-2xl border px-3.5 py-2.5 font-mono text-[11px] uppercase tracking-[0.18em] outline-none transition-colors duration-200 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent) ${
                        isActive
                          ? 'border-(--border-glass-hover) bg-(--surface-pill-hover) text-(--ink-primary)'
                          : 'border-transparent bg-transparent text-(--ink-secondary) hover:bg-(--surface-pill) hover:text-(--ink-primary)'
                      }`}
                    >
                      <span>{item.label}</span>
                      {isActive ? (
                        <span
                          aria-hidden="true"
                          className="size-1.5 rounded-full bg-(--accent) shadow-[0_0_8px_var(--accent)]"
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
