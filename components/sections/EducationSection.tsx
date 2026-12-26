import type { CSSProperties } from "react";
import { ArrowUpRight, GraduationCap, MapPin } from "lucide-react";
import { EDUCATION } from "@/lib/portfolio-data";

export function EducationSection() {
  return (
    <section
      id="education"
      className="relative border-t border-dashed border-white/10 py-24 sm:py-32"
    >
      <div className="mx-auto max-w-6xl px-6 sm:px-10">
        <div data-reveal="" className="mb-12 sm:mb-16">
          <p className="label-mono text-white/50">
            <span className="text-[var(--accent)]">03</span> / Education
          </p>
          <h2 className="headline mt-3 text-3xl text-white sm:text-5xl">
            Education
          </h2>
        </div>

        <div className="relative ml-2 space-y-6 border-l border-dashed border-white/15 pl-7 sm:ml-4 sm:space-y-8 sm:pl-10">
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
                    ? "bg-[var(--accent)] shadow-[0_0_16px_var(--accent)]"
                    : "border border-white/35 bg-[#06060a]"
                }`}
              >
                {item.current && (
                  <span className="absolute inline-flex size-5 rounded-full bg-[var(--accent)]/35 motion-safe:animate-ping" />
                )}
              </span>

              <article
                data-glass="true"
                className="relative overflow-hidden rounded-3xl border border-white/15 bg-white/[0.04] p-6 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_20px_50px_-24px_rgba(0,0,0,0.7)] transition-[border-color,background-color] duration-300 hover:border-white/25 hover:bg-white/[0.06] sm:p-8"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="label-mono text-white/50">
                    {item.period}
                  </span>

                  {item.current && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-emerald-300">
                      <span aria-hidden="true" className="relative flex size-1.5">
                        <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400/75 motion-safe:animate-ping" />
                        <span className="relative inline-flex size-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                      </span>
                      Current
                    </span>
                  )}
                </div>

                <h3 className="mt-3 text-lg font-medium leading-snug text-white sm:text-xl">
                  {item.degree}
                </h3>

                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                  {item.url ? (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 font-medium text-[var(--accent)] transition-colors hover:text-white"
                    >
                      <GraduationCap aria-hidden="true" className="size-4" />
                      <span>{item.institution}</span>
                      <ArrowUpRight aria-hidden="true" className="size-3.5" />
                    </a>
                  ) : (
                    <span className="inline-flex items-center gap-2 font-medium text-white/80">
                      <GraduationCap
                        aria-hidden="true"
                        className="size-4 text-[var(--accent)]"
                      />
                      <span>{item.institution}</span>
                    </span>
                  )}

                  <span className="inline-flex items-center gap-1.5 font-mono text-xs text-white/50">
                    <MapPin
                      aria-hidden="true"
                      className="size-3.5 text-white/40"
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
