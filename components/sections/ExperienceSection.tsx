"use client";

import { useState, type CSSProperties } from "react";
import {
  ArrowUpRight,
  Briefcase,
  Calendar,
  ChevronDown,
  Cpu,
  FlaskConical,
  MapPin,
  Users,
} from "lucide-react";
import {
  EXPERIENCES,
  type ExperienceCategory,
  type ExperienceItem,
} from "@/lib/portfolio-data";

type ExperienceFilter =
  | "all"
  | "industry"
  | "robotics"
  | "research-leadership";

interface FilterOption {
  id: ExperienceFilter;
  label: string;
  matches: (category: ExperienceCategory) => boolean;
}

const FILTER_OPTIONS: FilterOption[] = [
  {
    id: "all",
    label: "All",
    matches: () => true,
  },
  {
    id: "industry",
    label: "Industry",
    matches: (category) => category === "industry",
  },
  {
    id: "robotics",
    label: "Robotics & AI",
    matches: (category) => category === "robotics",
  },
  {
    id: "research-leadership",
    label: "Research & Leadership",
    matches: (category) =>
      category === "research" || category === "leadership",
  },
];

const CATEGORY_META: Record<
  ExperienceCategory,
  {
    label: string;
    badgeClass: string;
    topGlowClass: string;
    icon: typeof Briefcase;
  }
> = {
  industry: {
    label: "Industry",
    badgeClass:
      "border-emerald-400/25 bg-emerald-400/10 text-emerald-300",
    topGlowClass: "via-emerald-400/45",
    icon: Briefcase,
  },
  robotics: {
    label: "Robotics & AI",
    badgeClass: "border-sky-400/25 bg-sky-400/10 text-sky-300",
    topGlowClass: "via-sky-400/45",
    icon: Cpu,
  },
  research: {
    label: "Research",
    badgeClass: "border-indigo-400/25 bg-indigo-400/10 text-indigo-300",
    topGlowClass: "via-indigo-400/45",
    icon: FlaskConical,
  },
  leadership: {
    label: "Leadership",
    badgeClass: "border-amber-400/25 bg-amber-400/10 text-amber-300",
    topGlowClass: "via-amber-400/45",
    icon: Users,
  },
};

function ExperienceCard({
  experience,
  index,
}: {
  experience: ExperienceItem;
  index: number;
}) {
  const meta = CATEGORY_META[experience.category];
  const Icon = meta.icon;
  const [leadBullet, ...extraBullets] = experience.bullets;

  return (
    <article
      data-reveal=""
      data-glass="true"
      style={{ "--reveal-delay": `${Math.min(index * 0.04, 0.28)}s` } as CSSProperties}
      className="group relative flex h-full flex-col overflow-hidden rounded-3xl border border-white/15 bg-white/[0.04] p-6 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_20px_50px_-24px_rgba(0,0,0,0.7)] transition-[border-color,background-color,transform] duration-300 hover:border-white/25 hover:bg-white/[0.06] sm:p-7"
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent ${meta.topGlowClass} to-transparent`}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.2em] ${meta.badgeClass}`}
        >
          <Icon aria-hidden="true" className="size-3" />
          {meta.label}
        </span>

        {experience.current && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-emerald-300">
            <span aria-hidden="true" className="relative flex size-1.5">
              <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400/75 motion-safe:animate-ping" />
              <span className="relative inline-flex size-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
            </span>
            Active
          </span>
        )}
      </div>

      <h3 className="mt-4 text-lg font-medium leading-snug text-white transition-colors group-hover:text-[var(--accent)] sm:text-xl">
        {experience.role}
      </h3>

      <div className="mt-1.5 text-sm font-medium text-white/80">
        {experience.url ? (
          <a
            href={experience.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[var(--accent)] transition-colors hover:text-white"
          >
            <span>{experience.organization}</span>
            <ArrowUpRight aria-hidden="true" className="size-3.5 shrink-0" />
          </a>
        ) : (
          <span>{experience.organization}</span>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-[11px] text-white/50">
        <span className="inline-flex items-center gap-1.5">
          <Calendar aria-hidden="true" className="size-3 text-white/40" />
          {experience.period}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MapPin aria-hidden="true" className="size-3 text-white/40" />
          {experience.meta}
        </span>
      </div>

      {leadBullet && (
        <p className="mt-4 text-sm leading-relaxed text-white/70">
          {leadBullet}
        </p>
      )}

      {extraBullets.length > 0 && (
        <details className="disclosure group/details mt-auto pt-4">
          <summary className="label-mono inline-flex cursor-pointer list-none items-center gap-1.5 text-white/55 transition-colors hover:text-white [&::-webkit-details-marker]:hidden">
            <span>
              Role details ({extraBullets.length})
            </span>
            <ChevronDown
              aria-hidden="true"
              className="size-3.5 transition-transform duration-300 group-open/details:rotate-180"
            />
          </summary>
          <ul className="mt-3 space-y-2 border-t border-dashed border-white/10 pt-3 text-sm leading-relaxed text-white/60">
            {extraBullets.map((bullet) => (
              <li key={bullet} className="flex gap-2.5">
                <span
                  aria-hidden="true"
                  className="mt-2 size-1 shrink-0 rounded-full bg-[var(--accent)]/70"
                />
                <span>{bullet}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </article>
  );
}

export function ExperienceSection() {
  const [activeFilter, setActiveFilter] = useState<ExperienceFilter>("all");

  const currentOption =
    FILTER_OPTIONS.find((option) => option.id === activeFilter) ??
    FILTER_OPTIONS[0];
  const filteredExperiences = EXPERIENCES.filter((experience) =>
    currentOption.matches(experience.category)
  );

  return (
    <section
      id="experience"
      className="relative border-t border-dashed border-white/10 py-24 sm:py-32"
    >
      <div className="mx-auto max-w-6xl px-6 sm:px-10">
        <div
          data-reveal=""
          className="mb-10 flex flex-col gap-6 sm:mb-14 lg:flex-row lg:items-end lg:justify-between"
        >
          <div>
            <p className="label-mono text-white/50">
              <span className="text-[var(--accent)]">02</span> / Experience
            </p>
            <h2 className="headline mt-3 text-3xl text-white sm:text-5xl">
              Experience
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Filter experience by category"
            className="flex flex-wrap gap-2"
          >
            {FILTER_OPTIONS.map((option) => {
              const count = EXPERIENCES.filter((item) =>
                option.matches(item.category)
              ).length;
              const isSelected = option.id === activeFilter;

              return (
                <button
                  key={option.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveFilter(option.id)}
                  className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 font-mono text-[11px] uppercase tracking-[0.16em] transition-all duration-300 ${
                    isSelected
                      ? "border-[var(--accent)]/50 bg-[var(--accent)]/15 text-white shadow-[0_0_24px_-8px_var(--accent)]"
                      : "border-white/15 bg-white/[0.03] text-white/60 hover:border-white/30 hover:bg-white/[0.07] hover:text-white"
                  }`}
                >
                  <span>{option.label}</span>
                  <span
                    className={
                      isSelected ? "text-[var(--accent)]" : "text-white/35"
                    }
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filteredExperiences.map((experience, index) => (
            <ExperienceCard
              key={experience.id}
              experience={experience}
              index={index}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
