import {
  BedDouble,
  Building2,
  Car,
  Coffee,
  Dumbbell,
  GraduationCap,
  Plane,
  Scissors,
  Shirt,
  ShoppingBasket,
  Smartphone,
  Sparkles,
  Stethoscope,
  Store,
  Tv,
  Utensils,
  type LucideIcon,
} from 'lucide-react';
import type { BusinessCategory } from '../../shared/constants';

const CATEGORY_ICON_MAP: Record<BusinessCategory, LucideIcon> = {
  Restaurant: Utensils,
  Cafe: Coffee,
  Hotel: BedDouble,
  Salon: Scissors,
  'Clothing Store': Shirt,
  'General Store': Store,
  'Grocery Store': ShoppingBasket,
  'Electronics Store': Tv,
  'Mobile Shop': Smartphone,
  'Automobile Service': Car,
  Gym: Dumbbell,
  Clinic: Stethoscope,
  'Travel Agency': Plane,
  'Educational Institute': GraduationCap,
  'Real Estate': Building2,
  Other: Sparkles,
};

interface CategoryBadgeIconProps {
  category: string;
  className?: string;
}

/** Renders a category-appropriate Lucide icon for any TAPNEXX business category. */
export function CategoryBadgeIcon({ category, className = 'w-4 h-4' }: CategoryBadgeIconProps) {
  const Icon = CATEGORY_ICON_MAP[category as BusinessCategory] ?? Store;
  return <Icon className={className} aria-hidden="true" />;
}

interface StorefrontIllustrationProps {
  category: string;
  businessName: string;
}

/**
 * Universal vector storefront illustration themed with the 5-color palette
 * (#3553B8, #629ACD, #90DEC7, #EFF2F1, #FFBD37) and an active category emblem.
 */
export function StorefrontIllustration({ category, businessName }: StorefrontIllustrationProps) {
  return (
    <div className="relative w-full max-w-[340px] mx-auto lg:mx-0 select-none">
      {/* Ambient soft palette glow */}
      <div
        aria-hidden="true"
        className="absolute -inset-x-4 bottom-2 top-8 rounded-full bg-gradient-to-tr from-[#90DEC7]/35 via-[#629ACD]/20 to-[#FFBD37]/20 blur-2xl pointer-events-none"
      />

      <div className="relative">
        {/* Floating 5-Star Speech Bubble */}
        <div
          aria-hidden="true"
          className="absolute right-3 sm:right-6 top-1 z-10 bg-white border border-[#629ACD]/30 rounded-2xl px-3 py-2 shadow-[0_10px_25px_-8px_rgba(53,83,184,0.22)] flex items-center gap-1"
        >
          {Array.from({ length: 5 }).map((_, idx) => (
            <svg
              key={idx}
              viewBox="0 0 20 20"
              fill="#FFBD37"
              className="w-3.5 h-3.5 sm:w-4 sm:h-4"
            >
              <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.957a1 1 0 0 0 .95.69h4.162c.969 0 1.371 1.24.588 1.81l-3.367 2.447a1 1 0 0 0-.364 1.118l1.286 3.957c.3.921-.755 1.688-1.54 1.118l-3.367-2.447a1 1 0 0 0-1.176 0l-3.367 2.447c-.784.57-1.838-.197-1.539-1.118l1.285-3.957a1 1 0 0 0-.364-1.118L2.063 9.384c-.783-.57-.38-1.81.588-1.81h4.162a1 1 0 0 0 .95-.69l1.286-3.957z" />
            </svg>
          ))}
          <span
            aria-hidden="true"
            className="absolute -bottom-1.5 left-6 w-3 h-3 bg-white border-r border-b border-[#629ACD]/30 rotate-45"
          />
        </div>

        {/* Dynamic Category Emblem Badge on Roofline */}
        <div
          title={businessName}
          className="absolute left-6 top-7 z-10 w-10 h-10 rounded-xl bg-[#3553B8] text-white border-2 border-white shadow-md flex items-center justify-center"
        >
          <CategoryBadgeIcon category={category} className="w-5 h-5 text-[#90DEC7]" />
        </div>

        {/* Clean Vector Storefront */}
        <svg
          viewBox="0 0 360 225"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label={`${businessName} storefront illustration`}
          className="w-full h-auto"
        >
          {/* Decorative curve */}
          <path
            d="M36 32C112 12 204 14 294 40"
            stroke="#3553B8"
            strokeOpacity="0.28"
            strokeWidth="3"
            strokeLinecap="round"
          />

          {/* Ground shadow */}
          <ellipse cx="180" cy="204" rx="146" ry="12" fill="#629ACD" fillOpacity="0.18" />

          {/* Main shop walls */}
          <rect x="64" y="96" width="232" height="106" rx="10" fill="#FFFFFF" stroke="#629ACD" strokeOpacity="0.35" strokeWidth="2" />

          {/* Warm glowing interior window & doorway */}
          <defs>
            <linearGradient id="warmInterior" x1="180" y1="108" x2="180" y2="196" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFE19C" />
              <stop offset="100%" stopColor="#FFBD37" stopOpacity="0.82" />
            </linearGradient>
          </defs>

          {/* Left display window */}
          <rect x="82" y="114" width="120" height="66" rx="8" fill="url(#warmInterior)" stroke="#3553B8" strokeOpacity="0.3" strokeWidth="2" />
          {/* Subtle interior silhouettes */}
          <rect x="96" y="146" width="38" height="34" rx="4" fill="#3553B8" fillOpacity="0.18" />
          <circle cx="164" cy="144" r="10" fill="#FFFFFF" fillOpacity="0.65" />
          <path d="M148 180C148 168 156 161 164 161C172 161 180 168 180 180" fill="#3553B8" fillOpacity="0.22" />
          {/* Window sill */}
          <rect x="78" y="178" width="128" height="7" rx="3.5" fill="#EFF2F1" stroke="#629ACD" strokeOpacity="0.4" strokeWidth="1.5" />

          {/* Right entrance door */}
          <rect x="218" y="114" width="60" height="88" rx="8" fill="url(#warmInterior)" stroke="#3553B8" strokeOpacity="0.35" strokeWidth="2" />
          <rect x="226" y="122" width="44" height="44" rx="5" fill="#FFFFFF" fillOpacity="0.42" />
          <circle cx="228" cy="162" r="2.5" fill="#3553B8" />

          {/* Awning base shadow */}
          <rect x="54" y="96" width="252" height="10" rx="5" fill="#3553B8" fillOpacity="0.14" />

          {/* Striped Awning Canopy (Cobalt #3553B8, Cerulean #629ACD, Mint #90DEC7, Mist #EFF2F1) */}
          <path d="M62 60H298L310 92H50L62 60Z" fill="#3553B8" />
          <path d="M92 60H122L116 92H84L92 60Z" fill="#90DEC7" />
          <path d="M150 60H180L180 92H148L150 60Z" fill="#EFF2F1" />
          <path d="M210 60H240L246 92H212L210 60Z" fill="#629ACD" />
          <path d="M270 60H298L310 92H278L270 60Z" fill="#90DEC7" />

          {/* Scalloped awning valance */}
          <path d="M50 92H84V99C84 104 76 107 67 107C58 107 50 104 50 99V92Z" fill="#29439A" />
          <path d="M84 92H116V99C116 104 109 107 100 107C91 107 84 104 84 99V92Z" fill="#7ACCB4" />
          <path d="M116 92H148V99C148 104 141 107 132 107C123 107 116 104 116 99V92Z" fill="#29439A" />
          <path d="M148 92H180V99C180 104 173 107 164 107C155 107 148 104 148 99V92Z" fill="#DDE4E2" />
          <path d="M180 92H212V99C212 104 205 107 196 107C187 107 180 104 180 99V92Z" fill="#29439A" />
          <path d="M212 92H246V99C246 104 238 107 229 107C220 107 212 104 212 99V92Z" fill="#4E86BC" />
          <path d="M246 92H278V99C278 104 271 107 262 107C253 107 246 104 246 99V92Z" fill="#29439A" />
          <path d="M278 92H310V99C310 104 303 107 294 107C285 107 278 104 278 99V92Z" fill="#7ACCB4" />

          {/* Left decorative plant */}
          <path d="M36 184H56L53 202H39L36 184Z" fill="#629ACD" />
          <path d="M46 184C42 170 30 164 26 169C23 174 34 182 46 184Z" fill="#90DEC7" />
          <path d="M46 184C46 164 41 150 47 148C53 146 54 166 46 184Z" fill="#3553B8" fillOpacity="0.82" />
          <path d="M46 184C52 170 63 166 64 172C65 178 55 182 46 184Z" fill="#90DEC7" />

          {/* Right decorative plant */}
          <path d="M304 186H322L319 202H307L304 186Z" fill="#629ACD" />
          <path d="M313 186C308 173 298 170 297 176C296 181 305 185 313 186Z" fill="#90DEC7" />
          <path d="M313 186C315 168 320 158 325 162C330 166 322 180 313 186Z" fill="#3553B8" fillOpacity="0.82" />
        </svg>
      </div>
    </div>
  );
}
