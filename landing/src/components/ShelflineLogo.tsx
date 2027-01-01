interface ShelflineLogoProps {
  size?: number;
  withWordmark?: boolean;
  className?: string;
}

export function ShelflineLogo({
  size = 26,
  withWordmark = true,
  className = '',
}: ShelflineLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="32" height="32" rx="8" fill="#0E1015" />
        <rect x="0.75" y="0.75" width="30.5" height="30.5" rx="7.25" stroke="white" strokeOpacity="0.12" />
        <rect x="7" y="9" width="12" height="2.6" rx="1.3" fill="#5E6AD2" />
        <rect x="21" y="9" width="4" height="2.6" rx="1.3" fill="#2DD4BF" />
        <rect x="7" y="14.7" width="18" height="2.6" rx="1.3" fill="#F4F5F7" fillOpacity="0.92" />
        <rect x="7" y="20.4" width="14.5" height="2.6" rx="1.3" fill="#F4F5F7" fillOpacity="0.42" />
      </svg>
      {withWordmark && (
        <span className="text-[15px] font-semibold tracking-[-0.025em] text-[#F4F5F7]">
          Shelfline
        </span>
      )}
    </span>
  );
}
