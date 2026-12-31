interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, { text: string; icon: string; gap: string }> = {
  sm: { text: 'text-[17px] tracking-[0.14em]', icon: 'h-[14px]', gap: 'mx-[1px]' },
  md: { text: 'text-[22px] tracking-[0.16em]', icon: 'h-[18px]', gap: 'mx-[2px]' },
  lg: { text: 'text-[34px] tracking-[0.18em]', icon: 'h-[28px]', gap: 'mx-[3px]' },
  xl: { text: 'text-[46px] sm:text-[56px] tracking-[0.18em]', icon: 'h-[36px] sm:h-[44px]', gap: 'mx-[4px]' },
};

/**
 * Pure typographic uppercase DOM[icon]DIT logo:
 * - Thin uppercase Outfit text IS the logo (no separate outer icon badge).
 * - DOM in pure white, cropped Dompic icon replacing the letter E in electric blue, DIT in electric blue.
 */
export function BrandLogo({ size = 'md', className = '' }: BrandLogoProps) {
  const s = SIZE_CLASSES[size];
  return (
    <span
      className={`font-[family-name:var(--font-logo)] ${s.text} font-light uppercase leading-none inline-flex items-center select-none ${className}`}
      aria-label="DOMEDIT"
    >
      <span className="text-white">DOM</span>
      <img
        src="./assets/aistudio/domedit-e-blue.png"
        alt="E"
        draggable={false}
        className={`${s.icon} w-auto object-contain inline-block shrink-0 ${s.gap} -translate-y-[0.5px]`}
      />
      <span className="text-[#00A8FF]">DIT</span>
    </span>
  );
}
