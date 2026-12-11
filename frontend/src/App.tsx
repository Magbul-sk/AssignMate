import { MotionConfig } from 'motion/react'
import { Footer } from '@/components/layout/Footer'
import { Navbar } from '@/components/layout/Navbar'
import { ContactSection } from '@/components/sections/ContactSection'
import { HeroSection } from '@/components/sections/HeroSection'
import { HowItWorks } from '@/components/sections/HowItWorks'
import { RequestSection } from '@/components/sections/RequestSection'
import { ServicesSection } from '@/components/sections/ServicesSection'
import { StatsSection } from '@/components/sections/StatsSection'
import { ConfigProvider } from '@/context/ConfigContext'
import { StatsProvider } from '@/context/StatsContext'

export default function App() {
  return (
    <ConfigProvider>
      <StatsProvider>
        {/* reducedMotion="user" makes every Motion animation respect prefers-reduced-motion */}
        <MotionConfig reducedMotion="user">
          <a
            href="#request"
            className="sr-only z-[60] rounded-lg bg-sun px-4 py-2 font-semibold text-slate-ink focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
          >
            Skip to request form
          </a>
          <Navbar />
          <main>
            <HeroSection />
            <HowItWorks />
            <ServicesSection />
            <RequestSection />
            {/* the live counter sits just below the request form */}
            <StatsSection />
            <ContactSection />
          </main>
          <Footer />
        </MotionConfig>
      </StatsProvider>
    </ConfigProvider>
  )
}
