import {
  ArrowUpRight,
  BookOpen,
  Calendar,
  CreditCard,
  Globe,
  Link2,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  ShoppingBag,
  UtensilsCrossed,
} from 'lucide-react';
import {
  getActiveCustomerConnectLinks,
  type ActiveCustomerConnectLink,
  type ConnectLinksConfig,
  type CustomLinkIconId,
  type StandardConnectKey,
} from '../../shared/connectLinks';
import type { SupportedLanguage } from '../../shared/constants';

export const CUSTOM_ICON_LABELS: Record<CustomLinkIconId, string> = {
  link: 'General Link',
  menu: 'Menu / Food',
  calendar: 'Booking / Appointment',
  shopping: 'Shop / Store',
  catalog: 'Catalog / Brochure',
  payment: 'Payment / Offers',
  location: 'Location / Directions',
  message: 'Chat / Support',
};

interface ConnectLinkIconProps {
  standardKey?: StandardConnectKey;
  customIcon?: CustomLinkIconId;
  className?: string;
}

export function ConnectLinkIcon({
  standardKey,
  customIcon,
  className = 'w-5 h-5',
}: ConnectLinkIconProps) {
  if (standardKey === 'whatsapp') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
        <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2zm5.79 14.01c-.24.68-1.42 1.3-1.95 1.38-.5.07-1.14.1-1.84-.12-.42-.13-.97-.31-1.67-.61-2.94-1.27-4.86-4.24-5.01-4.44-.15-.2-1.2-1.6-1.2-3.05s.76-2.16 1.03-2.46c.27-.29.59-.37.78-.37.2 0 .39.01.56.01.18.01.42-.07.66.5.24.59.83 2.04.9 2.19.07.15.12.32.02.52-.1.2-.15.32-.29.49-.15.17-.31.38-.44.51-.15.15-.3.31-.13.61.17.29.76 1.26 1.64 2.04 1.13 1.01 2.08 1.32 2.38 1.47.29.15.46.12.64-.07.17-.2.73-.86.93-1.15.2-.29.39-.24.66-.15.27.1 1.71.81 2 .95.29.15.49.22.56.34.07.13.07.72-.17 1.4z" />
      </svg>
    );
  }

  if (standardKey === 'instagram') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
        <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
        <circle cx="12" cy="12" r="4.2" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }

  if (standardKey === 'facebook') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
        <path d="M13.5 21v-7.8h2.6l.4-3h-3V8.3c0-.9.3-1.5 1.6-1.5h1.6V4.1c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1v2.1H7.7v3h2.6V21h3.2z" />
      </svg>
    );
  }

  if (standardKey === 'youtube') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
        <path d="M21.6 7.2a2.7 2.7 0 0 0-1.9-1.9C18 4.8 12 4.8 12 4.8s-6 0-7.7.5a2.7 2.7 0 0 0-1.9 1.9C2 8.9 2 12 2 12s0 3.1.4 4.8a2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.7.5 7.7.5s6 0 7.7-.5a2.7 2.7 0 0 0 1.9-1.9c.4-1.7.4-4.8.4-4.8s0-3.1-.4-4.8zM10 15.2V8.8L15.4 12 10 15.2z" />
      </svg>
    );
  }

  if (standardKey === 'phone') {
    return <Phone className={className} aria-hidden="true" />;
  }
  if (standardKey === 'website') {
    return <Globe className={className} aria-hidden="true" />;
  }
  if (standardKey === 'googleMaps') {
    return <MapPin className={className} aria-hidden="true" />;
  }
  if (standardKey === 'email') {
    return <Mail className={className} aria-hidden="true" />;
  }

  switch (customIcon) {
    case 'menu':
      return <UtensilsCrossed className={className} aria-hidden="true" />;
    case 'calendar':
      return <Calendar className={className} aria-hidden="true" />;
    case 'shopping':
      return <ShoppingBag className={className} aria-hidden="true" />;
    case 'catalog':
      return <BookOpen className={className} aria-hidden="true" />;
    case 'payment':
      return <CreditCard className={className} aria-hidden="true" />;
    case 'location':
      return <MapPin className={className} aria-hidden="true" />;
    case 'message':
      return <MessageSquare className={className} aria-hidden="true" />;
    case 'link':
    default:
      return <Link2 className={className} aria-hidden="true" />;
  }
}

export function getConnectIconTone(standardKey?: StandardConnectKey): string {
  switch (standardKey) {
    case 'whatsapp':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200/80';
    case 'instagram':
      return 'bg-pink-50 text-pink-700 border-pink-200/80';
    case 'facebook':
      return 'bg-blue-50 text-blue-700 border-blue-200/80';
    case 'youtube':
      return 'bg-red-50 text-red-700 border-red-200/80';
    case 'phone':
      return 'bg-[#3553B8]/10 text-[#3553B8] border-[#629ACD]/35';
    case 'googleMaps':
      return 'bg-[#90DEC7]/30 text-[#101827] border-[#90DEC7]/80';
    case 'email':
      return 'bg-[#EFF2F1] text-[#3553B8] border-[#629ACD]/30';
    case 'website':
    default:
      return 'bg-[#3553B8]/10 text-[#101827] border-[#629ACD]/30';
  }
}

interface ConnectWithUsSectionProps {
  businessName: string;
  connectLinks?: ConnectLinksConfig;
  language?: SupportedLanguage;
  preview?: boolean;
  className?: string;
}

export function ConnectWithUsSection({
  businessName,
  connectLinks,
  language = 'en',
  preview = false,
  className = '',
}: ConnectWithUsSectionProps) {
  const activeLinks: ActiveCustomerConnectLink[] = getActiveCustomerConnectLinks(connectLinks);

  // Strict mandatory rule: if zero links are enabled and configured, hide the entire section.
  if (activeLinks.length === 0) {
    if (!preview) return null;
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-[#F5F7FA] px-4 py-5 text-center space-y-1">
        <p className="text-xs font-semibold text-[#101827]">
          Connect With Us section is currently hidden
        </p>
        <p className="text-xs text-[#4C586B]">
          Enable at least one link with a valid destination above to display this section on the
          customer review page.
        </p>
      </div>
    );
  }

  const heading = language === 'hi' ? 'हमसे जुड़ें' : 'Connect With Us';
  const subtitle =
    language === 'hi'
      ? `${businessName} से सीधे जुड़ें`
      : `Stay connected with ${businessName}`;

  const gridClasses = preview
    ? activeLinks.length === 1
      ? 'grid-cols-1'
      : activeLinks.length === 2
        ? 'grid-cols-1 sm:grid-cols-2'
        : 'grid-cols-2 sm:grid-cols-3'
    : activeLinks.length === 1
      ? 'grid-cols-1'
      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2';

  return (
    <section
      aria-labelledby={preview ? undefined : 'connect-with-us-heading'}
      className={`${
        preview
          ? 'bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3.5'
          : 'bg-white/95 backdrop-blur-xs border border-[#629ACD]/25 rounded-3xl p-5 sm:p-6 shadow-[0_14px_36px_-18px_rgba(53,83,184,0.14)] space-y-4'
      } ${className}`}
    >
      <div className="space-y-0.5">
        <h2
          id={preview ? undefined : 'connect-with-us-heading'}
          className={
            preview
              ? 'text-sm font-bold text-[#101827] tracking-tight'
              : 'text-base font-bold text-[#101827] tracking-tight'
          }
        >
          {heading}
        </h2>
        <p className="text-xs text-[#4C586B]">{subtitle}</p>
      </div>

      <div className={`grid ${gridClasses} gap-2.5`}>
        {activeLinks.map((link) => {
          const displayLabel =
            language === 'hi' && link.labelHi ? link.labelHi : link.label;
          const iconTone = getConnectIconTone(link.standardKey);

          return (
            <a
              key={link.id}
              href={link.href}
              target={link.external ? '_blank' : undefined}
              rel={link.external ? 'noopener noreferrer' : undefined}
              className={`group min-h-[52px] px-3.5 py-2.5 border transition-all flex items-center gap-3 min-w-0 ${
                preview
                  ? 'rounded-xl border-slate-200 bg-[#F5F7FA]/70 hover:bg-white hover:border-[#35C6D9]'
                  : 'rounded-2xl border-[#629ACD]/25 bg-[#EFF2F1]/65 hover:bg-white hover:border-[#3553B8] hover:shadow-xs'
              }`}
            >
              <span
                className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 transition-transform group-hover:scale-[1.04] ${iconTone}`}
              >
                <ConnectLinkIcon
                  standardKey={link.standardKey}
                  customIcon={link.customIcon}
                  className="w-4 h-4"
                />
              </span>
              <span
                className={`text-xs sm:text-sm font-semibold text-[#101827] transition-colors truncate flex-1 ${
                  preview ? 'group-hover:text-[#0E8A9B]' : 'group-hover:text-[#3553B8]'
                }`}
              >
                {displayLabel}
              </span>
              <ArrowUpRight
                className={`w-3.5 h-3.5 text-[#8793A5] shrink-0 transition-colors ${
                  preview ? 'group-hover:text-[#0E8A9B]' : 'group-hover:text-[#3553B8]'
                }`}
                aria-hidden="true"
              />
            </a>
          );
        })}
      </div>
    </section>
  );
}
