import React from 'react';
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';

const BRAND = {
  bg: '#07080A',
  surface: '#0E1015',
  border: 'rgba(255,255,255,0.09)',
  text: '#F4F5F7',
  muted: '#9CA3AF',
  dim: '#6B7280',
  indigo: '#5E6AD2',
  brightIndigo: '#8A94F0',
  teal: '#2DD4BF',
};

const LogoMark: React.FC<{ size?: number }> = ({ size = 64 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
    <rect width="32" height="32" rx="8" fill="#0E1015" />
    <rect x="0.75" y="0.75" width="30.5" height="30.5" rx="7.25" stroke="white" strokeOpacity="0.14" />
    <rect x="7" y="9" width="12" height="2.6" rx="1.3" fill={BRAND.indigo} />
    <rect x="21" y="9" width="4" height="2.6" rx="1.3" fill={BRAND.teal} />
    <rect x="7" y="14.7" width="18" height="2.6" rx="1.3" fill={BRAND.text} fillOpacity="0.92" />
    <rect x="7" y="20.4" width="14.5" height="2.6" rx="1.3" fill={BRAND.text} fillOpacity="0.45" />
  </svg>
);

const GridBg: React.FC = () => (
  <AbsoluteFill
    style={{
      backgroundColor: BRAND.bg,
      backgroundImage:
        'linear-gradient(to right, rgba(255,255,255,0.032) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.032) 1px, transparent 1px)',
      backgroundSize: '80px 80px',
    }}
  >
    <div
      style={{
        position: 'absolute',
        top: -220,
        right: -120,
        width: 900,
        height: 900,
        borderRadius: 9999,
        background: 'radial-gradient(circle, rgba(94,106,210,0.22) 0%, transparent 65%)',
      }}
    />
    <div
      style={{
        position: 'absolute',
        bottom: -260,
        left: -140,
        width: 820,
        height: 820,
        borderRadius: 9999,
        background: 'radial-gradient(circle, rgba(45,212,191,0.12) 0%, transparent 65%)',
      }}
    />
  </AbsoluteFill>
);

const FEED_FILES = [
  { raw: 'IMG_9482_final(2).mp4', clean: '0000000001 - intro_and_syllabus.mp4', size: '412 MB' },
  { raw: 'document (14) notes.pdf', clean: '0000000002 - week_01_notes.pdf', size: '18 MB' },
  { raw: 'Lec2_partA_NEW_v3.mp4', clean: '0000000003 - linear_algebra_basis.mp4', size: '684 MB' },
  { raw: 'problem_set_archive.zip', clean: '0000000004 - week_01_assignments.zip', size: '94 MB' },
  { raw: 'ch04|thermo??part2.mp4', clean: '0000000005 - thermodynamics_part2.mp4', size: '528 MB' },
];

export const ShelflinePromo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Scene boundaries (22s = 660 frames @ 30fps)
  // Scene 1 (0–150): Brand Intro
  // Scene 2 (150–345): Chaotic feed -> Ordered numbered shelf
  // Scene 3 (345–515): Multipart speed + manifest.json resume
  // Scene 4 (515–660): Outro Windows early access
  const s1Opacity = interpolate(frame, [0, 18, 128, 150], [0, 1, 1, 0], { extrapolateRight: 'clamp' });
  const s2Opacity = interpolate(frame, [142, 165, 325, 348], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const s3Opacity = interpolate(frame, [340, 362, 495, 518], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const s4Opacity = interpolate(frame, [510, 535, 645, 660], [0, 1, 1, 0.96], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  const logoSpring = spring({ frame, fps, config: { damping: 14, stiffness: 110 } });
  const organizeProgress = interpolate(frame, [205, 255], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const speedValue = interpolate(frame, [365, 455], [2.1, 13.8], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const partFill = interpolate(frame, [365, 465], [14, 100], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill
      style={{
        fontFamily: 'Inter, Segoe UI, system-ui, sans-serif',
        color: BRAND.text,
        backgroundColor: BRAND.bg,
      }}
    >
      <GridBg />

      {/* Top subtle telemetry chrome */}
      <div
        style={{
          position: 'absolute',
          top: 48,
          left: 72,
          right: 72,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontFamily: 'Consolas, JetBrains Mono, monospace',
          fontSize: 18,
          color: BRAND.dim,
          letterSpacing: '0.12em',
        }}
      >
        <span>SHELFLINE // OPEN SOURCE · WIN 10–11</span>
        <span>00:{String(Math.min(22, Math.floor(frame / 30))).padStart(2, '0')} / 00:22</span>
      </div>

      {/* SCENE 1: Brand Intro */}
      {frame < 155 && (
        <AbsoluteFill
          style={{
            opacity: s1Opacity,
            justifyContent: 'center',
            alignItems: 'center',
            padding: 120,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 28,
              transform: `scale(${0.86 + logoSpring * 0.14})`,
              marginBottom: 42,
            }}
          >
            <LogoMark size={92} />
            <span style={{ fontSize: 82, fontWeight: 600, letterSpacing: '-0.035em' }}>
              Shelfline
            </span>
          </div>
          <div
            style={{
              fontSize: 54,
              fontWeight: 500,
              letterSpacing: '-0.03em',
              textAlign: 'center',
              maxWidth: 1260,
              lineHeight: 1.15,
              transform: `translateY(${interpolate(frame, [10, 45], [24, 0], { extrapolateRight: 'clamp' })}px)`,
            }}
          >
            Turn noisy study channels into an{' '}
            <span style={{ color: BRAND.brightIndigo }}>ordered</span>,{' '}
            <span style={{ color: BRAND.teal }}>offline</span> shelf.
          </div>
          <div
            style={{
              marginTop: 28,
              fontFamily: 'Consolas, monospace',
              fontSize: 22,
              color: BRAND.muted,
            }}
          >
            For lectures, PDFs, and notes you have the right to keep.
          </div>
        </AbsoluteFill>
      )}

      {/* SCENE 2: Messy feed -> Ordered Shelfline */}
      {frame >= 140 && frame < 352 && (
        <AbsoluteFill
          style={{
            opacity: s2Opacity,
            justifyContent: 'center',
            alignItems: 'center',
            padding: '100px 140px',
          }}
        >
          <div style={{ width: '100%', maxWidth: 1460 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 34 }}>
              <div>
                <div style={{ fontFamily: 'Consolas, monospace', fontSize: 20, color: organizeProgress > 0.5 ? BRAND.teal : BRAND.indigo, letterSpacing: '0.16em' }}>
                  {organizeProgress > 0.5 ? 'AFTER · SHELFLINE ORDERED' : 'BEFORE · RAW CHANNEL FEED'}
                </div>
                <div style={{ fontSize: 48, fontWeight: 500, letterSpacing: '-0.03em', marginTop: 8 }}>
                  Chronological numbering &amp; VLC-safe names
                </div>
              </div>
              <div
                style={{
                  border: `1px solid ${organizeProgress > 0.5 ? 'rgba(45,212,191,0.4)' : BRAND.border}`,
                  backgroundColor: organizeProgress > 0.5 ? 'rgba(45,212,191,0.12)' : BRAND.surface,
                  padding: '12px 24px',
                  borderRadius: 999,
                  fontFamily: 'Consolas, monospace',
                  fontSize: 20,
                  color: organizeProgress > 0.5 ? BRAND.teal : BRAND.muted,
                }}
              >
                {organizeProgress > 0.5 ? '5 / 5 NORMALIZED' : 'SORTING...'}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              {FEED_FILES.map((file, idx) => {
                const rowEnter = interpolate(frame, [155 + idx * 7, 178 + idx * 7], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
                const isClean = organizeProgress > 0.2 + idx * 0.12;
                const shiftX = isClean ? 0 : (idx % 2 === 0 ? -18 : 22);
                return (
                  <div
                    key={file.raw}
                    style={{
                      opacity: rowEnter,
                      transform: `translateX(${shiftX}px)`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '22px 30px',
                      borderRadius: 18,
                      border: `1px solid ${isClean ? 'rgba(45,212,191,0.28)' : BRAND.border}`,
                      backgroundColor: isClean ? 'rgba(18, 26, 32, 0.94)' : BRAND.surface,
                      fontFamily: 'Consolas, monospace',
                      fontSize: 26,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
                      <div
                        style={{
                          width: 14,
                          height: 14,
                          borderRadius: 99,
                          backgroundColor: isClean ? BRAND.teal : BRAND.dim,
                        }}
                      />
                      <span style={{ color: isClean ? BRAND.text : BRAND.muted }}>
                        {isClean ? file.clean : file.raw}
                      </span>
                    </div>
                    <span style={{ fontSize: 22, color: BRAND.dim }}>{file.size}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* SCENE 3: Multipart Speed + manifest.json Resume */}
      {frame >= 338 && frame < 522 && (
        <AbsoluteFill
          style={{
            opacity: s3Opacity,
            justifyContent: 'center',
            alignItems: 'center',
            padding: '100px 140px',
          }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: '1.25fr 1fr', gap: 40, width: '100%', maxWidth: 1500 }}>
            <div
              style={{
                borderRadius: 28,
                border: `1px solid ${BRAND.border}`,
                backgroundColor: BRAND.surface,
                padding: 48,
              }}
            >
              <div style={{ fontFamily: 'Consolas, monospace', fontSize: 20, color: BRAND.brightIndigo, letterSpacing: '0.14em' }}>
                MULTIPART + CRYPTG
              </div>
              <div style={{ fontSize: 96, fontWeight: 600, letterSpacing: '-0.04em', marginTop: 18 }}>
                {speedValue.toFixed(1)}{' '}
                <span style={{ fontSize: 38, fontWeight: 400, color: BRAND.teal }}>MB/s</span>
              </div>
              <div style={{ fontSize: 24, color: BRAND.muted, marginTop: 8 }}>
                Best-case peak: 10–15 MB/s with SSD + parallel parts
              </div>

              <div style={{ marginTop: 42, display: 'flex', flexDirection: 'column', gap: 18 }}>
                {[0, 1, 2, 3].map((p) => {
                  const pct = Math.min(100, Math.max(8, partFill - p * 9 + (p === 0 ? 6 : 0)));
                  return (
                    <div key={p} style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
                      <span style={{ fontFamily: 'Consolas, monospace', fontSize: 20, color: BRAND.dim, width: 96 }}>
                        PART 0{p + 1}
                      </span>
                      <div style={{ flex: 1, height: 18, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.06)', overflow: 'hidden' }}>
                        <div
                          style={{
                            width: `${pct}%`,
                            height: '100%',
                            borderRadius: 99,
                            background: `linear-gradient(90deg, ${BRAND.indigo}, ${BRAND.teal})`,
                          }}
                        />
                      </div>
                      <span style={{ fontFamily: 'Consolas, monospace', fontSize: 20, color: BRAND.text, width: 64, textAlign: 'right' }}>
                        {Math.round(pct)}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div
              style={{
                borderRadius: 28,
                border: '1px solid rgba(45,212,191,0.3)',
                backgroundColor: BRAND.surface,
                padding: 48,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div style={{ fontFamily: 'Consolas, monospace', fontSize: 20, color: BRAND.teal, letterSpacing: '0.14em' }}>
                  CRASH-SAFE RESUME
                </div>
                <div style={{ fontSize: 44, fontWeight: 500, letterSpacing: '-0.03em', marginTop: 18, lineHeight: 1.15 }}>
                  manifest.json tracks every finished file.
                </div>
                <p style={{ fontSize: 24, color: BRAND.muted, marginTop: 22, lineHeight: 1.5 }}>
                  Close your laptop anytime. Re-running picks up right where you stopped — zero duplicate downloads.
                </p>
              </div>
              <div
                style={{
                  borderRadius: 16,
                  border: `1px solid ${BRAND.border}`,
                  backgroundColor: BRAND.bg,
                  padding: '20px 24px',
                  fontFamily: 'Consolas, monospace',
                  fontSize: 21,
                  color: BRAND.teal,
                }}
              >
                ✓ 48/48 verified · FloodWait handled
              </div>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* SCENE 4: Outro CTA */}
      {frame >= 508 && (
        <AbsoluteFill
          style={{
            opacity: s4Opacity,
            justifyContent: 'center',
            alignItems: 'center',
            padding: 120,
          }}
        >
          <LogoMark size={98} />
          <div style={{ fontSize: 82, fontWeight: 600, letterSpacing: '-0.035em', marginTop: 28 }}>
            Shelfline
          </div>
          <div style={{ fontSize: 34, color: BRAND.muted, marginTop: 14 }}>
            Ordered offline study shelves for Windows 10/11
          </div>
          <div
            style={{
              marginTop: 46,
              padding: '20px 44px',
              borderRadius: 999,
              background: `linear-gradient(180deg, #6874DD, ${BRAND.indigo})`,
              border: '1px solid rgba(255,255,255,0.2)',
              fontSize: 28,
              fontWeight: 500,
              boxShadow: '0 20px 60px -15px rgba(94,106,210,0.7)',
            }}
          >
            Download for Windows · Free &amp; Open Source
          </div>
          <div
            style={{
              marginTop: 22,
              fontFamily: 'Consolas, JetBrains Mono, monospace',
              fontSize: 21,
              color: BRAND.teal,
              letterSpacing: '0.02em',
            }}
          >
            github.com/codehashira23/tg-downloader-telethon
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
