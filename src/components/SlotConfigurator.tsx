import React, { useMemo, useState } from 'react';
import {
  Chip,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Select,
  SelectItem,
  Tooltip,
  addToast,
} from '@heroui/react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Copy,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { QUICK_SLOT_TEMPLATES } from '../lib/constants';
import {
  buildTimeOptionsPreserving,
  findOverlappingIndices,
  formatDateWithWeekday,
  timeToMinutes,
} from '../lib/date';
import { AppButton } from './AppButton';

export interface TimeRangeDraft {
  id: string;
  start_time: string;
  end_time: string;
}

const DURATION_OPTIONS = [30, 45, 60, 90, 120] as const;

interface SlotConfiguratorProps {
  dates: string[];
  slotsByDate: Record<string, TimeRangeDraft[]>;
  granularity: 15 | 30;
  onGranularityChange: (g: 15 | 30) => void;
  onChangeSlotsByDate: (next: Record<string, TimeRangeDraft[]>) => void;
  workingDays?: number[];
  onRemoveDate?: (date: string) => void;
  showCopyAll?: boolean;
}

export function createDraftRange(start_time = '14:00', end_time = '16:00'): TimeRangeDraft {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    start_time,
    end_time,
  };
}

function minutesToTime(mins: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, mins));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function getWeekdayIndex(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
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
  workingDays = [1, 2, 3, 4, 5],
  onRemoveDate,
  showCopyAll = true,
}) => {
  const { t, i18n } = useTranslation();
  const [collapsedDates, setCollapsedDates] = useState<Set<string>>(new Set());

  const [durationMinutes, setDurationMinutes] = useState<number>(60);
  const [dailyStart, setDailyStart] = useState('09:00');
  const [dailyEnd, setDailyEnd] = useState('18:00');
  const [copyConfirmDate, setCopyConfirmDate] = useState<string | null>(null);
  const [applyDurationConfirmOpen, setApplyDurationConfirmOpen] = useState(false);

  const fullTimeOptions = useMemo(() => buildTimeOptionsPreserving(30, []), []);

  const totalSlotCount = useMemo(
    () => dates.reduce((sum, d) => sum + (slotsByDate[d]?.length || 0), 0),
    [dates, slotsByDate]
  );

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

  const handleAddRange = (date: string, customStart?: string, customEnd?: string) => {
    const existing = slotsByDate[date] || [];
    if (customStart && customEnd) {
      updateDateRanges(date, [...existing, createDraftRange(customStart, customEnd)]);
      return;
    }

    const startMins = timeToMinutes(dailyStart);
    const endLimitMins = timeToMinutes(dailyEnd);
    const effectiveEndMins = Math.min(
      startMins + durationMinutes,
      Math.max(endLimitMins, startMins + granularity)
    );
    updateDateRanges(date, [
      ...existing,
      createDraftRange(
        minutesToTime(startMins),
        minutesToTime(Math.min(effectiveEndMins, 23 * 60 + 45))
      ),
    ]);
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
    const next = existing.map((r) => {
      if (r.id !== id) return r;
      if (field === 'start_time') {
        const newEndMins = Math.min(timeToMinutes(val) + durationMinutes, 23 * 60 + 45);
        return { ...r, start_time: val, end_time: minutesToTime(newEndMins) };
      }
      return { ...r, [field]: val };
    });
    updateDateRanges(date, next);
  };

  const handleConfirmCopyToAll = () => {
    if (!copyConfirmDate) return;
    const sourceRanges = slotsByDate[copyConfirmDate] || [];
    const next: Record<string, TimeRangeDraft[]> = { ...slotsByDate };
    for (const d of dates) {
      next[d] = sortRanges(
        sourceRanges.map((r) => createDraftRange(r.start_time, r.end_time))
      );
    }
    onChangeSlotsByDate(next);
    addToast({
      title: t('create.copiedToAllToast', { date: copyConfirmDate }),
      color: 'success',
    });
    setCopyConfirmDate(null);
  };

  const handleConfirmApplyDurationAll = () => {
    const next: Record<string, TimeRangeDraft[]> = { ...slotsByDate };
    for (const d of dates) {
      const existing = slotsByDate[d] || [];
      next[d] = sortRanges(
        existing.map((r) => {
          const newEndMins = Math.min(
            timeToMinutes(r.start_time) + durationMinutes,
            23 * 60 + 45
          );
          return { ...r, end_time: minutesToTime(newEndMins) };
        })
      );
    }
    onChangeSlotsByDate(next);
    addToast({
      title: t('create.appliedDurationAllToast', { min: durationMinutes }),
      color: 'success',
    });
    setApplyDurationConfirmOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* Unified 3-column Settings Bar: Time Granularity | Duration | Daily Time Range */}
      <div className="warm-card grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-line overflow-hidden">
        {/* Col 1: Time granularity */}
        <div className="p-4 space-y-2">
          <label className="block text-xs font-semibold text-ink-secondary">
            {t('create.granularity')}
          </label>
          <div className="grid grid-cols-2 rounded-[8px] overflow-hidden bg-subtle/80 border border-line-btn p-0.5 h-9">
            {([30, 15] as const).map((step) => (
              <button
                key={step}
                type="button"
                onClick={() => onGranularityChange(step)}
                className={`rounded-[6px] text-xs font-mono font-medium transition-colors ${
                  granularity === step
                    ? 'bg-emerald-500 text-[#FAFDFB]'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {step === 30 ? t('create.granularity30') : t('create.granularity15')}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-ink-muted leading-snug">
            {t('create.granularityNote')}
          </p>
        </div>

        {/* Col 2: Duration + Apply all */}
        <div className="p-4 space-y-2">
          <label className="block text-xs font-semibold text-ink-secondary">
            {t('create.duration')}
          </label>
          <div className="flex items-center gap-2">
            <Select
              aria-label={t('create.duration')}
              size="sm"
              variant="bordered"
              selectedKeys={new Set([String(durationMinutes)])}
              onSelectionChange={(keys) => {
                const val = Number(Array.from(keys)[0]);
                if (!Number.isNaN(val) && val > 0) setDurationMinutes(val);
              }}
              className="flex-1 min-w-0"
              classNames={{
                trigger:
                  'bg-surface border border-line-btn hover:border-line-btn-hover rounded-[8px] h-9 min-h-9 shadow-none',
                value: 'font-mono text-xs',
              }}
            >
              {DURATION_OPTIONS.map((mins) => (
                <SelectItem key={String(mins)}>
                  {t('create.durationOption', { min: mins })}
                </SelectItem>
              ))}
            </Select>
            <AppButton
              intent="secondary"
              size="sm"
              isDisabled={totalSlotCount === 0}
              onPress={() => setApplyDurationConfirmOpen(true)}
              className="h-9 px-2.5 text-xs shrink-0 whitespace-nowrap"
            >
              {t('create.applyDurationAll')}
            </AppButton>
          </div>
        </div>

        {/* Col 3: Daily time range */}
        <div className="p-4 space-y-2">
          <label className="block text-xs font-semibold text-ink-secondary">
            {t('create.dailyRange')}
          </label>
          <div className="flex items-center gap-2">
            <Select
              aria-label="Daily start"
              size="sm"
              variant="bordered"
              selectedKeys={new Set([dailyStart])}
              onSelectionChange={(keys) => {
                const val = Array.from(keys)[0] as string;
                if (val) setDailyStart(val);
              }}
              className="flex-1 min-w-0"
              classNames={{
                trigger:
                  'bg-surface border border-line-btn hover:border-line-btn-hover rounded-[8px] h-9 min-h-9 shadow-none',
                value: 'font-mono text-xs',
              }}
            >
              {fullTimeOptions.map((opt) => (
                <SelectItem key={opt}>{opt}</SelectItem>
              ))}
            </Select>
            <span className="text-ink-muted font-mono text-xs shrink-0">–</span>
            <Select
              aria-label="Daily end"
              size="sm"
              variant="bordered"
              selectedKeys={new Set([dailyEnd])}
              onSelectionChange={(keys) => {
                const val = Array.from(keys)[0] as string;
                if (val) setDailyEnd(val);
              }}
              className="flex-1 min-w-0"
              classNames={{
                trigger:
                  'bg-surface border border-line-btn hover:border-line-btn-hover rounded-[8px] h-9 min-h-9 shadow-none',
                value: 'font-mono text-xs',
              }}
            >
              {fullTimeOptions.map((opt) => (
                <SelectItem key={opt}>{opt}</SelectItem>
              ))}
            </Select>
          </div>
        </div>
      </div>

      {/* Empty state if all dates were deleted */}
      {dates.length === 0 ? (
        <div className="warm-card py-12 px-6 text-center text-sm text-ink-muted">
          {t('create.noDatesLeft')}
        </div>
      ) : (
        /* Date cards grid */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {dates.map((date) => {
            const ranges = slotsByDate[date] || [];
            const overlaps = findOverlappingIndices(ranges);
            const isCollapsed = collapsedDates.has(date);
            const formatted = formatDateWithWeekday(date, i18n.language);
            const isOffDay = !workingDays.includes(getWeekdayIndex(date));

            const preserveValues = ranges.flatMap((r) => [r.start_time, r.end_time]);
            const rangeMin = timeToMinutes(dailyStart);
            const rangeMax = timeToMinutes(dailyEnd);
            const timeOptions = buildTimeOptionsPreserving(granularity, preserveValues).filter(
              (opt) => {
                if (preserveValues.includes(opt)) return true;
                const mins = timeToMinutes(opt);
                return mins >= rangeMin && mins <= rangeMax;
              }
            );

            return (
              <div
                key={date}
                className={`warm-card overflow-hidden flex flex-col ${
                  isOffDay ? 'bg-subtle/40' : ''
                }`}
              >
                {/* Card header */}
                <div className="px-4 py-2.5 bg-subtle/60 border-b border-line flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => toggleCollapse(date)}
                    className="flex items-center gap-2 text-left min-w-0"
                  >
                    <span className="font-mono text-sm font-medium text-ink truncate">
                      {formatted.full}
                    </span>
                    <span className="font-mono text-[11px] text-ink-muted bg-surface border border-line px-1.5 py-0.5 rounded-[6px]">
                      {ranges.length}
                    </span>
                    {isOffDay && (
                      <Chip
                        size="sm"
                        variant="flat"
                        className="bg-mustard-100 text-mustard-700 border border-mustard-600/30 h-5 text-[10px]"
                      >
                        {t('create.offDayBadge')}
                      </Chip>
                    )}
                    <span className="md:hidden text-ink-muted">
                      {isCollapsed ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronUp className="w-4 h-4" />
                      )}
                    </span>
                  </button>

                  {/* Right header actions: Copy (icon + tooltip + confirm modal) & Remove date */}
                  <div className="flex items-center gap-1 shrink-0">
                    {showCopyAll && dates.length > 1 && ranges.length > 0 && (
                      <Tooltip content={t('create.copyToAllDates')} delay={150}>
                        <button
                          type="button"
                          onClick={() => setCopyConfirmDate(date)}
                          aria-label={t('create.copyToAllDates')}
                          className="p-1.5 rounded-[8px] text-emerald-600 hover:text-white hover:bg-emerald-500 border border-transparent hover:border-emerald-700 transition-colors"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </Tooltip>
                    )}

                    {onRemoveDate && (
                      <Tooltip content={t('create.removeDate')} delay={150}>
                        <button
                          type="button"
                          onClick={() => onRemoveDate(date)}
                          aria-label={t('create.removeDate')}
                          className="p-1.5 rounded-[8px] text-ink-muted hover:text-signal hover:bg-signal-50 border border-transparent hover:border-signal/50 transition-colors"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </Tooltip>
                    )}
                  </div>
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
                        className="font-mono text-[11px] font-medium px-2 py-1 rounded-[6px] bg-subtle hover:bg-emerald-50 text-ink-secondary hover:text-emerald-700 border border-line transition-colors"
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
                                trigger:
                                  'bg-surface border-line-btn hover:border-line-btn-hover rounded-[8px] h-9 min-h-9',
                                value: 'font-mono text-xs',
                              }}
                            >
                              {timeOptions.map((opt) => (
                                <SelectItem key={opt}>{opt}</SelectItem>
                              ))}
                            </Select>

                            <span className="text-ink-muted font-mono text-sm shrink-0">–</span>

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
                                trigger: `bg-surface rounded-[8px] h-9 min-h-9 ${
                                  isInvalid
                                    ? 'border-signal'
                                    : 'border-line-btn hover:border-line-btn-hover'
                                }`,
                                value: 'font-mono text-xs',
                              }}
                            >
                              {timeOptions.map((opt) => (
                                <SelectItem key={opt}>{opt}</SelectItem>
                              ))}
                            </Select>

                            <button
                              type="button"
                              onClick={() => handleRemoveRange(date, range.id)}
                              className="p-2 rounded-[8px] text-ink-muted hover:text-signal hover:bg-signal-50 transition-colors shrink-0"
                              aria-label={t('create.removeSlot')}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          {isInvalid && (
                            <p className="text-[11px] text-signal pl-1">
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
                  <AppButton
                    intent="secondary"
                    size="sm"
                    onPress={() => handleAddRange(date)}
                    startContent={<Plus className="w-3.5 h-3.5" />}
                    className="w-full border-dashed"
                  >
                    {t('create.addSlot')}
                  </AppButton>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Copy-to-all Confirmation Modal */}
      <Modal
        isOpen={Boolean(copyConfirmDate)}
        onClose={() => setCopyConfirmDate(null)}
        placement="center"
        classNames={{
          base: 'bg-surface border border-line rounded-[14px] shadow-card',
          header: 'border-b border-line',
          footer: 'border-t border-line',
        }}
      >
        <ModalContent>
          <ModalHeader className="font-display text-xl text-ink">
            {t('create.copyConfirmTitle')}
          </ModalHeader>
          <ModalBody className="py-5 text-sm text-ink-secondary">
            {copyConfirmDate && (
              <p>
                {t('create.copyConfirmDesc', {
                  date: copyConfirmDate,
                  count: (slotsByDate[copyConfirmDate] || []).length,
                })}
              </p>
            )}
          </ModalBody>
          <ModalFooter>
            <AppButton
              intent="secondary"
              size="md"
              onPress={() => setCopyConfirmDate(null)}
            >
              {t('detail.cancel')}
            </AppButton>
            <AppButton
              intent="primary"
              size="md"
              onPress={handleConfirmCopyToAll}
            >
              {t('create.confirmCopy')}
            </AppButton>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Apply-duration-to-all Confirmation Modal */}
      <Modal
        isOpen={applyDurationConfirmOpen}
        onClose={() => setApplyDurationConfirmOpen(false)}
        placement="center"
        classNames={{
          base: 'bg-surface border border-line rounded-[14px] shadow-card',
          header: 'border-b border-line',
          footer: 'border-t border-line',
        }}
      >
        <ModalContent>
          <ModalHeader className="font-display text-xl text-ink">
            {t('create.applyDurationConfirmTitle')}
          </ModalHeader>
          <ModalBody className="py-5 text-sm text-ink-secondary">
            <p>
              {t('create.applyDurationConfirmDesc', {
                min: durationMinutes,
                count: totalSlotCount,
              })}
            </p>
          </ModalBody>
          <ModalFooter>
            <AppButton
              intent="secondary"
              size="md"
              onPress={() => setApplyDurationConfirmOpen(false)}
            >
              {t('detail.cancel')}
            </AppButton>
            <AppButton
              intent="primary"
              size="md"
              onPress={handleConfirmApplyDurationAll}
            >
              {t('create.confirmApplyDuration')}
            </AppButton>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </div>
  );
};
