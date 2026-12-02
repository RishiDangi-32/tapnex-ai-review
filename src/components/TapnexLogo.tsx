interface TapnexLogoProps {
  variant?: 'light' | 'dark';
  brandName?: string;
  showProduct?: boolean;
  compact?: boolean;
}

export function TapnexLogo({
  variant = 'dark',
  brandName = 'TAPNEXX',
  compact = false,
}: TapnexLogoProps) {
  const isLightOnDark = variant === 'light';

  return (
    <div className="inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <svg
        width={compact ? 28 : 32}
        height={compact ? 28 : 32}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="36"
          height="36"
          rx="9"
          fill={isLightOnDark ? '#1A253A' : '#101827'}
        />
        <rect
          x="0.75"
          y="0.75"
          width="34.5"
          height="34.5"
          rx="8.25"
          stroke={isLightOnDark ? '#35C6D9' : '#1E293B'}
          strokeOpacity={isLightOnDark ? '0.35' : '0.8'}
          strokeWidth="1.5"
        />
        {/* NFC / Tap precision mark */}
        <path
          d="M11 12.5H21.5M16.25 12.5V24.5"
          stroke="#F5F7FA"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M21.5 16.5C23.4 17.8 24.5 19.8 24.5 22.2"
          stroke="#35C6D9"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M24.2 13.2C26.9 15.1 28.5 18.2 28.5 21.8"
          stroke="#35C6D9"
          strokeOpacity="0.55"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>

      <span
        className={`font-bold tracking-tight ${compact ? 'text-base' : 'text-lg'} ${
          isLightOnDark ? 'text-[#F5F7FA]' : 'text-[#101827]'
        }`}
        style={{ fontFamily: 'var(--font-display)' }}
      >
        {brandName}
      </span>
    </div>
  );
}
