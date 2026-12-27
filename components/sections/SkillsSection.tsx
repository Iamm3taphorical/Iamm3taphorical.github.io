import type { CSSProperties } from 'react'
import {
  BrainCircuit,
  Cpu,
  Database,
  Globe,
  Layers,
  Terminal,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import { SKILL_GROUPS } from '@/lib/portfolio-data'

const GROUP_META: Record<
  string,
  { icon: LucideIcon; accentClass: string; span: string }
> = {
  languages: {
    icon: Terminal,
    accentClass: '[--card-accent:#dc2626] dark:[--card-accent:#ff4d5e]',
    span: 'lg:col-span-4',
  },
  'web-backend': {
    icon: Globe,
    accentClass: '[--card-accent:#d97706] dark:[--card-accent:#ff9a3c]',
    span: 'lg:col-span-5',
  },
  databases: {
    icon: Database,
    accentClass: '[--card-accent:var(--badge-amber-text)]',
    span: 'lg:col-span-3',
  },
  'ai-vision': {
    icon: BrainCircuit,
    accentClass: '[--card-accent:var(--badge-emerald-text)]',
    span: 'lg:col-span-6',
  },
  'robotics-embedded': {
    icon: Cpu,
    accentClass: '[--card-accent:var(--badge-sky-text)]',
    span: 'lg:col-span-6',
  },
  'tools-devops': {
    icon: Wrench,
    accentClass: '[--card-accent:var(--badge-indigo-text)]',
    span: 'lg:col-span-6',
  },
  engineering: {
    icon: Layers,
    accentClass: '[--card-accent:#7c3aed] dark:[--card-accent:#c084fc]',
    span: 'md:col-span-2 lg:col-span-6',
  },
}

export function SkillsSection() {
  return (
    <section
      id="skills"
      className="relative scroll-mt-24 border-t border-dashed border-(--border-dashed) py-24 sm:py-32"
    >
      <div className="mx-auto w-full max-w-6xl px-6 sm:px-10">
        <div data-reveal="" data-prism-motion="heading">
          <p className="label-mono text-(--ink-muted)">
            <span className="text-(--accent)">05</span> / Skills
          </p>
          <h2 className="headline mt-3 text-3xl text-(--ink-primary) sm:text-5xl">
            Technical Stack
          </h2>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-(--ink-muted) sm:text-base">
            Core languages, full-stack frameworks, computer vision pipelines, robotics
            tooling, and engineering practices applied across projects and research.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-12">
          {SKILL_GROUPS.map((group, idx) => {
            const meta = GROUP_META[group.id] ?? {
              icon: Layers,
              accentClass: '[--card-accent:var(--accent)]',
              span: 'lg:col-span-6',
            }
            const Icon = meta.icon

            return (
              <article
                key={group.id}
                data-glass="true"
                data-reveal=""
                style={
                  {
                    '--reveal-delay': `${idx * 0.05}s`,
                  } as CSSProperties
                }
                className={`group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-(--border-glass) bg-(--surface-glass) p-6 backdrop-blur-xl shadow-(--shadow-card) transition-[transform,border-color,background-color,color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:border-(--border-glass-hover) hover:bg-(--surface-glass-hover) motion-reduce:hover:translate-y-0 ${meta.accentClass} ${meta.span}`}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px opacity-80"
                  style={{
                    background:
                      'linear-gradient(90deg, transparent 8%, var(--card-accent) 50%, transparent 92%)',
                  }}
                />

                <div className="relative z-[2]">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className="inline-flex size-9 items-center justify-center rounded-xl border border-(--border-glass) bg-(--surface-pill) text-(--ink-secondary) transition-colors group-hover:border-(--border-glass-hover) group-hover:text-(--ink-primary)"
                        style={{
                          boxShadow: '0 0 24px -10px var(--card-accent)',
                        }}
                      >
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <h3 className="font-display text-base font-light tracking-tight text-(--ink-primary) sm:text-lg">
                        {group.category}
                      </h3>
                    </div>

                    <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-(--ink-subtle)">
                      {group.items.length}
                    </span>
                  </div>

                  <ul
                    className="mt-5 flex flex-wrap gap-2"
                    aria-label={`${group.category} skills`}
                  >
                    {group.items.map((skill) => (
                      <li
                        key={skill}
                        className="rounded-full border border-(--border-glass) bg-(--surface-pill) px-3 py-1 font-mono text-xs text-(--ink-secondary) transition-colors hover:border-(--border-glass-hover) hover:bg-(--surface-pill-hover) hover:text-(--ink-primary)"
                      >
                        {skill}
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
