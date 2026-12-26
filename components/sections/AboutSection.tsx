import type { CSSProperties } from "react";
import {
  ArrowUpRight,
  Award,
  Code2,
  Github,
  GraduationCap,
  Linkedin,
  Mail,
  MapPin,
  Terminal,
  Users,
} from "lucide-react";
import {
  ABOUT_PARAGRAPHS,
  EDUCATION,
  SITE_IDENTITY,
  type ProfileLink,
} from "@/lib/portfolio-data";
import { VisitorCounter } from "@/components/ui/visitor-counter";

const PROFILE_ICONS: Record<ProfileLink["id"], typeof Github> = {
  linkedin: Linkedin,
  github: Github,
  codeforces: Code2,
  leetcode: Terminal,
  hackerrank: Award,
  bucc: Users,
  email: Mail,
};

export function AboutSection() {
  const currentEducation = EDUCATION.find((item) => item.current) ?? EDUCATION[0];

  return (
    <section
      id="about"
      className="relative border-t border-dashed border-(--border-dashed) py-24 sm:py-32"
    >
      <div className="mx-auto max-w-6xl px-6 sm:px-10">
        <div data-reveal="" className="mb-12 sm:mb-16">
          <p className="label-mono text-(--ink-muted)">
            <span className="text-(--accent)">01</span> / About
          </p>
          <h2 className="headline mt-3 text-3xl text-(--ink-primary) sm:text-5xl">
            About Me
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
          <div
            data-reveal="left"
            className="flex flex-col justify-between gap-8 lg:col-span-7"
          >
            <div className="space-y-5">
              {ABOUT_PARAGRAPHS.map((paragraph, index) => (
                <p
                  key={paragraph}
                  className={
                    index === 0
                      ? "text-base leading-relaxed text-(--ink-primary) sm:text-lg"
                      : "text-base leading-relaxed text-(--ink-secondary) sm:text-[17px]"
                  }
                >
                  {paragraph}
                </p>
              ))}
            </div>

            <div>
              <p className="label-mono mb-3.5 text-(--ink-muted)">
                Verified Profiles
              </p>
              <div className="flex flex-wrap gap-2.5">
                {SITE_IDENTITY.profiles.map((profile) => {
                  const Icon = PROFILE_ICONS[profile.id];
                  const isExternal = profile.url.startsWith("http");

                  return (
                    <a
                      key={profile.id}
                      href={profile.url}
                      target={isExternal ? "_blank" : undefined}
                      rel={isExternal ? "noopener noreferrer" : undefined}
                      className="group inline-flex items-center gap-2 rounded-full border border-(--border-glass) bg-(--surface-pill) px-3.5 py-2 text-xs font-medium text-(--ink-secondary) backdrop-blur-md transition-[border-color,background-color,color,transform] duration-300 hover:-translate-y-0.5 hover:border-(--border-glass-hover) hover:bg-(--surface-pill-hover) hover:text-(--ink-primary)"
                    >
                      <Icon
                        aria-hidden="true"
                        className="size-3.5 text-(--accent) transition-transform duration-300 group-hover:scale-110"
                      />
                      <span>{profile.label}</span>
                      <ArrowUpRight
                        aria-hidden="true"
                        className="size-3 text-(--ink-muted) transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-(--ink-primary)"
                      />
                    </a>
                  );
                })}
              </div>
            </div>
          </div>

          <div
            data-reveal="right"
            style={{ "--reveal-delay": "0.1s" } as CSSProperties}
            className="flex flex-col gap-5 lg:col-span-5"
          >
            <VisitorCounter />

            <div
              data-glass="true"
              className="relative overflow-hidden rounded-3xl border border-(--border-glass) bg-(--surface-glass) p-6 shadow-(--shadow-card) backdrop-blur-xl sm:p-7"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-(--hairline-top) to-transparent"
              />

              <p className="label-mono text-(--ink-muted)">Academic & Base</p>

              <dl className="mt-5 divide-y divide-dashed divide-(--border-dashed) text-sm">
                <div className="pb-4">
                  <dt className="label-mono flex items-center gap-2 text-(--ink-muted)">
                    <GraduationCap
                      aria-hidden="true"
                      className="size-3.5 text-(--accent)"
                    />
                    Degree
                  </dt>
                  <dd className="mt-1.5 font-medium text-(--ink-primary)">
                    {currentEducation.degree}
                  </dd>
                  <dd className="mt-1 font-mono text-xs text-(--ink-muted)">
                    {currentEducation.period}
                  </dd>
                </div>

                <div className="py-4">
                  <dt className="label-mono text-(--ink-muted)">Affiliation</dt>
                  <dd className="mt-1.5 font-medium text-(--ink-primary)">
                    {currentEducation.url ? (
                      <a
                        href={currentEducation.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 underline-offset-4 transition-colors hover:text-(--accent) hover:underline"
                      >
                        <span>{currentEducation.institution}</span>
                        <ArrowUpRight
                          aria-hidden="true"
                          className="size-3.5 text-(--ink-muted)"
                        />
                      </a>
                    ) : (
                      currentEducation.institution
                    )}
                  </dd>
                </div>

                <div className="pt-4">
                  <dt className="label-mono flex items-center gap-2 text-(--ink-muted)">
                    <MapPin
                      aria-hidden="true"
                      className="size-3.5 text-(--accent)"
                    />
                    Location
                  </dt>
                  <dd className="mt-1.5 font-medium text-(--ink-primary)">
                    {SITE_IDENTITY.location}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
