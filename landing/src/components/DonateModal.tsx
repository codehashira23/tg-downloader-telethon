import { useEffect, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, Heart, QrCode, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { buildUpiUri, DONATION_AMOUNTS_INR, UPI_CONFIG } from '../data/shelfline';

interface DonateModalProps {
  open: boolean;
  initialAmount?: number;
  onClose: () => void;
}

export function DonateModal({ open, initialAmount = 100, onClose }: DonateModalProps) {
  const [selected, setSelected] = useState<number | 'custom'>(
    DONATION_AMOUNTS_INR.includes(initialAmount as (typeof DONATION_AMOUNTS_INR)[number])
      ? initialAmount
      : 100
  );
  const [customAmount, setCustomAmount] = useState('');
  const [copied, setCopied] = useState(false);
  const [qrMode, setQrMode] = useState<'dynamic' | 'phonepe'>('dynamic');
  const prevFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    prevFocusRef.current = document.activeElement as HTMLElement | null;
    setCopied(false);
    setSelected(
      DONATION_AMOUNTS_INR.includes(initialAmount as (typeof DONATION_AMOUNTS_INR)[number])
        ? initialAmount
        : 100
    );
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prevFocusRef.current?.focus?.();
    };
  }, [open, initialAmount, onClose]);

  if (!open) return null;

  const hasUpi = Boolean(UPI_CONFIG.upiId.trim());
  const parsedCustom = Number.parseInt(customAmount, 10);
  const activeAmount =
    selected === 'custom'
      ? Number.isFinite(parsedCustom) && parsedCustom > 0
        ? parsedCustom
        : 0
      : selected;
  const upiUri = hasUpi ? buildUpiUri(activeAmount > 0 ? activeAmount : undefined) : '';

  const handleCopyUpi = async () => {
    if (!hasUpi) return;
    try {
      await navigator.clipboard.writeText(UPI_CONFIG.upiId.trim());
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="donate-modal-title"
      onClick={onClose}
    >
      <div
        className="relative max-h-[calc(100vh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-white/[0.12] bg-[#0F1218] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close donate dialog"
          className="absolute top-4 right-4 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/[0.08] text-[#9CA3AF] transition hover:bg-white/[0.06] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/25 bg-rose-400/10 px-2.5 py-0.5 font-mono text-[10.5px] text-rose-300">
          <Heart className="h-3 w-3 fill-rose-400/70 text-rose-300" />
          <span>UPI · ZERO FEE · OPEN SOURCE</span>
        </span>

        <h3
          id="donate-modal-title"
          className="mt-3 text-balance text-2xl font-medium tracking-[-0.025em] text-[#F4F5F7]"
        >
          Support Shelfline via UPI
        </h3>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#9CA3AF]">
          100% free &amp; open source. Scan with GPay, PhonePe, Paytm, or BHIM to send an optional
          tip directly.
        </p>

        {/* Optional INR amount selector */}
        <div className="mt-4">
          <p className="mb-2 font-mono text-[10.5px] tracking-wider text-[#6B7280] uppercase">
            Optional amount (INR)
          </p>
          <div className="grid grid-cols-4 gap-2">
            {DONATION_AMOUNTS_INR.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setSelected(amt)}
                className={`cursor-pointer rounded-xl border py-2 font-mono text-[13px] font-medium transition ${
                  selected === amt
                    ? 'border-[#2DD4BF]/60 bg-[#2DD4BF]/12 text-[#2DD4BF]'
                    : 'border-white/[0.1] bg-[#07080A] text-[#9CA3AF] hover:border-white/[0.2] hover:text-white'
                }`}
              >
                ₹{amt}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setSelected('custom')}
              className={`cursor-pointer rounded-xl border py-2 font-mono text-[12px] font-medium transition ${
                selected === 'custom'
                  ? 'border-[#2DD4BF]/60 bg-[#2DD4BF]/12 text-[#2DD4BF]'
                  : 'border-white/[0.1] bg-[#07080A] text-[#9CA3AF] hover:border-white/[0.2] hover:text-white'
              }`}
            >
              Other
            </button>
          </div>

          {selected === 'custom' && (
            <div className="mt-2.5 flex items-center rounded-xl border border-white/[0.12] bg-[#07080A] px-3 focus-within:border-[#2DD4BF] focus-within:ring-2 focus-within:ring-[#2DD4BF]/25">
              <span className="font-mono text-[13px] text-[#6B7280]">₹</span>
              <input
                id="donate-custom-amount"
                name="customAmount"
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                value={customAmount}
                onChange={(e) => setCustomAmount(e.target.value)}
                placeholder="500"
                aria-label="Custom donation amount in INR"
                className="w-full bg-transparent px-2 py-2.5 font-mono text-[13.5px] text-[#F4F5F7] placeholder:text-[#6B7280] focus:outline-none"
              />
            </div>
          )}
        </div>

        {/* Live QR code or clean placeholder */}
        <div className="mt-4 flex flex-col items-center rounded-2xl border border-white/[0.08] bg-[#07080A] p-4">
          {hasUpi ? (
            <>
              {UPI_CONFIG.qrImage && (
                <div className="mb-3 inline-flex rounded-full border border-white/[0.08] bg-[#0E1015] p-0.5 font-mono text-[10.5px]">
                  <button
                    type="button"
                    onClick={() => setQrMode('dynamic')}
                    className={`cursor-pointer rounded-full px-3 py-1 transition ${
                      qrMode === 'dynamic'
                        ? 'bg-[#2DD4BF]/20 text-[#2DD4BF]'
                        : 'text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    Amount QR
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrMode('phonepe')}
                    className={`cursor-pointer rounded-full px-3 py-1 transition ${
                      qrMode === 'phonepe'
                        ? 'bg-[#5E6AD2]/30 text-white'
                        : 'text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    PhonePe QR
                  </button>
                </div>
              )}

              {qrMode === 'phonepe' && UPI_CONFIG.qrImage ? (
                <div className="overflow-hidden rounded-xl border border-white/[0.1] bg-black p-2 shadow-lg">
                  <img
                    src={UPI_CONFIG.qrImage}
                    alt={`PhonePe UPI QR code for ${UPI_CONFIG.payeeName}`}
                    className="h-[196px] w-auto rounded-lg object-contain"
                  />
                </div>
              ) : (
                <div className="rounded-xl bg-white p-2.5 shadow-lg">
                  <QRCodeSVG
                    value={upiUri}
                    size={152}
                    level="M"
                    marginSize={0}
                  />
                </div>
              )}

              <p className="mt-3 font-mono text-[12px] text-[#CBD5E1]">
                {qrMode === 'dynamic' && activeAmount > 0 ? `₹${activeAmount} · ` : ''}
                {UPI_CONFIG.payeeName}
              </p>

              <div className="mt-3 flex w-full items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#0E1015] px-3 py-2">
                <span className="truncate font-mono text-[12px] text-[#F4F5F7]">
                  {UPI_CONFIG.upiId}
                </span>
                <button
                  type="button"
                  onClick={handleCopyUpi}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-white/[0.1] bg-white/[0.05] px-2.5 py-1 font-mono text-[11px] text-[#D1D5DB] transition hover:bg-white/[0.1]"
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3 text-[#2DD4BF]" />
                      <span className="text-[#2DD4BF]">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              <a
                href={upiUri}
                className="btn-primary mt-3 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[13.5px] font-medium text-white"
              >
                <span>
                  Open UPI App{activeAmount > 0 ? ` (₹${activeAmount})` : ''}
                </span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </>
          ) : (
            <div className="flex flex-col items-center py-4 text-center">
              <div className="mb-3 inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-dashed border-white/[0.18] bg-white/[0.03] text-[#6B7280]">
                <QrCode className="h-7 w-7" />
              </div>
              <p className="text-[14px] font-medium text-[#F4F5F7]">UPI ID not set yet</p>
              <p className="mt-1.5 max-w-xs text-[12.5px] leading-relaxed text-[#9CA3AF]">
                Add your UPI ID in{' '}
                <code className="font-mono text-[11.5px] text-[#D1D5DB]">
                  UPI_CONFIG.upiId
                </code>{' '}
                inside{' '}
                <code className="font-mono text-[11.5px] text-[#D1D5DB]">
                  src/data/shelfline.ts
                </code>{' '}
                to generate your live scannable QR code{activeAmount > 0 ? ` for ₹${activeAmount}` : ''}.
              </p>
            </div>
          )}
        </div>

        <p className="mt-3 text-center font-mono text-[10.5px] text-[#6B7280]">
          GPay · PhonePe · Paytm · BHIM · Direct to creator
        </p>
      </div>
    </div>
  );
}
