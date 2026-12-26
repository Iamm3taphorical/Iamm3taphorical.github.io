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

const FOCUS_ICONS: Record<string, { icon: LucideIcon; accent: string }> = {
  'dsa-java': { icon: Code2, accent: '#ff4d5e' },
  'computer-vision': { icon: Brain, accent: '#ffd84d' },
  'robotics-integration': { icon: Cpu, accent: '#4ade80' },
  'fullstack-dev': { icon: Layers, accent: '#38bdf8' },
  'ai-training-eval': { icon: Sparkles, accent: '#c084fc' },
  'competitive-programming': { icon: Rocket, accent: '#ff9a3c' },
  'engineering-practices': { icon: GitBranch, accent: '#6d7cff' },
  'open-source-teaching': { icon: BookOpen, accent: '#a5b4fc' },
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
      className="relative scroll-mt-24 border-t border-dashed border-white/10 py-24 sm:py-32"
    >
      <div className="mx-auto w-full max-w-6xl px-6 sm:px-10">
        <div data-reveal="">
          <p className="label-mono text-white/50">
            <span className="text-(--accent)">06</span> / Current Focus
          </p>
          <h2 className="headline mt-3 text-3xl text-white sm:text-5xl">
            Active Engineering Tracks
          </h2>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/60 sm:text-base">
            Core domains where I am actively building, refining problem-solving speed,
            and shipping systems.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {CURRENT_FOCUS.map((track, idx) => {
            const visual = FOCUS_ICONS[track.id] ?? {
              icon: Code2,
              accent: '#a5b4fc',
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
                className="group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl border border-white/15 bg-white/[0.04] p-6 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_20px_50px_-24px_rgba(0,0,0,0.7)] transition-[transform,border-color,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/[0.065] motion-reduce:hover:translate-y-0"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px opacity-75"
                  style={{
                    background: `linear-gradient(90deg, transparent 10%, ${visual.accent} 50%, transparent 90%)`,
                  }}
                />

                <div className="relative z-[2]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex size-9 items-center justify-center rounded-xl border border-white/12 bg-white/[0.05] text-white/80 transition-colors group-hover:border-white/25 group-hover:text-white">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>

                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-white/45">
                      <span
                        aria-hidden="true"
                        className="size-1.5 rounded-full"
                        style={{
                          backgroundColor: visual.accent,
                          boxShadow: `0 0 8px ${visual.accent}`,
                        }}
                      />
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                  </div>

                  <h3 className="mt-4 font-display text-base font-light leading-snug tracking-tight text-white">
                    {track.title}
                  </h3>

                  <p className="mt-2.5 text-xs leading-relaxed text-white/60 sm:text-sm">
                    {track.description}
                  </p>
                </div>

                {links.length > 0 && (
                  <div className="relative z-[2] mt-5 flex flex-wrap gap-2 border-t border-dashed border-white/10 pt-4">
                    {links.map((link) => (
                      <a
                        key={link.label}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-white/75 transition-colors hover:border-white/30 hover:bg-white/[0.09] hover:text-white"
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
