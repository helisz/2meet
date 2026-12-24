import React from 'react';

interface LogoMarkProps {
  className?: string;
}

/**
 * Minimalist 2Meet emblem rendered in Tandem's moulded-plastic tactile style:
 * two overlapping circles meeting at a single shared dot on a bevelled emerald tile.
 */
export const LogoMark: React.FC<LogoMarkProps> = ({ className = 'w-9 h-9' }) => {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-[10px] shrink-0 select-none ${className}`}
      style={{
        background: 'linear-gradient(180deg, #178E67 0%, #0E704F 100%)',
        boxShadow:
          'inset 0 1px 0 rgba(168, 223, 198, 0.65), inset 0 -2px 1px rgba(6, 58, 42, 0.45), 0 0 0 1px #084D37, 0 2px 0 #084D37, 0 6px 12px -6px rgba(8, 77, 55, 0.45)',
      }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-[72%] h-[72%]"
      >
        <circle cx="12.2" cy="16" r="6.4" stroke="#FAFDFB" strokeWidth="2.1" />
        <circle cx="19.8" cy="16" r="6.4" stroke="#A8DFC6" strokeWidth="2.1" />
        <circle cx="16" cy="16" r="2.2" fill="#FAFDFB" />
      </svg>
    </span>
  );
};
