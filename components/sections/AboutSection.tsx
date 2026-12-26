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
      className="relative border-t border-dashed border-white/10 py-24 sm:py-32"
    >
      <div className="mx-auto max-w-6xl px-6 sm:px-10">
        <div data-reveal="" className="mb-12 sm:mb-16">
          <p className="label-mono text-white/50">
            <span className="text-[var(--accent)]">01</span> / About
          </p>
          <h2 className="headline mt-3 text-3xl text-white sm:text-5xl">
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
                      ? "text-base leading-relaxed text-white/90 sm:text-lg"
                      : "text-base leading-relaxed text-white/65 sm:text-[17px]"
                  }
                >
                  {paragraph}
                </p>
              ))}
            </div>

            <div>
              <p className="label-mono mb-3.5 text-white/45">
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
                      className="group inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs text-white/80 backdrop-blur-md transition-[border-color,background-color,color,transform] duration-300 hover:-translate-y-0.5 hover:border-white/30 hover:bg-white/[0.09] hover:text-white"
                    >
                      <Icon
                        aria-hidden="true"
                        className="size-3.5 text-[var(--accent)] transition-transform duration-300 group-hover:scale-110"
                      />
                      <span>{profile.label}</span>
                      <ArrowUpRight
                        aria-hidden="true"
                        className="size-3 text-white/40 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white/80"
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
              className="relative overflow-hidden rounded-3xl border border-white/15 bg-white/[0.04] p-6 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_20px_50px_-24px_rgba(0,0,0,0.7)] sm:p-7"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent"
              />

              <p className="label-mono text-white/55">Academic & Base</p>

              <dl className="mt-5 divide-y divide-dashed divide-white/10 text-sm">
                <div className="pb-4">
                  <dt className="label-mono flex items-center gap-2 text-white/45">
                    <GraduationCap
                      aria-hidden="true"
                      className="size-3.5 text-[var(--accent)]"
                    />
                    Degree
                  </dt>
                  <dd className="mt-1.5 font-medium text-white/90">
                    {currentEducation.degree}
                  </dd>
                  <dd className="mt-1 font-mono text-xs text-white/50">
                    {currentEducation.period}
                  </dd>
                </div>

                <div className="py-4">
                  <dt className="label-mono text-white/45">Affiliation</dt>
                  <dd className="mt-1.5 font-medium text-white/90">
                    {currentEducation.url ? (
                      <a
                        href={currentEducation.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 transition-colors hover:text-[var(--accent)]"
                      >
                        <span>{currentEducation.institution}</span>
                        <ArrowUpRight
                          aria-hidden="true"
                          className="size-3.5 text-white/50"
                        />
                      </a>
                    ) : (
                      currentEducation.institution
                    )}
                  </dd>
                </div>

                <div className="pt-4">
                  <dt className="label-mono flex items-center gap-2 text-white/45">
                    <MapPin
                      aria-hidden="true"
                      className="size-3.5 text-[var(--accent)]"
                    />
                    Location
                  </dt>
                  <dd className="mt-1.5 font-medium text-white/90">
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
