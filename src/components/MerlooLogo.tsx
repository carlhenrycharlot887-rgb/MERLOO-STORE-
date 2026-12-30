import React from 'react';
import { OFFICIAL_MS_LOGO_PATH } from '../lib/constants';

interface MerlooLogoProps {
  logoUrl?: string;
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
}

/**
 * Renders the exact official MS logo supplied by the owner verbatim.
 * Frames the exact central MS monogram from the original vertical image file
 * cleanly without altering or redrawing its shapes.
 */
export const MerlooLogo: React.FC<MerlooLogoProps> = ({
  logoUrl,
  size = 'md',
  showWordmark = true,
  className = '',
}) => {
  const effectiveSrc = logoUrl && logoUrl.trim().length > 0 ? logoUrl : OFFICIAL_MS_LOGO_PATH;
  const isOfficialPosterFile = effectiveSrc === OFFICIAL_MS_LOGO_PATH;

  const dimClass =
    size === 'sm' ? 'h-9 w-9' : size === 'lg' ? 'h-14 w-14' : 'h-10 w-10';

  return (
    <span className={`inline-flex items-center gap-3 shrink-0 select-none ${className}`}>
      <span
        className={`${dimClass} relative inline-flex items-center justify-center overflow-hidden border border-[#B58ABD]/60 shrink-0 ${
          isOfficialPosterFile ? 'bg-[#F5F5F5]' : 'bg-[#18171D]'
        }`}
      >
        <img
          src={effectiveSrc}
          alt="Logo officiel MS — MERLOO STORE"
          referrerPolicy="no-referrer"
          className={
            isOfficialPosterFile
              ? 'w-full h-full object-cover object-center scale-[2.45]'
              : 'w-full h-full object-contain'
          }
        />
      </span>
      {showWordmark && (
        <span className="font-display text-lg sm:text-xl font-semibold tracking-[0.14em] text-[#F6F4F8] whitespace-nowrap shrink-0">
          MERLOO STORE
        </span>
      )}
    </span>
  );
};
