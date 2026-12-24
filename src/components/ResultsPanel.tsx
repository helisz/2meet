import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Chip, Tooltip } from '@heroui/react';
import { EyeOff, Grid3X3, List, Trophy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatDateWithWeekday, isPastDateHK, timeToMinutes } from '../lib/date';
import { BP_BAR } from '../lib/motion';
import type { Slot, UserPublic, Vote } from '../types';
import { UserAvatar } from './UserAvatar';

type SortMode = 'date' | 'dayBest' | 'overall';
type ResultsLayout = 'list' | 'matrix';

interface ResultsPanelProps {
  slots: Slot[];
  votes: Vote[];
  currentUserId?: string;
}

function getTierBarColor(count: number, pct: number, isGlobalMax: boolean): string {
  if (count === 0) return 'bg-transparent';
  if (isGlobalMax || pct === 100) return 'bg-emerald-500';
  if (pct >= 50) return 'bg-mint';
  return 'bg-mint-soft';
}

export const ResultsPanel: React.FC<ResultsPanelProps> = ({
  slots,
  votes,
  currentUserId,
}) => {
  const { t, i18n } = useTranslation();
  const [sortMode, setSortMode] = useState<SortMode>('date');
  const [layout, setLayout] = useState<ResultsLayout>('list');
  const [hidePast, setHidePast] = useState(false);

  const votesBySlot = useMemo(() => {
    const map = new Map<string, Vote[]>();
    for (const v of votes) {
      const list = map.get(v.slot_id) || [];
      list.push(v);
      map.set(v.slot_id, list);
    }
    return map;
  }, [votes]);

  // Unique participants in this meeting (ordered by name)
  const participants = useMemo(() => {
    const map = new Map<string, UserPublic>();
    for (const v of votes) {
      if (!map.has(v.user_id)) map.set(v.user_id, v.user);
    }
    return Array.from(map.values()).sort((a, b) =>
      a.display_name.localeCompare(b.display_name)
    );
  }, [votes]);

  const totalParticipants = participants.length;

  const filteredSlots = useMemo(() => {
    return hidePast ? slots.filter((s) => !isPastDateHK(s.date)) : slots;
  }, [slots, hidePast]);

  const globalMaxVotes = useMemo(() => {
    let max = 0;
    for (const s of filteredSlots) {
      const count = votesBySlot.get(s.id)?.length || 0;
      if (count > max) max = count;
    }
    return max;
  }, [filteredSlots, votesBySlot]);

  // Top 3 best slots across currently visible slots
  const topPicks = useMemo(() => {
    if (globalMaxVotes === 0) return [];
    return [...filteredSlots]
      .sort((a, b) => {
        const diff =
          (votesBySlot.get(b.id)?.length || 0) - (votesBySlot.get(a.id)?.length || 0);
        if (diff !== 0) return diff;
        const dDiff = a.date.localeCompare(b.date);
        if (dDiff !== 0) return dDiff;
        return timeToMinutes(a.start_time) - timeToMinutes(b.start_time);
      })
      .filter((s) => (votesBySlot.get(s.id)?.length || 0) > 0)
      .slice(0, 3);
  }, [filteredSlots, votesBySlot, globalMaxVotes]);

  // Flat overall sorted slots (used when sortMode === 'overall' or in Matrix overall)
  const overallSortedSlots = useMemo(() => {
    return [...filteredSlots].sort((a, b) => {
      const diff =
        (votesBySlot.get(b.id)?.length || 0) - (votesBySlot.get(a.id)?.length || 0);
      if (diff !== 0) return diff;
      const dDiff = a.date.localeCompare(b.date);
      if (dDiff !== 0) return dDiff;
      return timeToMinutes(a.start_time) - timeToMinutes(b.start_time);
    });
  }, [filteredSlots, votesBySlot]);

  // Grouped by date (for 'date' and 'dayBest')
  const groupedDates = useMemo(() => {
    const map = new Map<string, Slot[]>();
    for (const s of filteredSlots) {
      const list = map.get(s.date) || [];
      list.push(s);
      map.set(s.date, list);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, daySlots]) => {
        const sorted = [...daySlots].sort((a, b) => {
          if (sortMode === 'dayBest') {
            const diff =
              (votesBySlot.get(b.id)?.length || 0) - (votesBySlot.get(a.id)?.length || 0);
            if (diff !== 0) return diff;
          }
          return (
            timeToMinutes(a.start_time) - timeToMinutes(b.start_time) ||
            timeToMinutes(a.end_time) - timeToMinutes(b.end_time)
          );
        });
        const maxInDay = Math.max(
          0,
          ...sorted.map((s) => votesBySlot.get(s.id)?.length || 0)
        );
        return { date, isPast: isPastDateHK(date), slots: sorted, maxInDay };
      });
  }, [filteredSlots, sortMode, votesBySlot]);

  const renderSlotRow = (
    slot: Slot,
    options: { showDate?: boolean; rank?: number; isTopInScope?: boolean }
  ) => {
    const slotVotes = votesBySlot.get(slot.id) || [];
    const votedUserIds = new Set(slotVotes.map((v) => v.user_id));
    const isMine = Boolean(currentUserId && votedUserIds.has(currentUserId));
    const isGlobalMax = globalMaxVotes > 0 && slotVotes.length === globalMaxVotes;
    const isAllFree = totalParticipants > 0 && slotVotes.length === totalParticipants;
    const pct =
      totalParticipants > 0 ? Math.round((slotVotes.length / totalParticipants) * 100) : 0;
    const missingUsers = participants.filter((p) => !votedUserIds.has(p.id));
    const formatted = formatDateWithWeekday(slot.date, i18n.language);
    const barColor = getTierBarColor(slotVotes.length, pct, isGlobalMax);

    return (
      <div
        key={slot.id}
        className={`p-4 sm:px-5 space-y-2.5 transition-colors ${
          options.isTopInScope && slotVotes.length > 0
            ? 'border-l-[3px] border-l-mustard bg-mustard-50/35'
            : ''
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {typeof options.rank === 'number' && (
              <span
                className={`font-mono text-xs font-semibold px-1.5 py-0.5 border ${
                  options.rank <= 3 && slotVotes.length > 0
                    ? 'bg-mustard text-ink border-line'
                    : 'bg-subtle text-ink-muted border-line'
                }`}
              >
                #{String(options.rank).padStart(2, '0')}
              </span>
            )}

            {options.showDate && (
              <span className="font-mono text-xs text-ink-secondary bg-subtle border border-line px-1.5 py-0.5">
                {formatted.full}
              </span>
            )}

            <span className="font-mono font-medium text-ink tabular-nums">
              {slot.start_time} – {slot.end_time}
            </span>

            {isAllFree && (
              <Chip
                size="sm"
                className="bg-mustard text-ink border border-line h-5 text-[10px] font-semibold"
              >
                {t('detail.results.allAvailable')}
              </Chip>
            )}

            {!isAllFree && isGlobalMax && (
              <Chip
                size="sm"
                className="bg-mustard-50 text-mustard-700 border border-mustard-600/40 h-5 text-[10px] font-semibold"
              >
                {t('detail.results.bestBadge')}
              </Chip>
            )}

            {isMine && (
              <Chip
                size="sm"
                className="bg-mint-soft text-emerald-600 h-5 text-[10px] border border-emerald-500/30"
              >
                {t('detail.selectedYou')}
              </Chip>
            )}
          </div>

          <span className="font-mono text-xs sm:text-sm font-semibold text-ink tabular-nums shrink-0">
            {slotVotes.length === 0 ? (
              <span className="text-ink-muted font-normal">{t('detail.noVotes')}</span>
            ) : (
              <>
                {slotVotes.length}/{totalParticipants}
                <span className="text-ink-muted font-normal ml-1.5">· {pct}%</span>
              </>
            )}
          </span>
        </div>

        {/* Tiered Tandem progress bar */}
        <div className="w-full h-2.5 rounded-full bg-subtle border border-line overflow-hidden">
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: pct / 100 }}
            transition={BP_BAR}
            className={`h-full rounded-full origin-left ${barColor}`}
          />
        </div>

        {/* Voters + Missing list */}
        {(slotVotes.length > 0 || missingUsers.length > 0) && (
          <div className="flex flex-col gap-1.5 pt-0.5">
            {slotVotes.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {slotVotes.map((v) => (
                  <span
                    key={v.id}
                    className="inline-flex items-center gap-1.5 text-xs bg-subtle border border-line px-2.5 py-0.5 rounded-full text-ink-secondary"
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: v.user.avatar_color }}
                    />
                    {v.user.display_name}
                  </span>
                ))}
              </div>
            )}

            {slotVotes.length > 0 && missingUsers.length > 0 && (
              <p className="text-[11px] text-ink-muted">
                <span className="font-mono font-medium text-signal">
                  {t('detail.results.missingLabel')}:
                </span>{' '}
                {missingUsers.map((u) => u.display_name).join(', ')}
              </p>
            )}
          </div>
        )}
      </div>
    );
  };

  // Ordered slots for Matrix view
  const matrixRows = useMemo(() => {
    if (sortMode === 'overall') {
      return overallSortedSlots.map((slot, idx) => ({
        slot,
        rank: idx + 1,
        isPast: isPastDateHK(slot.date),
      }));
    }
    return groupedDates.flatMap((g) =>
      g.slots.map((slot) => ({
        slot,
        rank: undefined as number | undefined,
        isPast: g.isPast,
      }))
    );
  }, [sortMode, overallSortedSlots, groupedDates]);

  return (
    <div className="space-y-5">
      {/* 1. Top 3 Best Slots Summary Strip */}
      {topPicks.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-ink-secondary">
            <Trophy className="w-3.5 h-3.5 text-mustard-600" />
            <span>{t('detail.results.topPicksTitle')}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 rounded-[14px] overflow-hidden border border-line bg-surface shadow-card divide-y sm:divide-y-0 sm:divide-x divide-line">
            {topPicks.map((slot, idx) => {
              const slotVotes = votesBySlot.get(slot.id) || [];
              const pct =
                totalParticipants > 0
                  ? Math.round((slotVotes.length / totalParticipants) * 100)
                  : 0;
              const isAllFree = totalParticipants > 0 && slotVotes.length === totalParticipants;
              const formatted = formatDateWithWeekday(slot.date, i18n.language);

              return (
                <div
                  key={slot.id}
                  className={`p-4 flex flex-col justify-between gap-3 ${
                    idx === 0 ? 'bg-mustard-50/75' : 'bg-surface'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-xs font-semibold px-2 py-0.5 rounded-full border ${
                        idx === 0
                          ? 'bg-mustard text-ink border-mustard-600/30'
                          : 'bg-subtle text-ink-secondary border-line'
                      }`}
                    >
                      #{String(idx + 1).padStart(2, '0')}
                    </span>
                    {isAllFree ? (
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-600">
                        {t('detail.results.allAvailable')}
                      </span>
                    ) : (
                      <span className="font-mono text-xs text-ink-muted tabular-nums">
                        {pct}%
                      </span>
                    )}
                  </div>

                  <div>
                    <p className="font-mono text-xs text-ink-muted">{formatted.full}</p>
                    <p className="font-mono text-base font-semibold text-ink tabular-nums">
                      {slot.start_time} – {slot.end_time}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-line">
                    <div className="flex -space-x-1.5">
                      {slotVotes.slice(0, 5).map((v) => (
                        <Tooltip key={v.id} content={v.user.display_name} delay={120}>
                          <div>
                            <UserAvatar
                              name={v.user.display_name}
                              color={v.user.avatar_color}
                              size="xs"
                            />
                          </div>
                        </Tooltip>
                      ))}
                      {slotVotes.length > 5 && (
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-subtle border border-line text-[10px] font-mono font-semibold text-ink">
                          +{slotVotes.length - 5}
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-xs font-semibold text-ink tabular-nums">
                      {slotVotes.length}/{totalParticipants}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. Controls Bar: Sort modes + Hide Past + List/Matrix layout */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-subtle/80 border border-line rounded-[12px] px-3.5 py-2.5">
        {/* Sort buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: 'date', label: t('detail.results.sortDate') },
              { key: 'dayBest', label: t('detail.results.sortDayBest') },
              { key: 'overall', label: t('detail.results.sortOverall') },
            ] as Array<{ key: SortMode; label: string }>
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setSortMode(item.key)}
              className={`px-3 py-1 rounded-[8px] text-xs font-medium border transition-colors ${
                sortMode === item.key
                  ? 'bg-emerald-500 text-white border-emerald-600'
                  : 'bg-surface text-ink-secondary border-line hover:border-line-strong hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Right controls: Hide past + Layout toggle */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setHidePast((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-[8px] text-xs font-medium border transition-colors ${
              hidePast
                ? 'bg-ink text-white border-ink'
                : 'bg-surface text-ink-secondary border-line hover:border-line-strong hover:text-ink'
            }`}
          >
            <EyeOff className="w-3.5 h-3.5" />
            <span>{t('detail.results.hidePast')}</span>
          </button>

          <div className="inline-flex rounded-[8px] overflow-hidden border border-line bg-surface">
            <button
              type="button"
              onClick={() => setLayout('list')}
              aria-label={t('detail.results.layoutList')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium transition-colors ${
                layout === 'list'
                  ? 'bg-emerald-500 text-white'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('detail.results.layoutList')}</span>
            </button>
            <button
              type="button"
              onClick={() => setLayout('matrix')}
              aria-label={t('detail.results.layoutMatrix')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border-l border-line transition-colors ${
                layout === 'matrix'
                  ? 'bg-emerald-500 text-white'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('detail.results.layoutMatrix')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. Empty filtered state */}
      {filteredSlots.length === 0 ? (
        <div className="warm-card py-12 px-6 text-center text-sm text-ink-muted">
          {t('detail.results.noSlotsMatch')}
        </div>
      ) : layout === 'matrix' ? (
        /* 4A. Matrix View (Slots × Participants) */
        <div className="warm-card overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-subtle border-b border-line">
                <th className="sticky left-0 z-10 bg-subtle px-4 py-3 font-mono text-[11px] uppercase tracking-wider text-ink-secondary border-r border-line min-w-[180px]">
                  {t('detail.results.slotColumn')}
                </th>
                {participants.map((p) => (
                  <th
                    key={p.id}
                    className="px-2.5 py-2.5 text-center border-r border-line min-w-[52px]"
                  >
                    <Tooltip content={p.display_name} delay={120}>
                      <div className="flex flex-col items-center gap-1">
                        <UserAvatar name={p.display_name} color={p.avatar_color} size="xs" />
                        <span className="text-[10px] text-ink-secondary max-w-[48px] truncate font-normal">
                          {p.display_name}
                        </span>
                      </div>
                    </Tooltip>
                  </th>
                ))}
                <th className="px-3 py-3 text-right font-mono text-[11px] uppercase tracking-wider text-ink-secondary min-w-[72px]">
                  {t('detail.results.totalColumn')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/25">
              {matrixRows.map(({ slot, rank, isPast }) => {
                const slotVotes = votesBySlot.get(slot.id) || [];
                const votedSet = new Set(slotVotes.map((v) => v.user_id));
                const isBest = globalMaxVotes > 0 && slotVotes.length === globalMaxVotes;
                const formatted = formatDateWithWeekday(slot.date, i18n.language);

                return (
                  <tr
                    key={slot.id}
                    className={`${
                      isPast ? 'opacity-60 bg-subtle/30' : isBest ? 'bg-mustard-50/50' : 'bg-surface'
                    } hover:bg-subtle/60 transition-colors`}
                  >
                    <td
                      className={`sticky left-0 z-10 px-4 py-2.5 border-r border-line ${
                        isPast ? 'bg-subtle/80' : isBest ? 'bg-mustard-50' : 'bg-surface'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {typeof rank === 'number' && (
                          <span
                            className={`font-mono text-[10px] font-semibold px-1 py-0.5 border ${
                              rank <= 3 && slotVotes.length > 0
                                ? 'bg-mustard text-ink border-line'
                                : 'bg-subtle text-ink-muted border-line'
                            }`}
                          >
                            #{String(rank).padStart(2, '0')}
                          </span>
                        )}
                        <div className="min-w-0">
                          <p className="font-mono text-[10px] text-ink-muted truncate">
                            {formatted.monthDay} ({formatted.weekday})
                          </p>
                          <p className="font-mono text-xs font-medium text-ink tabular-nums whitespace-nowrap">
                            {slot.start_time}–{slot.end_time}
                          </p>
                        </div>
                      </div>
                    </td>

                    {participants.map((p) => {
                      const ok = votedSet.has(p.id);
                      return (
                        <td
                          key={p.id}
                          className="px-2 py-2.5 text-center border-r border-line"
                        >
                          <span
                            title={`${p.display_name}: ${ok ? t('detail.selectedYou') : '-'}`}
                            className={`inline-block w-4 h-4 rounded-[5px] border ${
                              ok
                                ? 'bg-emerald-500 border-emerald-600'
                                : 'bg-surface border-line'
                            }`}
                          />
                        </td>
                      );
                    })}

                    <td className="px-3 py-2.5 text-right font-mono text-xs font-semibold tabular-nums">
                      <span
                        className={
                          isBest
                            ? 'bg-mustard px-2 py-0.5 rounded-full border border-mustard-600/30 text-ink'
                            : 'text-ink-secondary'
                        }
                      >
                        {slotVotes.length}/{totalParticipants}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : sortMode === 'overall' ? (
        /* 4B. Overall Flat Ranking List */
        <section className="warm-card overflow-hidden divide-y divide-line/20">
          {overallSortedSlots.map((slot, idx) =>
            renderSlotRow(slot, {
              showDate: true,
              rank: idx + 1,
              isTopInScope:
                globalMaxVotes > 0 &&
                (votesBySlot.get(slot.id)?.length || 0) === globalMaxVotes,
            })
          )}
        </section>
      ) : (
        /* 4C. Grouped by Date List ('date' or 'dayBest') */
        <div className="space-y-4">
          {groupedDates.map(({ date, isPast, slots: daySlots, maxInDay }) => {
            const formatted = formatDateWithWeekday(date, i18n.language);
            return (
              <section
                key={date}
                className={`warm-card overflow-hidden ${isPast ? 'opacity-70 bg-subtle/40' : ''}`}
              >
                <div className="px-5 py-3 bg-subtle/60 border-b border-line flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-sm font-medium text-ink">
                      {formatted.full}
                    </span>
                    {isPast && (
                      <Chip
                        size="sm"
                        variant="flat"
                        className="bg-line/15 text-ink-muted h-5 text-[11px] font-medium"
                      >
                        {t('detail.pastBadge')}
                      </Chip>
                    )}
                  </div>
                  {maxInDay > 0 && (
                    <span className="font-mono text-[11px] text-ink-muted">
                      MAX {maxInDay}/{totalParticipants}
                    </span>
                  )}
                </div>

                <div className="divide-y divide-line/20">
                  {daySlots.map((slot) => {
                    const count = votesBySlot.get(slot.id)?.length || 0;
                    const isTopInScope =
                      sortMode === 'dayBest'
                        ? maxInDay > 0 && count === maxInDay
                        : globalMaxVotes > 0 && count === globalMaxVotes;
                    return renderSlotRow(slot, { isTopInScope });
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
