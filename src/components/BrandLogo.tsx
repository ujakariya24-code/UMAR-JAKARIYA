interface BrandLogoProps {
  variant?: 'dark' | 'light';
  showSubtitle?: boolean;
  compact?: boolean;
}

/**
 * Clean, energetic monogram and wordmark for FAJARIA MYJOURNEY
 * styled in signature Bukalapak Crimson (#E31E52) with a warm amber accent dot.
 */
export function BrandLogo({
  variant = 'light',
  showSubtitle = false,
  compact = false,
}: BrandLogoProps) {
  const isOnCrimson = variant === 'dark';

  return (
    <div className="inline-flex items-center gap-2.5 shrink-0">
      <svg
        width={compact ? 32 : 38}
        height={compact ? 32 : 38}
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="1"
          y="1"
          width="38"
          height="38"
          rx="11"
          fill={isOnCrimson ? '#FFFFFF' : '#E31E52'}
          fillOpacity={isOnCrimson ? '0.18' : '1'}
          stroke={isOnCrimson ? '#FFFFFF' : '#C81344'}
          strokeOpacity={isOnCrimson ? '0.38' : '0.4'}
          strokeWidth="1.25"
        />
        <path
          d="M12.5 27.5V13C12.5 12.4477 12.9477 12 13.5 12H26.5"
          stroke="#FFFFFF"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M12.5 20H22"
          stroke="#FFFFFF"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M21 27L27.5 19.5"
          stroke={isOnCrimson ? '#FFE4EC' : '#FFD6E2'}
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <circle cx="27.5" cy="19.5" r="2.6" fill="#FFB800" />
      </svg>

      <div className="min-w-0">
        <div
          className={`font-display font-extrabold tracking-tight leading-none whitespace-nowrap ${
            compact ? 'text-[15px]' : 'text-[17px]'
          } ${isOnCrimson ? 'text-white' : 'text-[#181A1F]'}`}
        >
          FAJARIA{' '}
          <span className={isOnCrimson ? 'text-[#FFE4EC]' : 'text-[#E31E52]'}>
            MYJOURNEY
          </span>
        </div>
        {showSubtitle && (
          <p
            className={`text-[10.5px] font-semibold tracking-[0.12em] mt-1 whitespace-nowrap ${
              isOnCrimson ? 'text-white/80' : 'text-[#606770]'
            }`}
          >
            YOUR JOURNEY, YOUR STORY.
          </p>
        )}
      </div>
    </div>
  );
}
