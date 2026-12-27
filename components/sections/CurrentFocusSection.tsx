import type { CSSProperties } from 'react'
import {
  ArrowUpRight,
  BookOpen,
  Brain,
  Code2,
  Cpu,
  GitBranch,
  Layers,
  Rocket,
  Sparkles,
  type LucideIcon,
} from 'lucide-react'
import { CURRENT_FOCUS, EXPERIENCES, SITE_IDENTITY } from '@/lib/portfolio-data'

interface FocusLink {
  label: string
  url: string
}

const FOCUS_ICONS: Record<string, { icon: LucideIcon; accentClass: string }> = {
  'dsa-java': {
    icon: Code2,
    accentClass: '[--card-accent:#dc2626] dark:[--card-accent:#ff4d5e]',
  },
  'computer-vision': {
    icon: Brain,
    accentClass: '[--card-accent:var(--badge-amber-text)]',
  },
  'robotics-integration': {
    icon: Cpu,
    accentClass: '[--card-accent:var(--badge-emerald-text)]',
  },
  'fullstack-dev': {
    icon: Layers,
    accentClass: '[--card-accent:var(--badge-sky-text)]',
  },
  'ai-training-eval': {
    icon: Sparkles,
    accentClass: '[--card-accent:#7c3aed] dark:[--card-accent:#c084fc]',
  },
  'competitive-programming': {
    icon: Rocket,
    accentClass: '[--card-accent:#d97706] dark:[--card-accent:#ff9a3c]',
  },
  'engineering-practices': {
    icon: GitBranch,
    accentClass: '[--card-accent:var(--badge-indigo-text)]',
  },
  'open-source-teaching': {
    icon: BookOpen,
    accentClass: '[--card-accent:var(--accent)]',
  },
}

const PROFILE_LINKS = new Map(SITE_IDENTITY.profiles.map((p) => [p.id, p.url]))
const SUPERANNOTATE_URL = EXPERIENCES.find((e) => e.id === 'superannotate')?.url

function getFocusLinks(id: string): FocusLink[] {
  if (id === 'competitive-programming') {
    return (
      [
        { label: 'Codeforces', url: PROFILE_LINKS.get('codeforces') },
        { label: 'LeetCode', url: PROFILE_LINKS.get('leetcode') },
        { label: 'HackerRank', url: PROFILE_LINKS.get('hackerrank') },
      ].filter((item): item is FocusLink => Boolean(item.url))
    )
  }

  if (id === 'ai-training-eval' && SUPERANNOTATE_URL) {
    return [{ label: 'SME Careers', url: SUPERANNOTATE_URL }]
  }

  if (id === 'open-source-teaching') {
    const githubUrl = PROFILE_LINKS.get('github')
    if (githubUrl) return [{ label: 'GitHub', url: githubUrl }]
  }

  return []
}

export function CurrentFocusSection() {
  return (
    <section
      id="focus"
      className="relative scroll-mt-24 border-t border-dashed border-(--border-dashed) py-24 sm:py-32"
    >
      <div className="mx-auto w-full max-w-6xl px-6 sm:px-10">
        <div data-reveal="" data-prism-motion="heading">
          <p className="label-mono text-(--ink-muted)">
            <span className="text-(--accent)">06</span> / Current Focus
          </p>
          <h2 className="headline mt-3 text-3xl text-(--ink-primary) sm:text-5xl">
            Active Engineering Tracks
          </h2>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-(--ink-muted) sm:text-base">
            Core domains where I am actively building, refining problem-solving speed,
            and shipping systems.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {CURRENT_FOCUS.map((track, idx) => {
            const visual = FOCUS_ICONS[track.id] ?? {
              icon: Code2,
              accentClass: '[--card-accent:var(--accent)]',
            }
            const Icon = visual.icon
            const links = getFocusLinks(track.id)

            return (
              <article
                key={track.id}
                data-glass="true"
                data-reveal=""
                style={
                  {
                    '--reveal-delay': `${idx * 0.04}s`,
                  } as CSSProperties
                }
                className={`group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl border border-(--border-glass) bg-(--surface-glass) p-6 backdrop-blur-xl shadow-(--shadow-card) transition-[transform,border-color,background-color,color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:border-(--border-glass-hover) hover:bg-(--surface-glass-hover) motion-reduce:hover:translate-y-0 ${visual.accentClass}`}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px opacity-75"
                  style={{
                    background:
                      'linear-gradient(90deg, transparent 10%, var(--card-accent) 50%, transparent 90%)',
                  }}
                />

                <div className="relative z-[2]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex size-9 items-center justify-center rounded-xl border border-(--border-glass) bg-(--surface-pill) text-(--ink-secondary) transition-colors group-hover:border-(--border-glass-hover) group-hover:text-(--ink-primary)">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>

                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-(--ink-subtle)">
                      <span
                        aria-hidden="true"
                        className="size-1.5 rounded-full"
                        style={{
                          backgroundColor: 'var(--card-accent)',
                          boxShadow: '0 0 8px var(--card-accent)',
                        }}
                      />
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                  </div>

                  <h3 className="mt-4 font-display text-base font-light leading-snug tracking-tight text-(--ink-primary)">
                    {track.title}
                  </h3>

                  <p className="mt-2.5 text-xs leading-relaxed text-(--ink-muted) sm:text-sm">
                    {track.description}
                  </p>
                </div>

                {links.length > 0 && (
                  <div className="relative z-[2] mt-5 flex flex-wrap gap-2 border-t border-dashed border-(--border-dashed) pt-4">
                    {links.map((link) => (
                      <a
                        key={link.label}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-(--border-glass) bg-(--surface-pill) px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-(--ink-secondary) transition-colors hover:border-(--border-glass-hover) hover:bg-(--surface-pill-hover) hover:text-(--ink-primary)"
                      >
                        <span>{link.label}</span>
                        <ArrowUpRight className="size-3" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
