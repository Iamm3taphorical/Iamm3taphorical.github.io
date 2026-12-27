import type { CSSProperties } from 'react'
import { IntroAnimation } from '@/components/ui/intro-animation'
import { CursorCanvas } from '@/components/ui/cursor-canvas'
import { GlassEffectsObserver } from '@/components/ui/glass-effects'
import { PrismShatterEngine } from '@/components/ui/prism-shatter'
import { NavBar } from '@/components/sections/NavBar'
import { HeroGateway } from '@/components/sections/HeroGateway'
import { AboutSection } from '@/components/sections/AboutSection'
import { ExperienceSection } from '@/components/sections/ExperienceSection'
import { EducationSection } from '@/components/sections/EducationSection'
import { ProjectsSection } from '@/components/sections/ProjectsSection'
import { SkillsSection } from '@/components/sections/SkillsSection'
import { CurrentFocusSection } from '@/components/sections/CurrentFocusSection'
import { AwardsSection } from '@/components/sections/AwardsSection'
import { CertificationsSection } from '@/components/sections/CertificationsSection'
import { ContactSection } from '@/components/sections/ContactSection'
import { Footer } from '@/components/sections/Footer'

export default function Home() {
  return (
    <IntroAnimation>
      <div
        aria-hidden="true"
        className="spectral-progress pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px]"
      />
      <GlassEffectsObserver />
      <PrismShatterEngine />
      <CursorCanvas />
      <NavBar />

      <main className="relative bg-(--surface-void) text-(--ink-primary) transition-colors duration-300">
        <HeroGateway />

        <div className="relative overflow-x-clip bg-(--surface-void) transition-colors duration-300">
          {/* Sticky viewport optical backdrop: dotted matrix + ambient drifting glows */}
          <div
            aria-hidden="true"
            className="pointer-events-none sticky top-0 z-0 h-0 w-full overflow-visible"
          >
            <div className="relative h-dvh w-full overflow-hidden">
              <div className="backdrop-grid absolute inset-0 opacity-70" />
              <div
                className="glow-blob absolute -left-24 top-1/4 size-80 will-change-transform motion-safe:animate-drift-1 sm:size-[28rem]"
                style={{ '--c': 'var(--blob-body-1)' } as CSSProperties}
              />
              <div
                className="glow-blob absolute -right-24 bottom-1/4 size-72 will-change-transform motion-safe:animate-drift-2 sm:size-[26rem]"
                style={{ '--c': 'var(--blob-body-2)' } as CSSProperties}
              />
              <div
                className="glow-blob absolute left-1/3 top-0 size-64 will-change-transform motion-safe:animate-drift-3"
                style={{ '--c': 'var(--blob-body-3)' } as CSSProperties}
              />
            </div>
          </div>

          <div className="relative z-10">
            <AboutSection />
            <ExperienceSection />
            <EducationSection />
            <ProjectsSection />
            <SkillsSection />
            <CurrentFocusSection />
            <AwardsSection />
            <CertificationsSection />
            <ContactSection />
          </div>
        </div>
      </main>

      <Footer />
    </IntroAnimation>
  )
}
