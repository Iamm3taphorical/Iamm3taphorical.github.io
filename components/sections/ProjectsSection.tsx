'use client'

import { useState, type CSSProperties } from 'react'
import { ArrowUpRight, Award, Code2, Cpu, FolderGit2, Github, Wrench } from 'lucide-react'
import {
  ADDITIONAL_PROJECTS,
  FEATURED_PROJECTS,
  PROJECTS,
  type ProjectCategory,
  type ProjectItem,
} from '@/lib/portfolio-data'

type FilterKey = 'all' | ProjectCategory

interface FilterTab {
  key: FilterKey
  label: string
  count: number
}

const CATEGORY_META: Record<
  ProjectCategory,
  { label: string; accent: string; icon: typeof Cpu }
> = {
  'ai-vision': {
    label: 'AI & Vision',
    accent: '#38bdf8',
    icon: Cpu,
  },
  fullstack: {
    label: 'Full-Stack',
    accent: '#c084fc',
    icon: Code2,
  },
  tools: {
    label: 'Tools',
    accent: '#4ade80',
    icon: Wrench,
  },
}

const FILTER_TABS: FilterTab[] = [
  { key: 'all', label: 'All', count: PROJECTS.length },
  {
    key: 'ai-vision',
    label: 'AI & Vision',
    count: PROJECTS.filter((p) => p.category === 'ai-vision').length,
  },
  {
    key: 'fullstack',
    label: 'Full-Stack',
    count: PROJECTS.filter((p) => p.category === 'fullstack').length,
  },
  {
    key: 'tools',
    label: 'Tools',
    count: PROJECTS.filter((p) => p.category === 'tools').length,
  },
]

function getLiveButtonLabel(liveLabel?: string): string {
  if (!liveLabel) return 'Live'
  if (liveLabel.toLowerCase() === 'writeup') return 'Write-up'
  return liveLabel
}

function ProjectCard({
  project,
  featured = false,
  animateReveal = true,
  revealIndex = 0,
  className = '',
}: {
  project: ProjectItem
  featured?: boolean
  animateReveal?: boolean
  revealIndex?: number
  className?: string
}) {
  const meta = CATEGORY_META[project.category]
  const CategoryIcon = meta.icon
  const liveText = getLiveButtonLabel(project.liveLabel)

  return (
    <article
      data-glass="true"
      {...(animateReveal
        ? {
            'data-reveal': '',
            style: {
              '--reveal-delay': `${Math.min(revealIndex * 0.05, 0.35)}s`,
            } as CSSProperties,
          }
        : {})}
      className={`group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl border border-white/15 bg-white/[0.04] backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_20px_50px_-24px_rgba(0,0,0,0.7)] transition-[transform,border-color,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:border-white/25 hover:bg-white/[0.065] motion-reduce:hover:translate-y-0 ${
        featured ? 'p-6 sm:p-7' : 'p-5 sm:p-6'
      } ${className}`}
    >
      {/* Colored top accent hairline */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px opacity-85"
        style={{
          background: `linear-gradient(90deg, transparent 5%, ${meta.accent} 50%, transparent 95%)`,
        }}
      />

      <div className="relative z-[2] flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-white/55">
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

          <span className="inline-flex size-8 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-white/70 transition-colors group-hover:border-white/20 group-hover:text-white">
            <CategoryIcon className="size-4" aria-hidden="true" />
          </span>
        </div>

        {project.badge && (
          <div className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#ffd84d]">
            <Award className="size-3 shrink-0" aria-hidden="true" />
            <span>{project.badge}</span>
          </div>
        )}

        <h3
          className={`mt-4 font-display font-light tracking-tight text-white ${
            featured ? 'text-xl sm:text-2xl' : 'text-lg'
          }`}
        >
          {project.title}
        </h3>

        {project.subtitle && (
          <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.16em] text-white/45">
            {project.subtitle}
          </p>
        )}

        <p
          className={`mt-3 leading-relaxed text-white/65 ${
            featured ? 'text-sm' : 'text-xs sm:text-sm'
          }`}
        >
          {project.description}
        </p>
      </div>

      <div className="relative z-[2] mt-6 flex flex-col gap-4">
        <ul className="flex flex-wrap gap-1.5" aria-label="Technologies and domains">
          {project.tags.map((tag) => (
            <li
              key={tag}
              className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 font-mono text-[11px] text-white/70"
            >
              {tag}
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap items-center gap-2.5 border-t border-dashed border-white/10 pt-4">
          {project.repoUrl && (
            <a
              href={project.repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.16em] text-white/85 transition-colors hover:border-white/30 hover:bg-white/[0.1] hover:text-white"
            >
              <Github className="size-3.5" aria-hidden="true" />
              <span>Code</span>
            </a>
          )}

          {project.liveUrl && (
            <a
              href={project.liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-(--accent)/35 bg-(--accent)/10 px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.16em] text-white transition-colors hover:border-(--accent)/60 hover:bg-(--accent)/20"
            >
              <span>{liveText}</span>
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </article>
  )
}

export function ProjectsSection() {
  const [activeCategory, setActiveCategory] = useState<FilterKey>('all')
  const [hasFiltered, setHasFiltered] = useState(false)

  const handleFilterChange = (category: FilterKey) => {
    setActiveCategory(category)
    setHasFiltered(true)
  }

  const filteredFeatured =
    activeCategory === 'all'
      ? FEATURED_PROJECTS
      : FEATURED_PROJECTS.filter((p) => p.category === activeCategory)

  const filteredAdditional =
    activeCategory === 'all'
      ? ADDITIONAL_PROJECTS
      : ADDITIONAL_PROJECTS.filter((p) => p.category === activeCategory)

  const isDefaultAllFeatured = activeCategory === 'all' && filteredFeatured.length === 5

  return (
    <section
      id="projects"
      className="relative scroll-mt-24 border-t border-dashed border-white/10 py-24 sm:py-32"
    >
      <div className="mx-auto w-full max-w-6xl px-6 sm:px-10">
        <div
          data-reveal=""
          className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between"
        >
          <div>
            <p className="label-mono text-white/50">
              <span className="text-(--accent)">04</span> / Projects
            </p>
            <h2 className="headline mt-3 text-3xl text-white sm:text-5xl">
              Selected Builds
            </h2>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/60 sm:text-base">
              Computer vision pipelines, AI gaming and tutoring platforms, full-stack
              systems, and developer tools built for practical impact.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter projects by category"
            className="flex flex-wrap gap-2"
          >
            {FILTER_TABS.map((tab) => {
              const isSelected = activeCategory === tab.key
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleFilterChange(tab.key)}
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.16em] transition-all duration-200 ${
                    isSelected
                      ? 'border-(--accent)/55 bg-white/[0.12] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_10px_28px_-14px_var(--accent)]'
                      : 'border-white/12 bg-white/[0.03] text-white/60 hover:border-white/25 hover:bg-white/[0.07] hover:text-white'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="text-[10px] text-white/45">{tab.count}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Featured Spotlight Grid */}
        {filteredFeatured.length > 0 && (
          <div className="mt-12">
            <div className="mb-5 flex items-center gap-3">
              <span className="label-mono text-white/50">Featured Spotlight</span>
              <span aria-hidden="true" className="h-px flex-1 border-t border-dashed border-white/10" />
            </div>

            <div
              className={`grid gap-5 ${
                isDefaultAllFeatured
                  ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-6'
                  : filteredFeatured.length === 2
                    ? 'grid-cols-1 md:grid-cols-2'
                    : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
              }`}
            >
              {filteredFeatured.map((project, idx) => {
                const spanClass = isDefaultAllFeatured
                  ? idx < 2
                    ? 'lg:col-span-3'
                    : idx === 4
                      ? 'md:col-span-2 lg:col-span-2'
                      : 'lg:col-span-2'
                  : ''

                return (
                  <ProjectCard
                    key={project.id}
                    project={project}
                    featured
                    animateReveal={!hasFiltered}
                    revealIndex={idx}
                    className={spanClass}
                  />
                )
              })}
            </div>
          </div>
        )}

        {/* Additional Builds Grid */}
        {filteredAdditional.length > 0 && (
          <div className="mt-12">
            <div className="mb-5 flex items-center gap-3">
              <span className="label-mono text-white/50">Additional Builds</span>
              <span aria-hidden="true" className="h-px flex-1 border-t border-dashed border-white/10" />
            </div>

            <div
              className={`grid gap-5 ${
                filteredAdditional.length === 2
                  ? 'grid-cols-1 md:grid-cols-2'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
              }`}
            >
              {filteredAdditional.map((project, idx) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  animateReveal={!hasFiltered}
                  revealIndex={idx}
                />
              ))}
            </div>
          </div>
        )}

        {/* GitHub Repositories CTA */}
        <div data-reveal="" className="mt-12 flex justify-center">
          <a
            data-glass="true"
            href="https://github.com/Iamm3taphorical?tab=repositories"
            target="_blank"
            rel="noopener noreferrer"
            className="group relative inline-flex items-center gap-3 overflow-hidden rounded-full border border-white/15 bg-white/[0.05] px-6 py-3 backdrop-blur-xl transition-[transform,border-color,background-color] duration-300 hover:-translate-y-0.5 hover:border-white/30 hover:bg-white/[0.09] motion-reduce:hover:translate-y-0"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent"
            />
            <FolderGit2 className="relative z-[2] size-4 text-(--accent)" aria-hidden="true" />
            <span className="relative z-[2] label-mono text-white">
              Explore All Repositories on GitHub
            </span>
            <ArrowUpRight
              className="relative z-[2] size-4 text-white/60 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white"
              aria-hidden="true"
            />
          </a>
        </div>
      </div>
    </section>
  )
}
