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
  { icon: LucideIcon; accent: string; span: string }
> = {
  languages: {
    icon: Terminal,
    accent: '#ff4d5e',
    span: 'lg:col-span-4',
  },
  'web-backend': {
    icon: Globe,
    accent: '#ff9a3c',
    span: 'lg:col-span-5',
  },
  databases: {
    icon: Database,
    accent: '#ffd84d',
    span: 'lg:col-span-3',
  },
  'ai-vision': {
    icon: BrainCircuit,
    accent: '#4ade80',
    span: 'lg:col-span-6',
  },
  'robotics-embedded': {
    icon: Cpu,
    accent: '#38bdf8',
    span: 'lg:col-span-6',
  },
  'tools-devops': {
    icon: Wrench,
    accent: '#6d7cff',
    span: 'lg:col-span-6',
  },
  engineering: {
    icon: Layers,
    accent: '#c084fc',
    span: 'md:col-span-2 lg:col-span-6',
  },
}

export function SkillsSection() {
  return (
    <section
      id="skills"
      className="relative scroll-mt-24 border-t border-dashed border-white/10 py-24 sm:py-32"
    >
      <div className="mx-auto w-full max-w-6xl px-6 sm:px-10">
        <div data-reveal="">
          <p className="label-mono text-white/50">
            <span className="text-(--accent)">05</span> / Skills
          </p>
          <h2 className="headline mt-3 text-3xl text-white sm:text-5xl">
            Technical Stack
          </h2>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/60 sm:text-base">
            Core languages, full-stack frameworks, computer vision pipelines, robotics
            tooling, and engineering practices applied across projects and research.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-12">
          {SKILL_GROUPS.map((group, idx) => {
            const meta = GROUP_META[group.id] ?? {
              icon: Layers,
              accent: '#a5b4fc',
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
                className={`group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-white/15 bg-white/[0.04] p-6 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_20px_50px_-24px_rgba(0,0,0,0.7)] transition-[transform,border-color,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/[0.065] motion-reduce:hover:translate-y-0 ${meta.span}`}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px opacity-80"
                  style={{
                    background: `linear-gradient(90deg, transparent 8%, ${meta.accent} 50%, transparent 92%)`,
                  }}
                />

                <div className="relative z-[2]">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className="inline-flex size-9 items-center justify-center rounded-xl border border-white/12 bg-white/[0.05] text-white/80 transition-colors group-hover:border-white/25 group-hover:text-white"
                        style={{
                          boxShadow: `0 0 24px -10px ${meta.accent}`,
                        }}
                      >
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <h3 className="font-display text-base font-light tracking-tight text-white sm:text-lg">
                        {group.category}
                      </h3>
                    </div>

                    <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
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
                        className="rounded-full border border-white/12 bg-white/[0.04] px-3 py-1 font-mono text-xs text-white/80 transition-colors hover:border-white/25 hover:bg-white/[0.09] hover:text-white"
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
