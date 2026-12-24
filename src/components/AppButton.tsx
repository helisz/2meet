import React from 'react';
import { Button, type ButtonProps } from '@heroui/react';

export type AppButtonIntent = 'primary' | 'secondary' | 'danger' | 'ghost';
export type AppButtonSize = 'sm' | 'md' | 'lg';

export interface AppButtonProps extends Omit<ButtonProps, 'color' | 'variant' | 'size'> {
  intent?: AppButtonIntent;
  size?: AppButtonSize;
}

const INTENT_CONFIG: Record<
  AppButtonIntent,
  {
    color: ButtonProps['color'];
    variant: ButtonProps['variant'];
    className: string;
  }
> = {
  primary: {
    color: 'primary',
    variant: 'solid',
    className:
      'bg-emerald-500 data-[hover=true]:bg-emerald-600 text-[#FAFDFB] border border-emerald-700 font-medium shadow-none',
  },
  secondary: {
    color: 'default',
    variant: 'bordered',
    className:
      'bg-surface data-[hover=true]:bg-subtle text-ink border border-line-btn data-[hover=true]:border-line-btn-hover font-medium shadow-none',
  },
  danger: {
    color: 'danger',
    variant: 'solid',
    className:
      'bg-signal data-[hover=true]:bg-signal-600 text-[#FAFDFB] border border-signal-700 font-medium shadow-none',
  },
  ghost: {
    color: 'default',
    variant: 'light',
    className:
      'bg-transparent data-[hover=true]:bg-subtle text-emerald-600 font-medium shadow-none',
  },
};

const SIZE_CLASSES: Record<AppButtonSize, string> = {
  sm: 'h-8 min-h-8 px-3 text-xs rounded-[8px]',
  md: 'h-9 min-h-9 px-4 text-sm rounded-[10px]',
  lg: 'h-11 min-h-11 px-5 text-sm rounded-[10px]',
};

/**
 * Unified flat semantic button component for 2Meet.
 * Centralizes all button colors, borders, radii, and sizes across the app.
 */
export const AppButton = React.forwardRef<HTMLButtonElement, AppButtonProps>(
  ({ intent = 'secondary', size = 'md', className = '', ...rest }, ref) => {
    const cfg = INTENT_CONFIG[intent];
    return (
      <Button
        ref={ref}
        color={cfg.color}
        variant={cfg.variant}
        disableRipple
        className={`${cfg.className} ${SIZE_CLASSES[size]} ${className}`.trim()}
        {...rest}
      />
    );
  }
);

AppButton.displayName = 'AppButton';
