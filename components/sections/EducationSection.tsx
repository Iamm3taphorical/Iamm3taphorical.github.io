import type { CSSProperties } from "react";
import { ArrowUpRight, GraduationCap, MapPin } from "lucide-react";
import { EDUCATION } from "@/lib/portfolio-data";

export function EducationSection() {
  return (
    <section
      id="education"
      className="relative border-t border-dashed border-(--border-dashed) py-24 sm:py-32"
    >
      <div className="mx-auto max-w-6xl px-6 sm:px-10">
        <div data-reveal="" data-prism-motion="heading" className="mb-12 sm:mb-16">
          <p className="label-mono text-(--ink-muted)">
            <span className="text-(--accent)">03</span> / Education
          </p>
          <h2 className="headline mt-3 text-3xl text-(--ink-primary) sm:text-5xl">
            Education
          </h2>
        </div>

        <div className="relative ml-2 space-y-6 border-l border-dashed border-(--border-dashed) pl-7 sm:ml-4 sm:space-y-8 sm:pl-10">
          {EDUCATION.map((item, index) => (
            <div
              key={item.id}
              data-reveal=""
              style={{ "--reveal-delay": `${index * 0.08}s` } as CSSProperties}
              className="relative"
            >
              <span
                aria-hidden="true"
                className={`absolute -left-[34px] top-8 flex size-3 items-center justify-center rounded-full sm:-left-[46px] ${
                  item.current
                    ? "bg-(--accent) shadow-[0_0_16px_var(--accent)]"
                    : "border border-(--border-glass-hover) bg-(--surface-void)"
                }`}
              >
                {item.current && (
                  <span className="absolute inline-flex size-5 rounded-full bg-(--accent)/35 motion-safe:animate-ping" />
                )}
              </span>

              <article
                data-glass="true"
                className="relative overflow-hidden rounded-3xl border border-(--border-glass) bg-(--surface-glass) p-6 shadow-(--shadow-card) backdrop-blur-xl transition-[border-color,background-color] duration-300 hover:border-(--border-glass-hover) hover:bg-(--surface-glass-hover) sm:p-8"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-(--hairline-top) to-transparent"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="label-mono text-(--ink-muted)">
                    {item.period}
                  </span>

                  {item.current && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-(--badge-emerald-border) bg-(--badge-emerald-bg) px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-(--badge-emerald-text)">
                      <span aria-hidden="true" className="relative flex size-1.5">
                        <span className="absolute inline-flex h-full w-full rounded-full bg-(--badge-emerald-text)/60 motion-safe:animate-ping" />
                        <span className="relative inline-flex size-1.5 rounded-full bg-(--badge-emerald-text) shadow-[0_0_8px_var(--badge-emerald-text)]" />
                      </span>
                      Current
                    </span>
                  )}
                </div>

                <h3 className="mt-3 text-lg font-medium leading-snug text-(--ink-primary) sm:text-xl">
                  {item.degree}
                </h3>

                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                  {item.url ? (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 font-medium text-(--accent) underline-offset-4 transition-colors hover:text-(--ink-primary) hover:underline"
                    >
                      <GraduationCap aria-hidden="true" className="size-4" />
                      <span>{item.institution}</span>
                      <ArrowUpRight aria-hidden="true" className="size-3.5" />
                    </a>
                  ) : (
                    <span className="inline-flex items-center gap-2 font-medium text-(--ink-secondary)">
                      <GraduationCap
                        aria-hidden="true"
                        className="size-4 text-(--accent)"
                      />
                      <span>{item.institution}</span>
                    </span>
                  )}

                  <span className="inline-flex items-center gap-1.5 font-mono text-xs text-(--ink-muted)">
                    <MapPin
                      aria-hidden="true"
                      className="size-3.5 text-(--ink-subtle)"
                    />
                    {item.location}
                  </span>
                </div>
              </article>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
