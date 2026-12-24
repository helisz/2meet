import React from 'react';
import logoColor from '../assets/logo.webp';
import logoBw from '../assets/logo-bw.webp';

interface LogoMarkProps {
  variant?: 'color' | 'bw';
  className?: string;
}

export const LogoMark: React.FC<LogoMarkProps> = ({
  variant = 'color',
  className = 'w-9 h-9',
}) => {
  return (
    <img
      src={variant === 'bw' ? logoBw : logoColor}
      alt=""
      aria-hidden="true"
      className={`block object-cover shrink-0 select-none ${
        variant === 'bw' ? 'rounded-[5px] opacity-80' : 'rounded-[9px] border border-emerald-800/30'
      } ${className}`}
    />
  );
};
