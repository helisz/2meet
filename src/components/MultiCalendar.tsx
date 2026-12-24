import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { getTodayHK, toDateKey } from '../lib/date';

interface MultiCalendarProps {
  selectedDates: string[];
  onChange: (dates: string[]) => void;
}

export const MultiCalendar: React.FC<MultiCalendarProps> = ({
  selectedDates,
  onChange,
}) => {
  const { t, i18n } = useTranslation();
  const todayHK = useMemo(() => getTodayHK(), []);
  const [todayY, todayM] = todayHK.split('-').map(Number);

  const [viewYear, setViewYear] = useState(todayY);
  const [viewMonth, setViewMonth] = useState(todayM - 1); // 0-indexed

  const selectedSet = useMemo(() => new Set(selectedDates), [selectedDates]);
  const weekdays = t('create.weekdaysShort', { returnObjects: true }) as string[];

  const monthLabel = useMemo(() => {
    const dt = new Date(Date.UTC(viewYear, viewMonth, 15));
    const locale =
      i18n.language === 'zh-TW' ? 'zh-HK' : i18n.language === 'zh-CN' ? 'zh-CN' : 'en-US';
    return new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: 'long',
      timeZone: 'UTC',
    }).format(dt);
  }, [viewYear, viewMonth, i18n.language]);

  const cells = useMemo(() => {
    const firstDay = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
    const result: Array<{ key: string | null; day: number | null; isPast: boolean; isToday: boolean }> = [];

    for (let i = 0; i < firstDay; i++) {
      result.push({ key: null, day: null, isPast: false, isToday: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const key = toDateKey(viewYear, viewMonth, d);
      result.push({
        key,
        day: d,
        isPast: key < todayHK,
        isToday: key === todayHK,
      });
    }
    return result;
  }, [viewYear, viewMonth, todayHK]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const toggleDate = (key: string) => {
    const next = new Set(selectedSet);
    if (next.has(key)) {
      next.delete(key);
    } else {
      next.add(key);
    }
    onChange(Array.from(next).sort());
  };

  const canGoPrev = viewYear > todayY || (viewYear === todayY && viewMonth > todayM - 1);

  return (
    <div className="bg-surface border border-line rounded-[10px] p-4 sm:p-5 select-none">
      {/* Month header */}
      <div className="flex items-center justify-between mb-4">
        <button
          type="button"
          onClick={prevMonth}
          disabled={!canGoPrev}
          className="p-2 rounded-[10px] border border-line hover:bg-subtle disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
          aria-label="Previous month"
        >
          <ChevronLeft className="w-4 h-4 text-ink-secondary" />
        </button>

        <span className="font-medium text-ink text-base">{monthLabel}</span>

        <button
          type="button"
          onClick={nextMonth}
          className="p-2 rounded-[10px] border border-line hover:bg-subtle transition-colors"
          aria-label="Next month"
        >
          <ChevronRight className="w-4 h-4 text-ink-secondary" />
        </button>
      </div>

      {/* Weekdays */}
      <div className="grid grid-cols-7 gap-1 mb-2 text-center">
        {weekdays.map((wd, idx) => (
          <div key={idx} className="text-xs font-medium text-ink-muted py-1">
            {wd}
          </div>
        ))}
      </div>

      {/* Days */}
      <div className="grid grid-cols-7 gap-1.5">
        {cells.map((cell, idx) => {
          if (!cell.key || !cell.day) {
            return <div key={`empty-${idx}`} className="h-10" />;
          }
          const isSelected = selectedSet.has(cell.key);
          return (
            <button
              key={cell.key}
              type="button"
              disabled={cell.isPast}
              onClick={() => toggleDate(cell.key!)}
              className={`h-10 rounded-[10px] text-sm font-medium transition-all duration-150 relative flex items-center justify-center ${
                cell.isPast
                  ? 'text-ink-muted/35 cursor-not-allowed bg-transparent'
                  : isSelected
                    ? 'bg-emerald-500 text-white shadow-none hover:bg-emerald-600'
                    : 'text-ink hover:bg-subtle border border-transparent hover:border-line'
              }`}
            >
              {cell.day}
              {cell.isToday && !isSelected && (
                <span className="absolute bottom-1 w-1 h-1 rounded-full bg-emerald-500" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
