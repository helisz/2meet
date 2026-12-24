import React from 'react';
import { Input } from '@heroui/react';
import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AVATAR_COLOR_PRESETS } from '../lib/constants';

interface ColorPickerProps {
  value: string;
  onChange: (hex: string) => void;
}

export const ColorPicker: React.FC<ColorPickerProps> = ({ value, onChange }) => {
  const { t } = useTranslation();
  const normalized = value.toUpperCase();

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2.5">
        {AVATAR_COLOR_PRESETS.map((preset) => {
          const isSelected = normalized === preset.hex.toUpperCase();
          return (
            <button
              key={preset.hex}
              type="button"
              onClick={() => onChange(preset.hex)}
              title={`${preset.label} (${preset.hex})`}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-150 ${
                isSelected
                  ? 'ring-2 ring-offset-2 ring-ink scale-110'
                  : 'hover:scale-105 opacity-90 hover:opacity-100'
              }`}
              style={{ backgroundColor: preset.hex }}
            >
              {isSelected && <Check className="w-4 h-4 text-white stroke-[2.5]" />}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2.5">
        <input
          type="color"
          value={/^#[0-9A-Fa-f]{6}$/.test(value) ? value : '#107A57'}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="w-9 h-9 rounded-[10px] border border-line bg-surface cursor-pointer p-0.5"
          aria-label={t('auth.customHex')}
        />
        <Input
          size="sm"
          variant="bordered"
          labelPlacement="outside-left"
          value={value}
          onValueChange={(v) => onChange(v.toUpperCase())}
          placeholder="#107A57"
          maxLength={7}
          className="max-w-[140px]"
          classNames={{
            inputWrapper: 'bg-surface border-line hover:border-line-strong rounded-[10px]',
          }}
        />
      </div>
    </div>
  );
};
