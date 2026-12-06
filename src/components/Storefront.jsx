import { motion, useReducedMotion } from 'framer-motion';
import { PALETTE } from '../config.js';
import { SPRING_POP } from '../motion.js';
import { CategoryBadgeIcon } from './StorefrontIllustration';

export function Storefront({ activeStars = 0, category = 'Restaurant' }) {
  const reduced = Boolean(useReducedMotion());
  const isFoodOrStay = category === 'Restaurant' || category === 'Cafe' || category === 'Hotel';

  const litColor =
    activeStars >= 4
      ? PALETTE.amber
      : activeStars === 3
        ? PALETTE.ochre
        : activeStars >= 1
          ? PALETTE.bad
          : PALETTE.sand;

  return (
    <div className="vr-storefront-wrap" aria-hidden="true">
      <svg
        className="vr-storefront-svg"
        viewBox="0 0 420 270"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Ground Shadow & Pavement */}
        <ellipse cx="210" cy="242" rx="168" ry="14" fill={PALETTE.mint} fillOpacity="0.45" />
        <rect x="48" y="232" width="324" height="10" rx="5" fill={PALETTE.sand} />

        {/* Cozy Steam / Sparkle Curls above Food & Hospitality venues */}
        {isFoodOrStay && (
          <>
            <motion.path
              d="M126 105C122 96 130 89 126 80"
              stroke={PALETTE.mint}
              strokeWidth="3"
              strokeLinecap="round"
              animate={reduced ? undefined : { y: [0, -6, 0], opacity: [0.4, 0.9, 0.4] }}
              transition={reduced ? undefined : { duration: 3, repeat: Infinity, ease: 'easeInOut' }}
            />
            <motion.path
              d="M140 107C136 98 144 91 140 82"
              stroke={PALETTE.amber}
              strokeWidth="2.5"
              strokeLinecap="round"
              animate={reduced ? undefined : { y: [0, -6, 0], opacity: [0.35, 0.85, 0.35] }}
              transition={
                reduced ? undefined : { duration: 3, repeat: Infinity, ease: 'easeInOut', delay: 1.1 }
              }
            />
          </>
        )}

        {/* Building Body */}
        <rect x="78" y="114" width="264" height="118" rx="10" fill="#ffffff" stroke={PALETTE.brand} strokeWidth="3" />
        <rect x="78" y="206" width="264" height="26" fill={PALETTE.sand} fillOpacity="0.45" />

        {/* Left Warm Storefront Window */}
        <rect x="98" y="138" width="96" height="62" rx="8" fill={PALETTE.cream} stroke={PALETTE.brand} strokeWidth="2.5" />
        <rect x="104" y="144" width="84" height="50" rx="5" fill={PALETTE.amber} fillOpacity="0.22" />
        <line x1="126" y1="144" x2="126" y2="160" stroke={PALETTE.brand} strokeWidth="2" />
        <path d="M118 160H134L130 153H122L118 160Z" fill={PALETTE.ochre} />
        <circle cx="126" cy="162" r="3" fill={PALETTE.amber} />
        <line x1="166" y1="144" x2="166" y2="160" stroke={PALETTE.brand} strokeWidth="2" />
        <path d="M158 160H174L170 153H162L158 160Z" fill={PALETTE.ochre} />
        <circle cx="166" cy="162" r="3" fill={PALETTE.amber} />
        <line x1="120" y1="184" x2="172" y2="184" stroke={PALETTE.brand} strokeWidth="3" strokeLinecap="round" />
        <line x1="146" y1="184" x2="146" y2="194" stroke={PALETTE.brand} strokeWidth="3" />

        {/* Right Window with Dynamic Category Sign */}
        <rect x="278" y="138" width="46" height="62" rx="8" fill={PALETTE.cream} stroke={PALETTE.brand} strokeWidth="2.5" />
        <rect x="284" y="144" width="34" height="50" rx="5" fill={PALETTE.mint} fillOpacity="0.32" />
        <foreignObject x="289" y="157" width="24" height="24">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '24px', height: '24px', color: PALETTE.brand }}>
            <CategoryBadgeIcon category={category} className="w-5 h-5" />
          </div>
        </foreignObject>

        {/* Entrance Door */}
        <rect x="210" y="136" width="52" height="96" rx="7" fill={PALETTE.brand} />
        <rect x="216" y="143" width="40" height="44" rx="4" fill={PALETTE.mint} fillOpacity="0.35" />
        <circle cx="253" cy="186" r="3.2" fill={PALETTE.amber} />

        {/* Striped Awning with subtle sway loop */}
        <motion.g
          style={{ transformOrigin: '210px 86px' }}
          animate={reduced ? undefined : { rotate: [-0.8, 0.8, -0.8] }}
          transition={reduced ? undefined : { duration: 4.6, repeat: Infinity, ease: 'easeInOut' }}
        >
          <path d="M62 118L76 86H344L358 118H62Z" fill={PALETTE.brand} stroke={PALETTE.ink} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M100 86L92 118H132L138 86H100Z" fill={PALETTE.sand} />
          <path d="M174 86L170 118H210L212 86H174Z" fill={PALETTE.ochre} />
          <path d="M248 86L250 118H290L286 86H248Z" fill={PALETTE.sand} />
          <path d="M322 86L328 118H358L344 86H322Z" fill={PALETTE.good} />
          <circle cx="79" cy="118" r="17" fill={PALETTE.brand} />
          <circle cx="113" cy="118" r="17" fill={PALETTE.sand} />
          <circle cx="147" cy="118" r="17" fill={PALETTE.brand} />
          <circle cx="181" cy="118" r="17" fill={PALETTE.ochre} />
          <circle cx="215" cy="118" r="17" fill={PALETTE.brand} />
          <circle cx="249" cy="118" r="17" fill={PALETTE.sand} />
          <circle cx="283" cy="118" r="17" fill={PALETTE.brand} />
          <circle cx="317" cy="118" r="17" fill={PALETTE.sand} />
          <circle cx="345" cy="118" r="13" fill={PALETTE.good} />
        </motion.g>

        {/* Potted Plants */}
        <rect x="48" y="206" width="20" height="26" rx="4" fill={PALETTE.rust} />
        <circle cx="58" cy="197" r="13" fill={PALETTE.good} />
        <circle cx="49" cy="202" r="9" fill={PALETTE.mint} />
        <rect x="352" y="206" width="20" height="26" rx="4" fill={PALETTE.rust} />
        <circle cx="362" cy="197" r="13" fill={PALETTE.good} />
        <circle cx="371" cy="202" r="9" fill={PALETTE.mint} />

        {/* Floating Star Bubble */}
        <motion.g
          animate={reduced ? undefined : { y: [0, -6, 0] }}
          transition={reduced ? undefined : { duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
        >
          <rect x="150" y="12" width="184" height="54" rx="20" fill="#ffffff" stroke={PALETTE.brand} strokeWidth="2.5" />
          <path d="M226 66L214 78L212 66" fill="#ffffff" stroke={PALETTE.brand} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M214 66H226" stroke="#ffffff" strokeWidth="4" />
          <g transform="translate(172, 26)">
            {[1, 2, 3, 4, 5].map((starNum, idx) => {
              const isLit = starNum <= activeStars;
              return (
                <g key={starNum} transform={`translate(${idx * 29}, 0)`}>
                  <motion.path
                    d="M12 1L15.1 7.3L22 8.3L17 13.2L18.2 20.1L12 16.8L5.8 20.1L7 13.2L2 8.3L8.9 7.3L12 1Z"
                    style={{ transformOrigin: '12px 11px' }}
                    animate={{
                      fill: isLit ? litColor : PALETTE.sand,
                      scale: isLit ? 1.08 : 0.94,
                    }}
                    transition={
                      reduced
                        ? { duration: 0.01 }
                        : { ...SPRING_POP, delay: isLit ? idx * 0.04 : 0 }
                    }
                  />
                </g>
              );
            })}
          </g>
        </motion.g>
      </svg>
    </div>
  );
}
