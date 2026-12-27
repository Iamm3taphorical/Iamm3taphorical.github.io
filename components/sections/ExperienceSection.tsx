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
    accentColor: string;
    icon: typeof Briefcase;
  }
> = {
  industry: {
    label: "Industry",
    badgeClass:
      "border-(--badge-emerald-border) bg-(--badge-emerald-bg) text-(--badge-emerald-text)",
    topGlowClass: "via-(--badge-emerald-border)",
    accentColor: "var(--badge-emerald-text)",
    icon: Briefcase,
  },
  robotics: {
    label: "Robotics & AI",
    badgeClass:
      "border-(--badge-sky-border) bg-(--badge-sky-bg) text-(--badge-sky-text)",
    topGlowClass: "via-(--badge-sky-border)",
    accentColor: "var(--badge-sky-text)",
    icon: Cpu,
  },
  research: {
    label: "Research",
    badgeClass:
      "border-(--badge-indigo-border) bg-(--badge-indigo-bg) text-(--badge-indigo-text)",
    topGlowClass: "via-(--badge-indigo-border)",
    accentColor: "var(--badge-indigo-text)",
    icon: FlaskConical,
  },
  leadership: {
    label: "Leadership",
    badgeClass:
      "border-(--badge-amber-border) bg-(--badge-amber-bg) text-(--badge-amber-text)",
    topGlowClass: "via-(--badge-amber-border)",
    accentColor: "var(--badge-amber-text)",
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
  const arcFromRight = index % 2 === 0;

  return (
    <article
      data-reveal=""
      style={
        {
          "--reveal-delay": index % 2 === 0 ? "0s" : "0.04s",
          "--card-accent": meta.accentColor,
        } as CSSProperties
      }
      className={`experience-card-reveal ${
        arcFromRight
          ? "experience-card-reveal--right"
          : "experience-card-reveal--left"
      } h-full`}
    >
      <div
        data-glass="true"
        data-prism-card="experience"
        className="group experience-card-surface relative isolate flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-(--border-glass) bg-(--surface-glass) p-6 shadow-(--shadow-card) backdrop-blur-sm transition-[border-color,background-color,transform,box-shadow] duration-500 hover:border-(--border-glass-hover) hover:bg-(--surface-glass-hover) sm:p-7 sm:backdrop-blur-xl"
      >
        <div aria-hidden="true" className="experience-card-lens">
          <span className="experience-card-lens__layer experience-card-lens__layer--outer" />
          <span className="experience-card-lens__layer experience-card-lens__layer--middle" />
          <span className="experience-card-lens__layer experience-card-lens__layer--inner" />
          <span className="experience-card-lens__core">
            <Icon className="size-4" />
          </span>
        </div>

        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-0 z-10 h-px bg-gradient-to-r from-transparent ${meta.topGlowClass} to-transparent`}
        />
        <span aria-hidden="true" className="experience-prism-sheen" />

        <div className="experience-card-content relative z-10 flex flex-1 flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.2em] ${meta.badgeClass}`}
            >
              <Icon aria-hidden="true" className="size-3" />
              {meta.label}
            </span>

            {experience.current && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-(--badge-emerald-border) bg-(--badge-emerald-bg) px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-(--badge-emerald-text)">
                <span aria-hidden="true" className="relative flex size-1.5">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-(--badge-emerald-text)/60 motion-safe:animate-ping" />
                  <span className="relative inline-flex size-1.5 rounded-full bg-(--badge-emerald-text) shadow-[0_0_8px_var(--badge-emerald-text)]" />
                </span>
                Active
              </span>
            )}
          </div>

          <h3 className="mt-4 text-lg font-medium leading-snug text-(--ink-primary) transition-colors group-hover:text-(--accent) sm:text-xl">
            {experience.role}
          </h3>

          <div className="mt-1.5 text-sm font-medium text-(--ink-secondary)">
            {experience.url ? (
              <a
                href={experience.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-(--accent) underline-offset-4 transition-colors hover:text-(--ink-primary) hover:underline"
              >
                <span>{experience.organization}</span>
                <ArrowUpRight
                  aria-hidden="true"
                  className="size-3.5 shrink-0"
                />
              </a>
            ) : (
              <span>{experience.organization}</span>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-[11px] text-(--ink-muted)">
            <span className="inline-flex items-center gap-1.5">
              <Calendar
                aria-hidden="true"
                className="size-3 text-(--ink-subtle)"
              />
              {experience.period}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin
                aria-hidden="true"
                className="size-3 text-(--ink-subtle)"
              />
              {experience.meta}
            </span>
          </div>

          {leadBullet && (
            <p className="mt-4 text-sm leading-relaxed text-(--ink-secondary)">
              {leadBullet}
            </p>
          )}

          {extraBullets.length > 0 && (
            <details className="disclosure group/details mt-auto pt-4">
              <summary className="label-mono inline-flex cursor-pointer list-none items-center gap-1.5 rounded-full text-(--ink-muted) transition-colors hover:text-(--ink-primary) focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--accent) [&::-webkit-details-marker]:hidden">
                <span>Role details ({extraBullets.length})</span>
                <ChevronDown
                  aria-hidden="true"
                  className="size-3.5 transition-transform duration-300 group-open/details:rotate-180"
                />
              </summary>
              <ul className="mt-3 space-y-2 border-t border-dashed border-(--border-dashed) pt-3 text-sm leading-relaxed text-(--ink-secondary)">
                {extraBullets.map((bullet) => (
                  <li key={bullet} className="flex gap-2.5">
                    <span
                      aria-hidden="true"
                      className="mt-2 size-1 shrink-0 rounded-full bg-(--accent)/75"
                    />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      </div>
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
      className="relative border-t border-dashed border-(--border-dashed) py-24 sm:py-32"
    >
      <div className="mx-auto max-w-6xl px-6 sm:px-10">
        <div
          data-reveal=""
          data-prism-motion="heading"
          className="mb-10 flex flex-col gap-6 sm:mb-14 lg:flex-row lg:items-end lg:justify-between"
        >
          <div>
            <p className="label-mono text-(--ink-muted)">
              <span className="text-(--accent)">02</span> / Experience
            </p>
            <h2 className="headline mt-3 text-3xl text-(--ink-primary) sm:text-5xl">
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
                      ? "border-(--accent)/50 bg-(--accent)/15 text-(--ink-primary) shadow-[0_0_24px_-8px_var(--accent)]"
                      : "border-(--border-glass) bg-(--surface-pill) text-(--ink-muted) hover:border-(--border-glass-hover) hover:bg-(--surface-pill-hover) hover:text-(--ink-primary)"
                  }`}
                >
                  <span>{option.label}</span>
                  <span
                    className={
                      isSelected ? "text-(--accent)" : "text-(--ink-muted)"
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
