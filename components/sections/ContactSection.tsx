'use client'

import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  Award,
  Check,
  Code2,
  Copy,
  Github,
  Linkedin,
  Mail,
  MapPin,
  Terminal,
  Trophy,
  type LucideIcon,
} from 'lucide-react'
import { SITE_IDENTITY, type ProfileLink } from '@/lib/portfolio-data'

const PROFILE_VISUALS: Record<
  Exclude<ProfileLink['id'], 'email'>,
  { icon: LucideIcon; accent: string; subtitle: string }
> = {
  linkedin: {
    icon: Linkedin,
    accent: '#38bdf8',
    subtitle: 'Experience, credentials & updates',
  },
  github: {
    icon: Github,
    accent: '#a5b4fc',
    subtitle: 'Source repositories & open-source builds',
  },
  codeforces: {
    icon: Code2,
    accent: '#ff4d5e',
    subtitle: 'Competitive programming handle',
  },
  leetcode: {
    icon: Trophy,
    accent: '#ff9a3c',
    subtitle: 'Algorithm & DSA problem solving',
  },
  hackerrank: {
    icon: Terminal,
    accent: '#4ade80',
    subtitle: 'Coding challenges & skill tracks',
  },
  bucc: {
    icon: Award,
    accent: '#c084fc',
    subtitle: 'BRAC University Computer Club member profile',
  },
}

export function ContactSection() {
  const [copied, setCopied] = useState(false)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
      }
    }
  }, [])

  const handleCopyEmail = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(SITE_IDENTITY.email)
      } else {
        const input = document.createElement('textarea')
        input.value = SITE_IDENTITY.email
        input.setAttribute('readonly', '')
        input.style.position = 'fixed'
        input.style.opacity = '0'
        document.body.appendChild(input)
        input.select()
        document.execCommand('copy')
        document.body.removeChild(input)
      }
      setCopied(true)
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
      }
      timerRef.current = window.setTimeout(() => {
        setCopied(false)
      }, 2400)
    } catch {
      setCopied(false)
    }
  }

  const profileCards = SITE_IDENTITY.profiles.filter(
    (profile): profile is ProfileLink & { id: Exclude<ProfileLink['id'], 'email'> } =>
      profile.id !== 'email',
  )

  return (
    <section
      id="contact"
      className="relative scroll-mt-24 border-t border-dashed border-white/10 py-24 sm:py-32"
    >
      <div className="mx-auto w-full max-w-6xl px-6 sm:px-10">
        <div data-reveal="">
          <p className="label-mono text-white/50">
            <span className="text-(--accent)">09</span> / Contact
          </p>
          <h2 className="headline mt-3 text-3xl text-white sm:text-5xl">
            Get In Touch
          </h2>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/60 sm:text-base">
            Open to collaborations in robotics, computer vision, AI engineering, and
            full-stack software development.
          </p>
        </div>

        {/* Primary Email + Location Obsidian Hub */}
        <div
          data-glass="true"
          data-reveal=""
          className="relative mt-12 overflow-hidden rounded-3xl border border-white/15 bg-white/[0.04] p-6 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_28px_60px_-28px_rgba(0,0,0,0.8)] sm:p-8 lg:p-10"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent"
          />

          <div className="relative z-[2] flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-3 py-1 font-mono text-[11px] uppercase tracking-[0.18em] text-white/70">
                <MapPin className="size-3.5 text-(--accent)" aria-hidden="true" />
                <span>{SITE_IDENTITY.location}</span>
              </div>

              <div>
                <p className="label-mono text-white/45">Direct Email</p>
                <a
                  href={`mailto:${SITE_IDENTITY.email}`}
                  className="mt-1.5 inline-block break-all font-display text-xl font-light tracking-tight text-white transition-colors hover:text-(--accent) sm:text-2xl lg:text-3xl"
                >
                  {SITE_IDENTITY.email}
                </a>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href={`mailto:${SITE_IDENTITY.email}?subject=Collaboration%20Inquiry`}
                className="inline-flex items-center gap-2 rounded-full border border-(--accent)/50 bg-(--accent)/15 px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.18em] text-white transition-all duration-200 hover:border-(--accent)/80 hover:bg-(--accent)/25"
              >
                <Mail className="size-4" aria-hidden="true" />
                <span>Send Email</span>
              </a>

              <button
                type="button"
                onClick={handleCopyEmail}
                aria-live="polite"
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.18em] text-white/85 transition-colors hover:border-white/30 hover:bg-white/[0.1] hover:text-white"
              >
                {copied ? (
                  <>
                    <Check className="size-4 text-[#4ade80]" aria-hidden="true" />
                    <span className="text-[#4ade80]">Copied to clipboard</span>
                  </>
                ) : (
                  <>
                    <Copy className="size-4 text-white/65" aria-hidden="true" />
                    <span>Copy Address</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Verified Profile Cards */}
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {profileCards.map((profile, idx) => {
            const meta = PROFILE_VISUALS[profile.id]
            const Icon = meta.icon

            return (
              <a
                key={profile.id}
                href={profile.url}
                target="_blank"
                rel="noopener noreferrer"
                data-glass="true"
                data-reveal=""
                style={
                  {
                    '--reveal-delay': `${idx * 0.04}s`,
                  } as React.CSSProperties
                }
                className="group relative flex items-center justify-between gap-4 overflow-hidden rounded-3xl border border-white/15 bg-white/[0.04] p-5 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_20px_50px_-24px_rgba(0,0,0,0.7)] transition-[transform,border-color,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/[0.07] motion-reduce:hover:translate-y-0"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px opacity-75"
                  style={{
                    background: `linear-gradient(90deg, transparent 10%, ${meta.accent} 50%, transparent 90%)`,
                  }}
                />

                <div className="relative z-[2] flex min-w-0 items-center gap-4">
                  <span
                    className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl border border-white/12 bg-white/[0.05] text-white/80 transition-colors group-hover:border-white/25 group-hover:text-white"
                    style={{
                      boxShadow: `0 0 24px -10px ${meta.accent}`,
                    }}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                  </span>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-sm font-light tracking-tight text-white sm:text-base">
                        {profile.label}
                      </h3>
                      <span className="truncate font-mono text-[11px] text-white/45">
                        {profile.handle}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-white/55">{meta.subtitle}</p>
                  </div>
                </div>

                <ArrowUpRight
                  className="relative z-[2] size-4 shrink-0 text-white/50 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white"
                  aria-hidden="true"
                />
              </a>
            )
          })}
        </div>
      </div>
    </section>
  )
}
