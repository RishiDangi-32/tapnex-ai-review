interface TapnexLogoProps {
  variant?: 'light' | 'dark';
  palette?: 'default' | 'cobalt';
  brandName?: string;
  showProduct?: boolean;
  compact?: boolean;
}

export function TapnexLogo({
  variant = 'dark',
  palette = 'default',
  brandName = 'TAPNEXX',
  compact = false,
}: TapnexLogoProps) {
  const isLightOnDark = variant === 'light';
  const isCobalt = palette === 'cobalt';
  const markBg = isCobalt ? '#3553B8' : isLightOnDark ? '#1A253A' : '#101827';
  const markBorder = isCobalt ? '#629ACD' : isLightOnDark ? '#35C6D9' : '#1E293B';
  const waveColor = isCobalt ? '#90DEC7' : '#35C6D9';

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
          fill={markBg}
        />
        <rect
          x="0.75"
          y="0.75"
          width="34.5"
          height="34.5"
          rx="8.25"
          stroke={markBorder}
          strokeOpacity={isLightOnDark ? '0.35' : '0.8'}
          strokeWidth="1.5"
        />
        {/* NFC / Tap precision mark */}
        <path
          d="M11 12.5H21.5M16.25 12.5V24.5"
          stroke="#EFF2F1"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M21.5 16.5C23.4 17.8 24.5 19.8 24.5 22.2"
          stroke={waveColor}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M24.2 13.2C26.9 15.1 28.5 18.2 28.5 21.8"
          stroke={waveColor}
          strokeOpacity="0.6"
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
