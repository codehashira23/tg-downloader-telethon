import { useEffect, useRef, useState } from 'react';
import { HardDrive, Shield, Wifi } from 'lucide-react';
import { SPEED_TIERS } from '../data/shelfline';
import { usePrefersReducedMotion } from '../lib/motion';

export function SpeedBenchmarks() {
  const tableRef = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  const [visible, setVisible] = useState(reduced);

  useEffect(() => {
    if (reduced) {
      setVisible(true);
      return;
    }
    const el = tableRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [reduced]);

  return (
    <section id="speed" className="relative mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-24">
      <div className="reveal-up mb-10 max-w-2xl">
        <p className="mb-2.5 font-mono text-[11px] tracking-[0.18em] text-[#2DD4BF] uppercase">
          Honest Throughput
        </p>
        <h2 className="text-balance text-3xl font-medium tracking-[-0.03em] text-[#F4F5F7] sm:text-4xl">
          Real speeds, not hype.
        </h2>
        <p className="mt-3 text-[15px] leading-relaxed text-[#9CA3AF]">
          Actual transfer speed depends on your ISP, CDN route, storage drive, and Windows Defender
          scanning. Here are realistic ranges observed on Windows 10/11.
        </p>
      </div>

      <div
        ref={tableRef}
        className="reveal-up overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0C0E13]"
      >
        <div className="divide-y divide-white/[0.06]">
          {SPEED_TIERS.map((tier, idx) => (
            <div
              key={tier.setup}
              className={`grid grid-cols-1 items-center gap-4 px-6 py-5 sm:grid-cols-12 ${
                tier.highlight ? 'bg-[#5E6AD2]/[0.07]' : ''
              }`}
            >
              <div className="sm:col-span-4">
                <p className="text-[15px] font-medium text-[#F4F5F7]">
                  {tier.setup}
                  {tier.highlight && (
                    <span className="ml-2 rounded-full bg-[#2DD4BF]/15 px-2 py-0.5 font-mono text-[10px] text-[#2DD4BF]">
                      PEAK
                    </span>
                  )}
                </p>
                <p className="mt-0.5 text-[13px] text-[#9CA3AF]">{tier.detail}</p>
              </div>

              <div className="sm:col-span-5">
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ease-out ${
                      tier.highlight
                        ? 'bg-gradient-to-r from-[#5E6AD2] to-[#2DD4BF]'
                        : 'bg-white/25'
                    }`}
                    style={{
                      width: visible ? `${Math.round((tier.maxMb / 15) * 100)}%` : '0%',
                      transitionDelay: `${idx * 85}ms`,
                    }}
                  />
                </div>
              </div>

              <div className="sm:col-span-3 sm:text-right">
                <span className="font-mono text-[15px] font-semibold text-[#F4F5F7]">
                  {tier.range}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="reveal-up mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { icon: HardDrive, text: 'Save directly to an SSD rather than HDD or USB drives.' },
          { icon: Shield, text: 'Exclude your Shelfline output folder from real-time AV scans.' },
          { icon: Wifi, text: 'Use Ethernet or 5 GHz Wi-Fi and keep one session running.' },
        ].map(({ icon: Icon, text }) => (
          <div
            key={text}
            className="flex items-start gap-2.5 rounded-xl border border-white/[0.06] bg-[#0B0D12] px-4 py-3 text-[12.5px] text-[#9CA3AF]"
          >
            <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7C87EA]" />
            <span>{text}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
