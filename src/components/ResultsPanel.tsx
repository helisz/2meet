import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Chip } from '@heroui/react';
import { Grid3X3, List, Trophy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatDateWithWeekday, isPastDateHK, timeToMinutes } from '../lib/date';
import { BP_BAR } from '../lib/motion';
import type { Slot, UserPublic, Vote } from '../types';
import { UserAvatar } from './UserAvatar';
import { UserHoverCard } from './UserHoverCard';

type SortMode = 'date' | 'dayBest' | 'overall';
type ResultsLayout = 'list' | 'matrix';

interface ResultsPanelProps {
  slots: Slot[];
  votes: Vote[];
  currentUserId?: string;
  onDeleteGuestVotes?: (guestUser: UserPublic) => Promise<void>;
}

function getTierBarColor(count: number, pct: number, isGlobalMax: boolean): string {
  if (count === 0) return 'bg-transparent';
  if (isGlobalMax || pct === 100) return 'bg-emerald-500';
  if (pct >= 50) return 'bg-emerald-400';
  return 'bg-mint';
}

export const ResultsPanel: React.FC<ResultsPanelProps> = ({
  slots,
  votes,
  currentUserId,
  onDeleteGuestVotes,
}) => {
  const { t, i18n } = useTranslation();
  const [sortMode, setSortMode] = useState<SortMode>('date');
  // Default to matrix on desktop (>= 640px) and list on mobile
  const [layout, setLayout] = useState<ResultsLayout>(() =>
    typeof window !== 'undefined' && window.innerWidth < 640 ? 'list' : 'matrix'
  );

  const votesBySlot = useMemo(() => {
    const map = new Map<string, Vote[]>();
    for (const v of votes) {
      const list = map.get(v.slot_id) || [];
      list.push(v);
      map.set(v.slot_id, list);
    }
    return map;
  }, [votes]);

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

  const globalMaxVotes = useMemo(() => {
    let max = 0;
    for (const s of slots) {
      const count = votesBySlot.get(s.id)?.length || 0;
      if (count > max) max = count;
    }
    return max;
  }, [slots, votesBySlot]);

  const topPicks = useMemo(() => {
    if (globalMaxVotes === 0) return [];
    return [...slots]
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
  }, [slots, votesBySlot, globalMaxVotes]);

  const overallSortedSlots = useMemo(() => {
    return [...slots].sort((a, b) => {
      const diff =
        (votesBySlot.get(b.id)?.length || 0) - (votesBySlot.get(a.id)?.length || 0);
      if (diff !== 0) return diff;
      const dDiff = a.date.localeCompare(b.date);
      if (dDiff !== 0) return dDiff;
      return timeToMinutes(a.start_time) - timeToMinutes(b.start_time);
    });
  }, [slots, votesBySlot]);

  const groupedDates = useMemo(() => {
    const map = new Map<string, Slot[]>();
    for (const s of slots) {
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
  }, [slots, sortMode, votesBySlot]);

  const renderSlotRow = (
    slot: Slot,
    options: { showDate?: boolean; rank?: number; isTopInScope?: boolean; isPastRow?: boolean }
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
    const isPast = options.isPastRow ?? isPastDateHK(slot.date);

    return (
      <div
        key={slot.id}
        className={`px-4 py-2.5 space-y-1.5 transition-colors ${
          isPast
            ? 'opacity-50 bg-subtle/60 text-ink-muted'
            : options.isTopInScope && slotVotes.length > 0
              ? 'border-l-[3px] border-l-mustard bg-mustard-50/35'
              : ''
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {typeof options.rank === 'number' && (
              <span
                className={`font-mono text-[11px] font-normal px-1.5 py-0.5 rounded-[6px] border ${
                  options.rank <= 3 && slotVotes.length > 0 && !isPast
                    ? 'bg-mustard text-ink border-mustard-600/40'
                    : 'bg-subtle text-ink-muted border-line'
                }`}
              >
                #{String(options.rank).padStart(2, '0')}
              </span>
            )}

            {options.showDate && (
              <span className="font-mono text-xs text-ink-secondary bg-subtle border border-line px-1.5 py-0.5 rounded-[6px]">
                {formatted.monthDay} ({formatted.weekday})
              </span>
            )}

            <span className="font-mono text-sm font-medium text-ink tabular-nums whitespace-nowrap">
              {slot.start_time} – {slot.end_time}
            </span>

            {isPast && options.showDate && (
              <Chip
                size="sm"
                variant="flat"
                className="bg-line/40 text-ink-muted h-5 text-[10px] font-medium"
              >
                {t('detail.pastBadge')}
              </Chip>
            )}

            {!isPast && isAllFree ? (
              <Chip
                size="sm"
                className="bg-mustard text-ink border border-mustard-600/40 h-5 text-[10px] font-semibold"
              >
                {t('detail.results.allAvailable')}
              </Chip>
            ) : !isPast && isGlobalMax ? (
              <Chip
                size="sm"
                className="bg-mustard-50 text-mustard-700 border border-mustard-600/40 h-5 text-[10px] font-semibold"
              >
                {t('detail.results.bestBadge')}
              </Chip>
            ) : null}

            {isMine && (
              <span
                className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"
                title={t('detail.selectedYou')}
              />
            )}
          </div>

          <div className="flex-1 flex items-center gap-3 min-w-0">
            <div className="flex-1 h-2 rounded-full bg-subtle border border-line overflow-hidden">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: pct / 100 }}
                transition={BP_BAR}
                className={`h-full rounded-full origin-left ${barColor}`}
              />
            </div>

            <span className="font-mono text-xs font-semibold text-ink tabular-nums shrink-0 min-w-[78px] text-right">
              {slotVotes.length === 0 ? (
                <span className="text-ink-muted font-normal">{t('detail.noVotes')}</span>
              ) : (
                <>
                  {slotVotes.length}/{totalParticipants}
                  <span className="text-ink-muted font-normal ml-1">· {pct}%</span>
                </>
              )}
            </span>
          </div>
        </div>

        {/* Default compact single-line voter + missing summary */}
        {slotVotes.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-ink-secondary">
            {slotVotes.map((v) => (
              <UserHoverCard
                key={v.id}
                user={v.user}
                onDeleteGuestVotes={onDeleteGuestVotes}
              >
                <span className="inline-flex items-center gap-1 bg-subtle/80 border border-line px-2 py-0.5 rounded-full cursor-default hover:border-line-btn transition-colors">
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: v.user.avatar_color }}
                  />
                  <span>{v.user.display_name}</span>
                </span>
              </UserHoverCard>
            ))}

            {missingUsers.length > 0 && (
              <span className="text-ink-muted ml-1 inline-flex flex-wrap items-center gap-1">
                <span className="font-mono font-medium text-signal">
                  {t('detail.results.missingLabel')}:
                </span>
                {missingUsers.map((u, idx) => (
                  <React.Fragment key={u.id}>
                    <UserHoverCard user={u} onDeleteGuestVotes={onDeleteGuestVotes}>
                      <span className="cursor-default hover:text-ink transition-colors">
                        {u.display_name}
                      </span>
                    </UserHoverCard>
                    {idx < missingUsers.length - 1 && <span>,</span>}
                  </React.Fragment>
                ))}
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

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
    <div className="space-y-4">
      {/* 1. Compact Top 3 Best Slots Strip (non-bold rank & time) */}
      {topPicks.length > 0 && (
        <section className="warm-card overflow-hidden">
          <div className="px-4 py-2 bg-subtle/60 border-b border-line flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-ink-secondary">
            <Trophy className="w-3.5 h-3.5 text-mustard-600" />
            <span>{t('detail.results.topPicksTitle')}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 min-[1600px]:grid-cols-1 divide-y sm:divide-y-0 sm:divide-x min-[1600px]:divide-y min-[1600px]:divide-x-0 divide-line">
            {topPicks.map((slot, idx) => {
              const slotVotes = votesBySlot.get(slot.id) || [];
              const pct =
                totalParticipants > 0
                  ? Math.round((slotVotes.length / totalParticipants) * 100)
                  : 0;
              const isPast = isPastDateHK(slot.date);
              const formatted = formatDateWithWeekday(slot.date, i18n.language);

              return (
                <div
                  key={slot.id}
                  className={`px-4 py-3 flex items-center justify-between gap-3 ${
                    isPast
                      ? 'opacity-50 bg-subtle/60'
                      : idx === 0
                        ? 'bg-mustard-50/70'
                        : 'bg-surface'
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`font-mono text-[11px] font-normal px-1.5 py-0.5 rounded-full border ${
                          idx === 0 && !isPast
                            ? 'bg-mustard text-ink border-mustard-600/40'
                            : 'bg-subtle text-ink-secondary border-line'
                        }`}
                      >
                        #{String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="font-mono text-[11px] font-normal text-ink-muted truncate">
                        {formatted.monthDay} ({formatted.weekday})
                      </span>
                    </div>
                    <p className="font-mono text-sm font-normal text-ink tabular-nums">
                      {slot.start_time} – {slot.end_time}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="font-mono text-xs font-normal text-ink tabular-nums">
                      {slotVotes.length}/{totalParticipants}
                    </p>
                    <p className="font-mono text-[10px] text-emerald-600 tabular-nums">
                      {pct}%
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. Flat Controls Bar: Sort modes + List/Matrix layout (no Hide Past button) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-subtle/80 border border-line rounded-[12px] px-3 py-2">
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
              className={`px-2.5 py-1 rounded-[8px] text-xs font-medium border transition-colors ${
                sortMode === item.key
                  ? 'bg-emerald-500 text-white border-emerald-700'
                  : 'bg-surface text-ink border-line-btn hover:border-line-btn-hover hover:bg-subtle'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="inline-flex rounded-[8px] overflow-hidden border border-line-btn bg-surface self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setLayout('list')}
            aria-label={t('detail.results.layoutList')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium transition-colors ${
              layout === 'list'
                ? 'bg-emerald-500 text-white'
                : 'text-ink-secondary hover:text-ink hover:bg-subtle'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>{t('detail.results.layoutList')}</span>
          </button>
          <button
            type="button"
            onClick={() => setLayout('matrix')}
            aria-label={t('detail.results.layoutMatrix')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border-l border-line-btn transition-colors ${
              layout === 'matrix'
                ? 'bg-emerald-500 text-white'
                : 'text-ink-secondary hover:text-ink hover:bg-subtle'
            }`}
          >
            <Grid3X3 className="w-3.5 h-3.5" />
            <span>{t('detail.results.layoutMatrix')}</span>
          </button>
        </div>
      </div>

      {/* 3. Content */}
      {slots.length === 0 ? (
        <div className="warm-card py-10 px-6 text-center text-sm text-ink-muted">
          {t('detail.results.noSlotsMatch')}
        </div>
      ) : layout === 'matrix' ? (
        <div className="warm-card overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-subtle border-b border-line">
                <th className="sticky left-0 z-10 bg-subtle px-4 py-2.5 font-mono text-[11px] uppercase tracking-wider text-ink-secondary border-r border-line min-w-[180px]">
                  {t('detail.results.slotColumn')}
                </th>
                {participants.map((p) => (
                  <th
                    key={p.id}
                    className="px-2.5 py-2 text-center border-r border-line min-w-[56px]"
                  >
                    <UserHoverCard user={p} onDeleteGuestVotes={onDeleteGuestVotes}>
                      <div className="flex flex-col items-center gap-1 cursor-default">
                        <UserAvatar name={p.display_name} color={p.avatar_color} size="xs" />
                        <span className="text-[10px] text-ink-secondary max-w-[52px] truncate font-normal">
                          {p.display_name}
                        </span>
                      </div>
                    </UserHoverCard>
                  </th>
                ))}
                <th className="px-3 py-2.5 text-right font-mono text-[11px] uppercase tracking-wider text-ink-secondary min-w-[72px]">
                  {t('detail.results.totalColumn')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {matrixRows.map(({ slot, rank, isPast }) => {
                const slotVotes = votesBySlot.get(slot.id) || [];
                const votedSet = new Set(slotVotes.map((v) => v.user_id));
                const isBest = globalMaxVotes > 0 && slotVotes.length === globalMaxVotes;
                const formatted = formatDateWithWeekday(slot.date, i18n.language);

                return (
                  <tr
                    key={slot.id}
                    className={`${
                      isPast
                        ? 'opacity-50 bg-subtle/60 text-ink-muted'
                        : isBest
                          ? 'bg-mustard-50/50'
                          : 'bg-surface'
                    } hover:bg-subtle/60 transition-colors`}
                  >
                    <td
                      className={`sticky left-0 z-10 px-4 py-2 border-r border-line ${
                        isPast ? 'bg-subtle/90' : isBest ? 'bg-mustard-50' : 'bg-surface'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {typeof rank === 'number' && (
                          <span
                            className={`font-mono text-[10px] font-normal px-1 py-0.5 rounded-[5px] border ${
                              rank <= 3 && slotVotes.length > 0 && !isPast
                                ? 'bg-mustard text-ink border-mustard-600/40'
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
                          <p className="font-mono text-xs font-normal text-ink tabular-nums whitespace-nowrap">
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
                          className="px-2 py-2 text-center border-r border-line"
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

                    <td className="px-3 py-2 text-right font-mono text-xs font-normal tabular-nums">
                      <span
                        className={
                          isBest && !isPast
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
        <section className="warm-card overflow-hidden divide-y divide-line/70">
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
        <div className="space-y-4">
          {groupedDates.map(({ date, isPast, slots: daySlots, maxInDay }) => {
            const formatted = formatDateWithWeekday(date, i18n.language);
            return (
              <section
                key={date}
                className={`warm-card overflow-hidden ${isPast ? 'opacity-50 bg-subtle/60 text-ink-muted' : ''}`}
              >
                <div className="px-4 py-2.5 bg-subtle/60 border-b border-line flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs sm:text-sm font-medium text-ink">
                      {formatted.full}
                    </span>
                    {isPast && (
                      <Chip
                        size="sm"
                        variant="flat"
                        className="bg-line/40 text-ink-muted h-5 text-[10px] font-medium"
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

                <div className="divide-y divide-line/70">
                  {daySlots.map((slot) => {
                    const count = votesBySlot.get(slot.id)?.length || 0;
                    const isTopInScope =
                      sortMode === 'dayBest'
                        ? maxInDay > 0 && count === maxInDay
                        : globalMaxVotes > 0 && count === globalMaxVotes;
                    return renderSlotRow(slot, { isTopInScope, isPastRow: isPast });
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
