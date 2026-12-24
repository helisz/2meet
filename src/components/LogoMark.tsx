import React from 'react';

interface LogoMarkProps {
  className?: string;
}

/**
 * Custom Retro-Futurism / Technical Blueprint geometric emblem for 2Meet:
 * two intersecting orbital rings meeting at a mustard node with a signal-red corner anchor.
 */
export const LogoMark: React.FC<LogoMarkProps> = ({ className = 'w-8 h-8' }) => {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Square blueprint frame */}
      <rect x="0.75" y="0.75" width="34.5" height="34.5" fill="#007B69" stroke="#1F2D2B" strokeWidth="1.5" />

      {/* Subtle crosshair grid lines */}
      <line x1="18" y1="3" x2="18" y2="33" stroke="#84D2B4" strokeWidth="0.75" strokeOpacity="0.45" />
      <line x1="3" y1="18" x2="33" y2="18" stroke="#84D2B4" strokeWidth="0.75" strokeOpacity="0.45" />

      {/* Diagonal orbital axis */}
      <line x1="6" y1="28" x2="30" y2="8" stroke="#F0BC42" strokeWidth="1" strokeOpacity="0.7" />

      {/* Two intersecting rings ("2 Meet") */}
      <circle cx="14" cy="18" r="7.25" stroke="#F2F1D7" strokeWidth="1.8" />
      <circle cx="22" cy="18" r="7.25" stroke="#84D2B4" strokeWidth="1.8" />

      {/* Intersection meeting node */}
      <rect
        x="15.75"
        y="15.75"
        width="4.5"
        height="4.5"
        transform="rotate(45 18 18)"
        fill="#F0BC42"
        stroke="#1F2D2B"
        strokeWidth="0.9"
      />

      {/* Signal vermilion corner anchor dot */}
      <rect x="28.5" y="4.5" width="3" height="3" fill="#D93829" />
    </svg>
  );
};
