import React from 'react';
import { getInitials } from '../lib/date';

interface UserAvatarProps {
  name: string;
  color: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps['size']>, string> = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-7 h-7 text-[11px]',
  md: 'w-9 h-9 text-xs',
  lg: 'w-12 h-12 text-sm',
};

export const UserAvatar: React.FC<UserAvatarProps> = ({
  name,
  color,
  size = 'md',
  className = '',
}) => {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full font-semibold text-white shrink-0 select-none ring-2 ring-white ${SIZE_CLASSES[size]} ${className}`}
      style={{ backgroundColor: color || '#007B69' }}
      title={name}
      aria-label={name}
    >
      {getInitials(name)}
    </span>
  );
};
