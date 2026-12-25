/** Decorative SVGs (no text, hidden from assistive tech). */
export function HeroIllustration({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 360 260" className={className} aria-hidden fill="none">
      <rect x="24" y="30" width="190" height="84" rx="18" fill="white" fillOpacity="0.16" />
      <rect x="44" y="52" width="110" height="9" rx="4.5" fill="white" fillOpacity="0.85" />
      <rect x="44" y="72" width="150" height="9" rx="4.5" fill="white" fillOpacity="0.5" />
      <rect x="44" y="92" width="80" height="9" rx="4.5" fill="white" fillOpacity="0.5" />
      <path d="M52 114 L44 134 L76 114 Z" fill="white" fillOpacity="0.16" />
      <rect x="150" y="136" width="186" height="84" rx="18" fill="white" fillOpacity="0.26" />
      <rect x="170" y="158" width="120" height="9" rx="4.5" fill="white" />
      <rect x="170" y="178" width="146" height="9" rx="4.5" fill="white" fillOpacity="0.6" />
      <rect x="170" y="198" width="70" height="9" rx="4.5" fill="white" fillOpacity="0.6" />
      <path d="M312 220 L322 240 L290 220 Z" fill="white" fillOpacity="0.26" />
      <g transform="translate(262 40)">
        <rect width="74" height="74" rx="16" fill="white" fillOpacity="0.2" />
        <rect x="14" y="40" width="10" height="20" rx="3" fill="white" />
        <rect x="32" y="26" width="10" height="34" rx="3" fill="white" fillOpacity="0.85" />
        <rect x="50" y="14" width="10" height="46" rx="3" fill="white" fillOpacity="0.7" />
      </g>
      <circle cx="30" cy="190" r="22" fill="white" fillOpacity="0.12" />
      <circle cx="110" cy="236" r="9" fill="white" fillOpacity="0.2" />
    </svg>
  );
}

export function EmptyIllustration({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 120" className={className} aria-hidden fill="none">
      <ellipse cx="80" cy="104" rx="52" ry="8" fill="var(--color-line)" />
      <rect x="34" y="22" width="92" height="70" rx="12" fill="var(--color-brand-50)" stroke="var(--color-brand-100)" strokeWidth="2" />
      <rect x="46" y="38" width="48" height="7" rx="3.5" fill="var(--color-brand-500)" fillOpacity="0.7" />
      <rect x="46" y="54" width="68" height="7" rx="3.5" fill="var(--color-brand-100)" />
      <rect x="46" y="68" width="40" height="7" rx="3.5" fill="var(--color-brand-100)" />
      <circle cx="122" cy="26" r="14" fill="var(--color-accent)" />
      <path d="M116 26 l5 5 l8 -10" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
