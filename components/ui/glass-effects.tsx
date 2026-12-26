"use client";

import { useEffect } from "react";

export function GlassEffectsObserver() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const root = document.documentElement;
    root.setAttribute("data-js", "");
    root.setAttribute("data-entered", "");

    // ------------------------------------------------------------------
    // 1. Chromatic [data-glass] spotlight & border tracking
    // ------------------------------------------------------------------
    let activeGlass: HTMLElement | null = null;
    let pendingEl: HTMLElement | null = null;
    let pendingClientX = 0;
    let pendingClientY = 0;
    let glassRafId: number | null = null;

    const clearLit = (el: HTMLElement | null) => {
      if (el) {
        el.removeAttribute("data-lit");
      }
    };

    const updateGlassMetrics = (
      el: HTMLElement,
      clientX: number,
      clientY: number
    ) => {
      const rect = el.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      el.style.setProperty("--glass-x", `${x.toFixed(1)}px`);
      el.style.setProperty("--glass-y", `${y.toFixed(1)}px`);
      if (el.getAttribute("data-lit") !== "true") {
        el.setAttribute("data-lit", "true");
      }
    };

    const flushGlassMove = () => {
      glassRafId = null;
      if (!pendingEl || !pendingEl.isConnected) return;
      updateGlassMetrics(pendingEl, pendingClientX, pendingClientY);
    };

    const scheduleGlassMove = (
      el: HTMLElement,
      clientX: number,
      clientY: number
    ) => {
      pendingEl = el;
      pendingClientX = clientX;
      pendingClientY = clientY;
      if (glassRafId === null) {
        glassRafId = window.requestAnimationFrame(flushGlassMove);
      }
    };

    const findGlassTarget = (target: EventTarget | null): HTMLElement | null => {
      if (!(target instanceof Element)) return null;
      return target.closest<HTMLElement>("[data-glass]");
    };

    const handlePointerMove = (event: PointerEvent) => {
      const nextGlass = findGlassTarget(event.target);
      if (!nextGlass) {
        if (activeGlass) {
          clearLit(activeGlass);
          activeGlass = null;
          pendingEl = null;
        }
        return;
      }

      if (activeGlass && activeGlass !== nextGlass) {
        clearLit(activeGlass);
      }
      activeGlass = nextGlass;
      scheduleGlassMove(nextGlass, event.clientX, event.clientY);
    };

    const handlePointerLeaveCapture = (event: PointerEvent) => {
      if (
        event.target === document ||
        event.target === document.documentElement
      ) {
        clearLit(activeGlass);
        activeGlass = null;
        pendingEl = null;
        return;
      }

      if (!activeGlass || event.target !== activeGlass) return;
      const related = event.relatedTarget;
      if (related instanceof Node && activeGlass.contains(related)) return;

      clearLit(activeGlass);
      activeGlass = null;
      pendingEl = null;
    };

    const handleDocumentMouseLeave = () => {
      clearLit(activeGlass);
      activeGlass = null;
      pendingEl = null;
    };

    const handleTouchStart = (event: TouchEvent) => {
      const nextGlass = findGlassTarget(event.target);
      if (activeGlass && activeGlass !== nextGlass) {
        clearLit(activeGlass);
      }
      if (!nextGlass || event.touches.length === 0) {
        activeGlass = null;
        pendingEl = null;
        return;
      }
      activeGlass = nextGlass;
      const touch = event.touches[0];
      updateGlassMetrics(nextGlass, touch.clientX, touch.clientY);
    };

    const handleTouchMove = (event: TouchEvent) => {
      if (!activeGlass || event.touches.length === 0) return;
      const touch = event.touches[0];
      scheduleGlassMove(activeGlass, touch.clientX, touch.clientY);
    };

    const handleTouchEnd = () => {
      clearLit(activeGlass);
      activeGlass = null;
      pendingEl = null;
    };

    document.addEventListener("pointermove", handlePointerMove, {
      passive: true,
    });
    document.addEventListener("pointerleave", handlePointerLeaveCapture, {
      capture: true,
      passive: true,
    });
    document.addEventListener("pointercancel", handleDocumentMouseLeave, {
      passive: true,
    });
    document.addEventListener("mouseleave", handleDocumentMouseLeave, {
      passive: true,
    });
    document.addEventListener("touchstart", handleTouchStart, {
      passive: true,
    });
    document.addEventListener("touchmove", handleTouchMove, { passive: true });
    document.addEventListener("touchend", handleTouchEnd, { passive: true });
    document.addEventListener("touchcancel", handleTouchEnd, { passive: true });
    window.addEventListener("blur", handleDocumentMouseLeave);

    // ------------------------------------------------------------------
    // 2. [data-reveal] IntersectionObserver + MutationObserver rescan
    // ------------------------------------------------------------------
    const motionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let reducedMotion = motionQuery?.matches ?? false;

    const revealElement = (el: Element) => {
      if (el.getAttribute("data-revealed") !== "true") {
        el.setAttribute("data-revealed", "true");
      }
    };

    const io: IntersectionObserver | null =
      !reducedMotion && typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              for (const entry of entries) {
                if (
                  entry.isIntersecting ||
                  entry.boundingClientRect.top < window.innerHeight * 0.98
                ) {
                  revealElement(entry.target);
                  io?.unobserve(entry.target);
                }
              }
            },
            {
              threshold: 0.01,
              rootMargin: "0px 0px 40px 0px",
            }
          )
        : null;

    const scanRevealElements = () => {
      const targets = document.querySelectorAll(
        "[data-reveal]:not([data-revealed])"
      );
      const viewportLimit = window.innerHeight * 0.98;

      targets.forEach((el) => {
        if (reducedMotion || !io) {
          revealElement(el);
          return;
        }

        const rect = el.getBoundingClientRect();
        const isMeasured = rect.width > 0 || rect.height > 0;
        if (isMeasured && rect.top < viewportLimit) {
          revealElement(el);
        } else {
          io.observe(el);
        }
      });
    };

    scanRevealElements();

    let scanRafId: number | null = null;
    const scheduleScan = () => {
      if (scanRafId !== null) return;
      scanRafId = window.requestAnimationFrame(() => {
        scanRafId = null;
        scanRevealElements();
      });
    };

    const mo = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === "childList" && mutation.addedNodes.length > 0) {
          scheduleScan();
          scheduleScrollUpdate(true);
          return;
        }
        if (mutation.type === "attributes") {
          scheduleScan();
          scheduleScrollUpdate(true);
          return;
        }
      }
    });

    if (document.body) {
      mo.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["hidden", "open"],
      });
    }

    // ------------------------------------------------------------------
    // 3. Scroll-driven optical progress & spectral color grading
    // ------------------------------------------------------------------
    let scrollRafId: number | null = null;
    let lastProgress = "";
    let lastHue = "";

    const updateScrollMetrics = () => {
      scrollRafId = null;
      if (scrollRangeDirty) {
        maxScroll = Math.max(0, root.scrollHeight - window.innerHeight);
        scrollRangeDirty = false;
      }
      const scrollTop = Math.max(0, window.scrollY || root.scrollTop || 0);
      const progress = maxScroll > 0 ? Math.min(1, scrollTop / maxScroll) : 0;
      const hue = 225 + progress * 90;

      const nextProgress = progress.toFixed(4);
      const nextHue = `${hue.toFixed(2)}deg`;

      if (nextProgress !== lastProgress) {
        lastProgress = nextProgress;
        root.style.setProperty("--scroll-progress", nextProgress);
      }
      if (nextHue !== lastHue) {
        lastHue = nextHue;
        root.style.setProperty("--scroll-hue", nextHue);
      }
    };

    let maxScroll = 0;
    let scrollRangeDirty = true;
    const scheduleScrollUpdate = (refreshRange = false) => {
      if (refreshRange) scrollRangeDirty = true;
      if (scrollRafId === null) {
        scrollRafId = window.requestAnimationFrame(updateScrollMetrics);
      }
    };

    updateScrollMetrics();
    const handleScroll = () => scheduleScrollUpdate();
    window.addEventListener("scroll", handleScroll, { passive: true });
    const handleResize = () => scheduleScrollUpdate(true);
    window.addEventListener("resize", handleResize, { passive: true });

    const handleToggle = () => {
      scheduleScan();
      scheduleScrollUpdate(true);
    };
    document.addEventListener("toggle", handleToggle, {
      capture: true,
      passive: true,
    });

    const handleMotionChange = (event: MediaQueryListEvent) => {
      reducedMotion = event.matches;
      if (reducedMotion) {
        io?.disconnect();
        scanRevealElements();
      }
    };
    motionQuery?.addEventListener("change", handleMotionChange);

    return () => {
      if (glassRafId !== null) window.cancelAnimationFrame(glassRafId);
      if (scanRafId !== null) window.cancelAnimationFrame(scanRafId);
      if (scrollRafId !== null) window.cancelAnimationFrame(scrollRafId);

      clearLit(activeGlass);
      document.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerleave", handlePointerLeaveCapture, {
        capture: true,
      });
      document.removeEventListener("pointercancel", handleDocumentMouseLeave);
      document.removeEventListener("mouseleave", handleDocumentMouseLeave);
      document.removeEventListener("touchstart", handleTouchStart);
      document.removeEventListener("touchmove", handleTouchMove);
      document.removeEventListener("touchend", handleTouchEnd);
      document.removeEventListener("touchcancel", handleTouchEnd);
      window.removeEventListener("blur", handleDocumentMouseLeave);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleResize);

      document.removeEventListener("toggle", handleToggle, { capture: true });
      motionQuery?.removeEventListener("change", handleMotionChange);
      mo.disconnect();
      io?.disconnect();
    };
  }, []);

  return null;
}

export default GlassEffectsObserver;
