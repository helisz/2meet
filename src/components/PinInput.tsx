import React, { useRef } from 'react';

interface PinInputProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  ariaLabel?: string;
}

/**
 * 4-digit connected OTP-style masked PIN input.
 * Avoids native password autofill interference while rendering masked dots.
 */
export const PinInput: React.FC<PinInputProps> = ({
  id,
  value,
  onChange,
  ariaLabel = '4-digit PIN',
}) => {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 4 }, (_, i) => value[i] ?? '');

  const setDigitAt = (index: number, digit: string) => {
    const next = [...digits];
    next[index] = digit;
    onChange(next.join('').slice(0, 4));
  };

  const focusIndex = (index: number) => {
    const target = inputRefs.current[Math.max(0, Math.min(3, index))];
    if (target) {
      target.focus();
      target.select();
    }
  };

  const handleChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      setDigitAt(index, '');
      return;
    }

    if (cleaned.length > 1) {
      // Handle pasting or rapid multi-digit input
      const next = [...digits];
      for (let offset = 0; offset < cleaned.length && index + offset < 4; offset++) {
        next[index + offset] = cleaned[offset];
      }
      onChange(next.join('').slice(0, 4));
      focusIndex(Math.min(3, index + cleaned.length));
      return;
    }

    setDigitAt(index, cleaned[0]);
    if (index < 3) {
      focusIndex(index + 1);
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (digits[index]) {
        e.preventDefault();
        setDigitAt(index, '');
      } else if (index > 0) {
        e.preventDefault();
        setDigitAt(index - 1, '');
        focusIndex(index - 1);
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      focusIndex(index - 1);
    } else if (e.key === 'ArrowRight' && index < 3) {
      e.preventDefault();
      focusIndex(index + 1);
    }
  };

  const handlePaste = (index: number, e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '');
    if (!pasted) return;
    e.preventDefault();
    const next = [...digits];
    for (let offset = 0; offset < pasted.length && index + offset < 4; offset++) {
      next[index + offset] = pasted[offset];
    }
    onChange(next.join('').slice(0, 4));
    focusIndex(Math.min(3, index + pasted.length));
  };

  return (
    <div
      className="inline-flex w-full rounded-[10px] border border-line bg-surface overflow-hidden focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/20 transition-all"
      role="group"
      aria-label={ariaLabel}
    >
      {digits.map((digit, idx) => (
        <div
          key={idx}
          className={`relative flex-1 h-12 ${
            idx > 0 ? 'border-l border-line' : ''
          }`}
        >
          <input
            ref={(el) => {
              inputRefs.current[idx] = el;
            }}
            id={idx === 0 ? id : undefined}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={4}
            autoComplete="one-time-code"
            aria-label={`${ariaLabel} ${idx + 1}`}
            value={digit}
            onChange={(e) => handleChange(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            onPaste={(e) => handlePaste(idx, e)}
            onFocus={(e) => e.currentTarget.select()}
            className="w-full h-full bg-transparent text-center text-transparent caret-emerald-600 focus:bg-emerald-50/40 focus:outline-none transition-colors"
          />
          {/* Masked dot overlay */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            {digit ? (
              <span className="w-2.5 h-2.5 rounded-full bg-ink transition-transform scale-100" />
            ) : (
              <span className="w-1.5 h-1.5 rounded-full bg-line-strong/60" />
            )}
          </span>
        </div>
      ))}
    </div>
  );
};
