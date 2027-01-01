import { useCallback, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { ArrowDownRight, Github, Play, Star } from 'lucide-react';
import { SmoothLoader } from './components/SmoothLoader';
import { Navbar } from './components/Navbar';
import { HeroCanvas } from './components/HeroCanvas';
import { ProductShowcase } from './components/ProductShowcase';
import { BentoFeatures } from './components/BentoFeatures';
import { HowItWorks } from './components/HowItWorks';
import { SpeedBenchmarks } from './components/SpeedBenchmarks';
import { RoadmapSection } from './components/RoadmapSection';
import { OpenSourceSection } from './components/OpenSourceSection';
import { Footer } from './components/Footer';
import { WindowsDownloadModal } from './components/WindowsDownloadModal';
import { DonateModal } from './components/DonateModal';
import { DownloadMenu } from './components/DownloadMenu';
import { usePrefersReducedMotion } from './lib/motion';
import { useGitHubRepoStats } from './lib/github';
import { GITHUB_REPO, type PlatformDownload } from './data/shelfline';

gsap.registerPlugin(ScrollTrigger, useGSAP);

export default function App() {
  const rootRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const scrollProgressRef = useRef(0);
  const reduced = usePrefersReducedMotion();

  const [, setLoaderDone] = useState(false);
  const [downloadPlatform, setDownloadPlatform] = useState<PlatformDownload | null>(null);
  const [donateOpen, setDonateOpen] = useState(false);
  const [donateAmount, setDonateAmount] = useState(100);
  const [shelfPhase, setShelfPhase] = useState<'indexing' | 'ordered'>('indexing');
  const repoStats = useGitHubRepoStats();

  const handleSelectWindows = useCallback((platform: PlatformDownload) => {
    setDownloadPlatform(platform);
  }, []);

  const closeDownloadModal = useCallback(() => {
    setDownloadPlatform(null);
  }, []);

  const openDonate = useCallback((amount = 100) => {
    setDonateAmount(amount);
    setDonateOpen(true);
  }, []);

  const handleLoaderDone = useCallback(() => {
    setLoaderDone(true);
  }, []);

  useGSAP(
    () => {
      if (reduced) return;

      ScrollTrigger.create({
        trigger: heroRef.current,
        start: 'top top',
        end: 'bottom top',
        scrub: true,
        onUpdate: (self) => {
          scrollProgressRef.current = self.progress;
        },
      });

      gsap.from('.hero-stagger', {
        y: 18,
        opacity: 0,
        duration: 0.65,
        stagger: 0.065,
        ease: 'power3.out',
        delay: 0.42,
        clearProps: 'transform,opacity',
      });

      const reveals = gsap.utils.toArray<HTMLElement>('.reveal-up');
      reveals.forEach((el) => {
        gsap.from(el, {
          y: 22,
          opacity: 0,
          duration: 0.65,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: el,
            start: 'top 88%',
            once: true,
          },
        });
      });
    },
    { scope: rootRef, dependencies: [reduced] }
  );

  return (
    <div ref={rootRef} id="top" className="min-h-screen bg-[#07080A] text-[#F4F5F7]">
      <a
        href="#main-content"
        className="sr-only fixed top-3 left-3 z-[60] rounded-lg bg-[#5E6AD2] px-3 py-2 text-sm font-medium text-white focus:not-sr-only"
      >
        Skip to content
      </a>

      <SmoothLoader onComplete={handleLoaderDone} />
      <Navbar
        onSelectWindows={handleSelectWindows}
        onOpenDonate={() => openDonate(100)}
        repoStats={repoStats}
      />

      <main id="main-content">
        {/* Hero Section with ONE Big 3D Particle Assembly Moment */}
        <section
          ref={heroRef}
          className="relative flex min-h-[100svh] items-center overflow-x-clip pt-20 pb-10 lg:pt-20 lg:pb-16"
        >
          <div
            className="bg-precision-grid pointer-events-none absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_40%,#000_35%,transparent_100%)]"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute top-[-18%] right-[-8%] h-[620px] w-[620px] rounded-full bg-[#5E6AD2]/18 blur-[130px]"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute bottom-[-20%] left-[-10%] h-[520px] w-[520px] rounded-full bg-[#2DD4BF]/10 blur-[120px]"
            aria-hidden="true"
          />

          <div className="relative z-10 mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-6 px-5 sm:px-8 lg:grid-cols-12 lg:gap-10">
            {/* Left Copy */}
            <div className="relative z-20 lg:col-span-6">
              <div className="hero-stagger mb-4 inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.03] px-3 py-1 font-mono text-[11px] text-[#CBD5E1] sm:mb-5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#2DD4BF]" />
                <span>Open Source · Windows Setup · More OS Soon</span>
              </div>

              <h1 className="hero-stagger text-balance text-[clamp(2.25rem,4.35vw,3.75rem)] leading-[1.06] font-medium tracking-[-0.035em] text-[#F4F5F7]">
                Turn messy channels into an{' '}
                <span className="bg-gradient-to-r from-[#8A94F0] via-[#B4BBF8] to-[#2DD4BF] bg-clip-text text-transparent">
                  offline study shelf.
                </span>
              </h1>

              <p className="hero-stagger mt-4 max-w-lg text-[15px] leading-[1.62] text-[#9CA3AF] sm:mt-5 sm:text-[16px]">
                Shelfline downloads, numbers chronologically, and resumes your lectures, PDFs, and notes for distraction-free offline study — built for content you have the right to keep.
              </p>

              <div className="hero-stagger mt-6 flex flex-wrap items-center gap-3 sm:mt-8">
                <DownloadMenu
                  label="Download for Windows"
                  size="md"
                  align="left"
                  onSelectWindows={handleSelectWindows}
                />
                <a
                  href="#showcase"
                  className="btn-ghost inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-[14px] font-medium text-[#E5E7EB] sm:px-5 sm:py-3"
                >
                  <Play className="h-3.5 w-3.5 text-[#2DD4BF]" />
                  <span>Watch 22s film</span>
                </a>
              </div>

              <div className="hero-stagger mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/[0.07] pt-4 font-mono text-[11px] text-[#6B7280] sm:mt-8 sm:pt-5 sm:text-[11.5px]">
                <span className="inline-flex items-center gap-1.5 text-[#9CA3AF]">
                  <ArrowDownRight className="h-3.5 w-3.5 text-[#2DD4BF]" />
                  10–15 MB/s peak
                </span>
                <a
                  href={GITHUB_REPO.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group inline-flex items-center gap-1.5 text-[#CBD5E1] transition hover:text-white"
                >
                  <Github className="h-3.5 w-3.5" />
                  <span>{GITHUB_REPO.fullName}</span>
                  <span className="inline-flex items-center gap-0.5 rounded-full border border-amber-400/35 bg-amber-400/12 px-2 py-0.5 text-[10px] text-amber-300 tabular-nums transition group-hover:border-amber-300/60 group-hover:bg-amber-400/20">
                    <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
                    {repoStats.stars}
                  </span>
                </a>
              </div>
            </div>

            {/* Right 3D Particle Assembly Stage */}
            <div className="relative flex w-full flex-col lg:col-span-6">
              <div className="relative h-[220px] w-full sm:h-[360px] lg:h-[520px]">
                <HeroCanvas
                  scrollProgressRef={scrollProgressRef}
                  onPhaseChange={setShelfPhase}
                />
              </div>
              <div className="pointer-events-none mt-2 inline-flex self-end items-center gap-2 rounded-lg border border-white/[0.08] bg-[#0B0D12]/85 px-2.5 py-1 font-mono text-[10px] tracking-wider text-[#9CA3AF] uppercase backdrop-blur-md lg:absolute lg:right-4 lg:bottom-3 lg:mt-0">
                <span
                  className={`h-1.5 w-1.5 rounded-full transition-colors duration-300 ${
                    reduced || shelfPhase === 'ordered' ? 'bg-[#2DD4BF]' : 'animate-pulse bg-[#7C87EA]'
                  }`}
                />
                <span>
                  00001–00005 · {reduced || shelfPhase === 'ordered' ? 'Shelf ordered' : 'Assembling'}
                </span>
              </div>
            </div>
          </div>
        </section>

        <ProductShowcase />
        <BentoFeatures />
        <HowItWorks />
        <SpeedBenchmarks />
        <RoadmapSection onSelectWindows={handleSelectWindows} />
        <OpenSourceSection onOpenDonate={openDonate} repoStats={repoStats} />
      </main>

      <Footer repoStats={repoStats} />
      <WindowsDownloadModal
        platform={downloadPlatform}
        onClose={closeDownloadModal}
      />
      <DonateModal
        open={donateOpen}
        initialAmount={donateAmount}
        onClose={() => setDonateOpen(false)}
      />
    </div>
  );
}
