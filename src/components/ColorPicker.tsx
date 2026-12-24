import React from 'react';
import { Check } from 'lucide-react';
import { AVATAR_COLOR_PRESETS } from '../lib/constants';

interface ColorPickerProps {
  value: string;
  onChange: (hex: string) => void;
}

export const ColorPicker: React.FC<ColorPickerProps> = ({ value, onChange }) => {
  const normalized = value.toUpperCase();

  return (
    <div className="grid grid-cols-6 gap-2.5">
      {AVATAR_COLOR_PRESETS.map((preset) => {
        const isSelected = normalized === preset.hex.toUpperCase();
        return (
          <button
            key={preset.hex}
            type="button"
            onClick={() => onChange(preset.hex)}
            title={preset.label}
            aria-label={preset.label}
            className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-150 justify-self-center ${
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
  );
};
