'use client'

import { useState, type CSSProperties } from 'react'
import { ArrowUpRight, Award, ChevronDown, Cloud, Code2, Globe } from 'lucide-react'
import {
  CERTIFICATES,
  type CertificateCategory,
  type CertificateItem,
} from '@/lib/portfolio-data'

type CertFilter = 'All' | CertificateCategory

const CATEGORY_META: Record<
  CertificateCategory,
  { accent: string; icon: typeof Cloud }
> = {
  'Cloud & AI': { accent: '#38bdf8', icon: Cloud },
  'Programming & Data': { accent: '#4ade80', icon: Code2 },
  'Web & Training': { accent: '#c084fc', icon: Globe },
}

const FILTER_TABS: { key: CertFilter; count: number }[] = [
  { key: 'All', count: CERTIFICATES.length },
  {
    key: 'Cloud & AI',
    count: CERTIFICATES.filter((c) => c.category === 'Cloud & AI').length,
  },
  {
    key: 'Programming & Data',
    count: CERTIFICATES.filter((c) => c.category === 'Programming & Data').length,
  },
  {
    key: 'Web & Training',
    count: CERTIFICATES.filter((c) => c.category === 'Web & Training').length,
  },
]

const HIGHLIGHT_COUNT = 6

function CertificateCard({
  cert,
  animateReveal = true,
  revealIndex = 0,
}: {
  cert: CertificateItem
  animateReveal?: boolean
  revealIndex?: number
}) {
  const meta = CATEGORY_META[cert.category]
  const Icon = meta.icon

  return (
    <article
      data-glass="true"
      {...(animateReveal
        ? {
            'data-reveal': '',
            style: {
              '--reveal-delay': `${Math.min(revealIndex * 0.04, 0.3)}s`,
            } as CSSProperties,
          }
        : {})}
      className="group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl border border-white/15 bg-white/[0.04] p-5 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_20px_50px_-24px_rgba(0,0,0,0.7)] transition-[transform,border-color,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/[0.065] motion-reduce:hover:translate-y-0 sm:p-6"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px opacity-80"
        style={{
          background: `linear-gradient(90deg, transparent 10%, ${meta.accent} 50%, transparent 90%)`,
        }}
      />

      <div className="relative z-[2]">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-white/55">
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full"
              style={{
                backgroundColor: meta.accent,
                boxShadow: `0 0 8px ${meta.accent}`,
              }}
            />
            {cert.category}
          </span>

          <span className="inline-flex size-8 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-white/70 transition-colors group-hover:border-white/20 group-hover:text-white">
            <Icon className="size-4" aria-hidden="true" />
          </span>
        </div>

        <h3 className="mt-4 font-display text-base font-light leading-snug tracking-tight text-white">
          {cert.title}
        </h3>

        <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.14em] text-white/50">
          {cert.issuer}
        </p>
      </div>

      <div className="relative z-[2] mt-5 border-t border-dashed border-white/10 pt-3.5">
        <a
          href={cert.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.16em] text-white/80 transition-colors hover:text-(--accent)"
        >
          <Award className="size-3.5 text-(--accent)" aria-hidden="true" />
          <span>Verify Credential</span>
          <ArrowUpRight
            className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            aria-hidden="true"
          />
        </a>
      </div>
    </article>
  )
}

export function CertificationsSection() {
  const [activeFilter, setActiveFilter] = useState<CertFilter>('All')
  const [hasFiltered, setHasFiltered] = useState(false)

  const handleFilterChange = (filter: CertFilter) => {
    setActiveFilter(filter)
    setHasFiltered(true)
  }

  const filteredCertificates =
    activeFilter === 'All'
      ? CERTIFICATES
      : CERTIFICATES.filter((c) => c.category === activeFilter)

  const isAllView = activeFilter === 'All'
  const primaryList = isAllView
    ? filteredCertificates.slice(0, HIGHLIGHT_COUNT)
    : filteredCertificates
  const vaultList = isAllView ? filteredCertificates.slice(HIGHLIGHT_COUNT) : []

  return (
    <section
      id="certifications"
      className="relative scroll-mt-24 border-t border-dashed border-white/10 py-24 sm:py-32"
    >
      <div className="mx-auto w-full max-w-6xl px-6 sm:px-10">
        <div
          data-reveal=""
          className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between"
        >
          <div>
            <p className="label-mono text-white/50">
              <span className="text-(--accent)">08</span> / Certificates
            </p>
            <h2 className="headline mt-3 text-3xl text-white sm:text-5xl">
              Verified Credentials
            </h2>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/60 sm:text-base">
              {CERTIFICATES.length} verified certificates spanning AWS cloud &amp; AI,
              cybersecurity, programming foundations, and full-stack workshops.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter certificates by category"
            className="flex flex-wrap gap-2"
          >
            {FILTER_TABS.map((tab) => {
              const isSelected = activeFilter === tab.key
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
                  <span>{tab.key}</span>
                  <span className="text-[10px] text-white/45">{tab.count}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Highlight / Filtered Grid */}
        <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {primaryList.map((cert, idx) => (
            <CertificateCard
              key={cert.id}
              cert={cert}
              animateReveal={!hasFiltered}
              revealIndex={idx}
            />
          ))}
        </div>

        {/* Expandable Vault for the remaining 12 certificates on All view */}
        {vaultList.length > 0 && (
          <details className="disclosure group mt-8">
            <summary
              data-glass="true"
              className="relative mx-auto flex w-fit cursor-pointer list-none items-center gap-3 overflow-hidden rounded-full border border-white/15 bg-white/[0.05] px-6 py-3 backdrop-blur-xl transition-[transform,border-color,background-color] duration-300 hover:-translate-y-0.5 hover:border-white/30 hover:bg-white/[0.09] motion-reduce:hover:translate-y-0 [&::-webkit-details-marker]:hidden"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent"
              />
              <span className="relative z-[2] label-mono text-white">
                View all {CERTIFICATES.length} certificates
              </span>
              <span className="relative z-[2] rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] text-white/65">
                +{vaultList.length}
              </span>
              <ChevronDown
                className="relative z-[2] size-4 text-white/65 transition-transform duration-300 group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>

            <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {vaultList.map((cert) => (
                <CertificateCard key={cert.id} cert={cert} animateReveal={false} />
              ))}
            </div>
          </details>
        )}
      </div>
    </section>
  )
}
