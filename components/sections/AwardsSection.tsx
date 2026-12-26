import type { CSSProperties } from 'react'
import { ArrowUpRight, BookOpen, Medal, Trophy, type LucideIcon } from 'lucide-react'
import { AWARDS_AND_PUBLICATIONS, type AwardCategory } from '@/lib/portfolio-data'

const CATEGORY_STYLE: Record<
  AwardCategory,
  { label: string; icon: LucideIcon; accent: string; ctaLabel: string }
> = {
  award: {
    label: 'Award',
    icon: Trophy,
    accent: '#ffd84d',
    ctaLabel: 'View Recognition',
  },
  publication: {
    label: 'Publication',
    icon: BookOpen,
    accent: '#38bdf8',
    ctaLabel: 'Read Publication',
  },
  competition: {
    label: 'Competition',
    icon: Medal,
    accent: '#4ade80',
    ctaLabel: 'View Highlight',
  },
}

export function AwardsSection() {
  return (
    <section
      id="awards"
      className="relative scroll-mt-24 border-t border-dashed border-white/10 py-24 sm:py-32"
    >
      <div className="mx-auto w-full max-w-6xl px-6 sm:px-10">
        <div data-reveal="">
          <p className="label-mono text-white/50">
            <span className="text-(--accent)">07</span> / Awards &amp; Publications
          </p>
          <h2 className="headline mt-3 text-3xl text-white sm:text-5xl">
            Recognition &amp; Writing
          </h2>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/60 sm:text-base">
            Competition finishes, university honors, technical articles, and robotics
            milestones with direct source links.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {AWARDS_AND_PUBLICATIONS.map((item, idx) => {
            const meta = CATEGORY_STYLE[item.category]
            const Icon = meta.icon

            return (
              <article
                key={item.id}
                data-glass="true"
                data-reveal=""
                style={
                  {
                    '--reveal-delay': `${idx * 0.05}s`,
                  } as CSSProperties
                }
                className="group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl border border-white/15 bg-white/[0.04] p-6 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_20px_50px_-24px_rgba(0,0,0,0.7)] transition-[transform,border-color,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:border-white/25 hover:bg-white/[0.065] motion-reduce:hover:translate-y-0"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px opacity-85"
                  style={{
                    background: `linear-gradient(90deg, transparent 8%, ${meta.accent} 50%, transparent 92%)`,
                  }}
                />

                <div className="relative z-[2]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-white/60">
                      <span
                        aria-hidden="true"
                        className="size-1.5 rounded-full"
                        style={{
                          backgroundColor: meta.accent,
                          boxShadow: `0 0 10px ${meta.accent}`,
                        }}
                      />
                      {meta.label}
                    </span>

                    <span className="inline-flex size-9 items-center justify-center rounded-xl border border-white/12 bg-white/[0.05] text-white/80 transition-colors group-hover:border-white/25 group-hover:text-white">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                  </div>

                  <h3 className="mt-4 font-display text-lg font-light leading-snug tracking-tight text-white">
                    {item.title}
                  </h3>

                  <p className="mt-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-white/45">
                    {item.context}
                  </p>

                  <p className="mt-3 text-sm leading-relaxed text-white/65">
                    {item.description}
                  </p>
                </div>

                <div className="relative z-[2] mt-6 border-t border-dashed border-white/10 pt-4">
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.16em] text-white/80 transition-colors hover:text-(--accent)"
                  >
                    <span>{meta.ctaLabel}</span>
                    <ArrowUpRight
                      className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      aria-hidden="true"
                    />
                  </a>
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
