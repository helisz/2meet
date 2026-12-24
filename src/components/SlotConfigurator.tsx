import React, { useState } from 'react';
import { Button, Chip, Select, SelectItem, addToast } from '@heroui/react';
import { AlertTriangle, ChevronDown, ChevronUp, Copy, Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { QUICK_SLOT_TEMPLATES } from '../lib/constants';
import {
  buildTimeOptionsPreserving,
  findOverlappingIndices,
  formatDateWithWeekday,
  timeToMinutes,
} from '../lib/date';

export interface TimeRangeDraft {
  id: string;
  start_time: string;
  end_time: string;
}

interface SlotConfiguratorProps {
  dates: string[];
  slotsByDate: Record<string, TimeRangeDraft[]>;
  granularity: 15 | 30;
  onGranularityChange: (g: 15 | 30) => void;
  onChangeSlotsByDate: (next: Record<string, TimeRangeDraft[]>) => void;
  showCopyAll?: boolean;
}

export function createDraftRange(start_time = '14:00', end_time = '16:00'): TimeRangeDraft {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    start_time,
    end_time,
  };
}

function sortRanges(ranges: TimeRangeDraft[]): TimeRangeDraft[] {
  return [...ranges].sort((a, b) => {
    const startDiff = timeToMinutes(a.start_time) - timeToMinutes(b.start_time);
    if (startDiff !== 0) return startDiff;
    return timeToMinutes(a.end_time) - timeToMinutes(b.end_time);
  });
}

export const SlotConfigurator: React.FC<SlotConfiguratorProps> = ({
  dates,
  slotsByDate,
  granularity,
  onGranularityChange,
  onChangeSlotsByDate,
  showCopyAll = true,
}) => {
  const { t, i18n } = useTranslation();
  const [collapsedDates, setCollapsedDates] = useState<Set<string>>(new Set());

  const toggleCollapse = (date: string) => {
    setCollapsedDates((prev) => {
      const next = new Set(prev);
      if (next.has(date)) next.delete(date);
      else next.add(date);
      return next;
    });
  };

  const updateDateRanges = (date: string, ranges: TimeRangeDraft[]) => {
    onChangeSlotsByDate({
      ...slotsByDate,
      [date]: sortRanges(ranges),
    });
  };

  const handleAddRange = (date: string, start = '10:00', end = '11:00') => {
    const existing = slotsByDate[date] || [];
    updateDateRanges(date, [...existing, createDraftRange(start, end)]);
  };

  const handleRemoveRange = (date: string, id: string) => {
    const existing = slotsByDate[date] || [];
    updateDateRanges(
      date,
      existing.filter((r) => r.id !== id)
    );
  };

  const handleUpdateRange = (
    date: string,
    id: string,
    field: 'start_time' | 'end_time',
    val: string
  ) => {
    if (!val) return;
    const existing = slotsByDate[date] || [];
    const next = existing.map((r) => (r.id === id ? { ...r, [field]: val } : r));
    updateDateRanges(date, next);
  };

  const handleCopyToAll = (sourceDate: string) => {
    const sourceRanges = slotsByDate[sourceDate] || [];
    const next: Record<string, TimeRangeDraft[]> = { ...slotsByDate };
    for (const d of dates) {
      next[d] = sortRanges(
        sourceRanges.map((r) => createDraftRange(r.start_time, r.end_time))
      );
    }
    onChangeSlotsByDate(next);
    addToast({
      title: t('create.copiedToAllToast', { date: sourceDate }),
      color: 'success',
    });
  };

  return (
    <div className="space-y-5">
      {/* Granularity switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-subtle/70 border border-line rounded-none px-4 py-3">
        <div>
          <span className="text-sm font-medium text-ink">{t('create.granularity')}</span>
          <p className="text-xs text-ink-muted mt-0.5">{t('create.granularityNote')}</p>
        </div>
        <div className="inline-flex rounded-none bg-surface border border-line p-1 self-start sm:self-auto">
          {([30, 15] as const).map((step) => (
            <button
              key={step}
              type="button"
              onClick={() => onGranularityChange(step)}
              className={`px-3 py-1.5 rounded-none text-xs font-medium transition-all ${
                granularity === step
                  ? 'bg-emerald-500 text-white shadow-none'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              {step === 30 ? t('create.granularity30') : t('create.granularity15')}
            </button>
          ))}
        </div>
      </div>

      {/* Date cards grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {dates.map((date) => {
          const ranges = slotsByDate[date] || [];
          const overlaps = findOverlappingIndices(ranges);
          const isCollapsed = collapsedDates.has(date);
          const formatted = formatDateWithWeekday(date, i18n.language);

          // Preserve any existing :15/:45 values when switching back to 30m
          const preserveValues = ranges.flatMap((r) => [r.start_time, r.end_time]);
          const timeOptions = buildTimeOptionsPreserving(granularity, preserveValues);

          return (
            <div
              key={date}
              className="bg-surface border border-line rounded-none overflow-hidden shadow-none flex flex-col"
            >
              {/* Card header */}
              <div className="px-4 py-3 bg-subtle/50 border-b border-line/70 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => toggleCollapse(date)}
                  className="flex items-center gap-2 text-left min-w-0"
                >
                  <span className="font-medium text-ink truncate">{formatted.full}</span>
                  <span className="text-xs text-ink-muted bg-surface border border-line px-1.5 py-0.5 rounded-none">
                    {ranges.length}
                  </span>
                  <span className="md:hidden text-ink-muted">
                    {isCollapsed ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronUp className="w-4 h-4" />
                    )}
                  </span>
                </button>

                {showCopyAll && dates.length > 1 && ranges.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleCopyToAll(date)}
                    className="text-xs font-medium text-emerald-600 hover:text-emerald-700 inline-flex items-center gap-1 shrink-0 px-2 py-1 rounded-none hover:bg-emerald-50 transition-colors"
                  >
                    <Copy className="w-3 h-3" />
                    <span className="hidden sm:inline">{t('create.copyToAllDates')}</span>
                  </button>
                )}
              </div>

              {/* Card body */}
              <div className={`p-4 space-y-3 flex-1 ${isCollapsed ? 'hidden md:block' : 'block'}`}>
                {/* Quick template chips */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-ink-muted mr-1">
                    {t('create.quickTemplates')}:
                  </span>
                  {QUICK_SLOT_TEMPLATES.map((tpl) => (
                    <button
                      key={`${tpl.start_time}-${tpl.end_time}`}
                      type="button"
                      onClick={() => handleAddRange(date, tpl.start_time, tpl.end_time)}
                      className="text-[11px] font-medium px-2 py-1 rounded-none bg-subtle hover:bg-emerald-50 text-ink-secondary hover:text-emerald-700 border border-line transition-colors"
                    >
                      +{tpl.start_time}-{tpl.end_time}
                    </button>
                  ))}
                </div>

                {/* Slot rows */}
                <div className="space-y-2.5">
                  {ranges.map((range, idx) => {
                    const isInvalid =
                      timeToMinutes(range.end_time) <= timeToMinutes(range.start_time);
                    const hasOverlap = overlaps.has(idx);

                    return (
                      <div key={range.id} className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Select
                            aria-label="Start time"
                            size="sm"
                            variant="bordered"
                            selectedKeys={new Set([range.start_time])}
                            onSelectionChange={(keys) => {
                              const val = Array.from(keys)[0] as string;
                              handleUpdateRange(date, range.id, 'start_time', val);
                            }}
                            className="flex-1 min-w-0"
                            classNames={{
                              trigger: 'bg-surface border-line rounded-none h-9 min-h-9',
                            }}
                          >
                            {timeOptions.map((opt) => (
                              <SelectItem key={opt}>{opt}</SelectItem>
                            ))}
                          </Select>

                          <span className="text-ink-muted text-sm shrink-0">–</span>

                          <Select
                            aria-label="End time"
                            size="sm"
                            variant="bordered"
                            selectedKeys={new Set([range.end_time])}
                            onSelectionChange={(keys) => {
                              const val = Array.from(keys)[0] as string;
                              handleUpdateRange(date, range.id, 'end_time', val);
                            }}
                            className="flex-1 min-w-0"
                            classNames={{
                              trigger: `bg-surface rounded-none h-9 min-h-9 ${
                                isInvalid ? 'border-danger' : 'border-line'
                              }`,
                            }}
                          >
                            {timeOptions.map((opt) => (
                              <SelectItem key={opt}>{opt}</SelectItem>
                            ))}
                          </Select>

                          <button
                            type="button"
                            onClick={() => handleRemoveRange(date, range.id)}
                            className="p-2 rounded-none text-ink-muted hover:text-danger hover:bg-danger/10 transition-colors shrink-0"
                            aria-label={t('create.removeSlot')}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        {isInvalid && (
                          <p className="text-[11px] text-danger pl-1">
                            {t('create.invalidRange')}
                          </p>
                        )}
                        {!isInvalid && hasOverlap && (
                          <div className="pl-1">
                            <Chip
                              size="sm"
                              variant="flat"
                              className="bg-mustard-100 text-mustard-700 h-5 text-[11px]"
                              startContent={<AlertTriangle className="w-3 h-3 ml-1" />}
                            >
                              {t('create.overlapBadge')}
                            </Chip>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Add button */}
                <Button
                  size="sm"
                  variant="bordered"
                  onPress={() => handleAddRange(date, '09:30', '12:00')}
                  startContent={<Plus className="w-3.5 h-3.5" />}
                  className="w-full rounded-none border-dashed border-line-strong text-ink-secondary hover:text-ink hover:bg-subtle/50 h-9"
                >
                  {t('create.addSlot')}
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
