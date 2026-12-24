import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Button,
  Chip,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Skeleton,
  Tab,
  Tabs,
  Textarea,
  Tooltip,
  addToast,
} from '@heroui/react';
import { BP_BAR, BP_FAST, BP_NORMAL } from '../lib/motion';
import {
  ArrowLeft,
  CalendarPlus,
  Check,
  Clock,
  Globe,
  Info,
  Lock,
  MessageSquarePlus,
  Plus,
  Radio,
  RefreshCw,
  Share2,
  Trash2,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import {
  rpcAddSlots,
  rpcAddSuggestion,
  rpcDeleteDaySlots,
  rpcDeleteMeeting,
  rpcDeleteSlot,
  rpcDeleteSuggestion,
  rpcGetMeetingDetail,
  rpcToggleVote,
} from '../lib/api';
import { supabase } from '../lib/supabase';
import {
  formatDateTimeHK,
  formatDateWithWeekday,
  getNowTimeHK,
  isPastDateHK,
  isValidDateStr,
  timeToMinutes,
} from '../lib/date';
import type { MeetingDetail, Slot, SlotInput, Vote } from '../types';
import { UserAvatar } from '../components/UserAvatar';
import { ShareModal } from '../components/ShareModal';
import { MultiCalendar } from '../components/MultiCalendar';
import {
  SlotConfigurator,
  createDraftRange,
  type TimeRangeDraft,
} from '../components/SlotConfigurator';

type ConfirmState =
  | { type: 'slot'; slot: Slot; voteCount: number }
  | { type: 'day'; date: string; slotCount: number; voteCount: number }
  | { type: 'meeting' }
  | { type: 'suggestion'; suggestionId: string }
  | null;

export const MeetingDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const { user, token } = useAuth();
  const navigate = useNavigate();

  const [detail, setDetail] = useState<MeetingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>('');
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'vote' | 'results'>('vote');
  const [shareOpen, setShareOpen] = useState(false);
  const [confirmState, setConfirmState] = useState<ConfirmState>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  // Add slots modal (also used when host adopts a suggestion)
  const [addSlotsOpen, setAddSlotsOpen] = useState(false);
  const [referenceSuggestion, setReferenceSuggestion] = useState<string | null>(null);
  const [newDates, setNewDates] = useState<string[]>([]);
  const [newSlotsByDate, setNewSlotsByDate] = useState<Record<string, TimeRangeDraft[]>>({});
  const [newGranularity, setNewGranularity] = useState<15 | 30>(30);
  const [addingSlots, setAddingSlots] = useState(false);
  const [addSlotsError, setAddSlotsError] = useState<string | null>(null);

  // Suggestions composer
  const [suggestionText, setSuggestionText] = useState('');
  const [submittingSuggestion, setSubmittingSuggestion] = useState(false);

  // Track pending optimistic vote toggles to avoid Realtime clobbering local state
  const pendingSlotIdsRef = useRef<Set<string>>(new Set());

  const loadDetail = useCallback(
    async (silent = false) => {
      if (!id) return;
      if (silent) setRefreshing(true);
      else setLoading(true);
      setErrorCode(null);

      const res = await rpcGetMeetingDetail(id, token);
      if (res.ok && res.data) {
        setDetail((prev) => {
          if (!prev || pendingSlotIdsRef.current.size === 0) return res.data!;
          // Incremental merge: preserve votes for slots currently toggling optimistically
          const preservedVotes = prev.votes.filter((v) =>
            pendingSlotIdsRef.current.has(v.slot_id)
          );
          const mergedVotes = [
            ...res.data!.votes.filter((v) => !pendingSlotIdsRef.current.has(v.slot_id)),
            ...preservedVotes,
          ];
          return { ...res.data!, votes: mergedVotes };
        });
        setLastUpdated(getNowTimeHK());
      } else {
        setErrorCode(res.error || 'GENERIC');
        if (!silent) setDetail(null);
      }

      setLoading(false);
      setRefreshing(false);
    },
    [id, token]
  );

  useEffect(() => {
    loadDetail(false);
  }, [loadDetail]);

  // Realtime ONLY for public meetings (private meetings use manual Refresh to save Supabase quota)
  useEffect(() => {
    if (!supabase || !detail || detail.meeting.visibility !== 'public') return;

    const meetingId = detail.meeting.id;
    const channel = supabase
      .channel(`twomeet-public-${meetingId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'twomeet_slot',
          filter: `meeting_id=eq.${meetingId}`,
        },
        () => {
          loadDetail(true);
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'twomeet_vote',
        },
        (payload) => {
          const changedSlotId =
            (payload.new as { slot_id?: string })?.slot_id ||
            (payload.old as { slot_id?: string })?.slot_id;
          if (!changedSlotId) return;
          if (pendingSlotIdsRef.current.has(changedSlotId)) return;
          const belongsToMeeting = detail.slots.some((s) => s.id === changedSlotId);
          if (belongsToMeeting) {
            loadDetail(true);
          }
        }
      )
      .subscribe();

    return () => {
      supabase?.removeChannel(channel);
    };
  }, [detail?.meeting.id, detail?.meeting.visibility, detail?.slots.length, loadDetail]);

  const isHost = Boolean(user && detail && detail.meeting.creator_id === user.id);

  // Group slots by date, sorted ascending
  const groupedDates = useMemo(() => {
    if (!detail) return [];
    const map = new Map<string, Slot[]>();
    for (const s of detail.slots) {
      const list = map.get(s.date) || [];
      list.push(s);
      map.set(s.date, list);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, slots]) => ({
        date,
        isPast: isPastDateHK(date),
        slots: [...slots].sort(
          (a, b) =>
            timeToMinutes(a.start_time) - timeToMinutes(b.start_time) ||
            timeToMinutes(a.end_time) - timeToMinutes(b.end_time)
        ),
      }));
  }, [detail]);

  const votesBySlot = useMemo(() => {
    const map = new Map<string, Vote[]>();
    if (!detail) return map;
    for (const v of detail.votes) {
      const list = map.get(v.slot_id) || [];
      list.push(v);
      map.set(v.slot_id, list);
    }
    return map;
  }, [detail]);

  const totalParticipants = useMemo(() => {
    if (!detail) return 0;
    return new Set(detail.votes.map((v) => v.user_id)).size;
  }, [detail]);

  const handleLoginRedirect = () => {
    const redirect = encodeURIComponent(`/meetings/${id}`);
    navigate(`/login?redirect=${redirect}`);
  };

  // Optimistic Vote Toggle
  const handleToggleVote = async (slot: Slot) => {
    if (isPastDateHK(slot.date)) return;
    if (!user || !token) {
      handleLoginRedirect();
      return;
    }
    if (!detail) return;

    const currentVotes = votesBySlot.get(slot.id) || [];
    const alreadyVoted = currentVotes.some((v) => v.user_id === user.id);

    const prevVotesSnapshot = detail.votes;
    pendingSlotIdsRef.current.add(slot.id);

    // Apply optimistic update immediately
    setDetail((prev) => {
      if (!prev) return prev;
      if (alreadyVoted) {
        return {
          ...prev,
          votes: prev.votes.filter(
            (v) => !(v.slot_id === slot.id && v.user_id === user.id)
          ),
        };
      }
      const optimisticVote: Vote = {
        id: `temp-${Date.now()}`,
        slot_id: slot.id,
        user_id: user.id,
        created_at: new Date().toISOString(),
        user,
      };
      return {
        ...prev,
        votes: [...prev.votes, optimisticVote],
      };
    });

    const res = await rpcToggleVote(token, slot.id);
    pendingSlotIdsRef.current.delete(slot.id);

    if (!res.ok) {
      // Revert on failure
      setDetail((prev) => (prev ? { ...prev, votes: prevVotesSnapshot } : prev));
      addToast({ title: t('detail.voteError'), color: 'danger' });
      return;
    }

    if (res.data?.voted && res.data.vote) {
      const serverVote = res.data.vote;
      setDetail((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          votes: [
            ...prev.votes.filter((v) => !(v.slot_id === slot.id && v.user_id === user.id)),
            serverVote,
          ],
        };
      });
    }
  };

  // Host: Open add slots modal
  const openAddSlotsModal = (refText: string | null = null) => {
    setReferenceSuggestion(refText);
    setNewDates([]);
    setNewSlotsByDate({});
    setNewGranularity(detail?.meeting.granularity_minutes || 30);
    setAddSlotsError(null);
    setAddSlotsOpen(true);
  };

  const handleNewDatesChange = (dates: string[]) => {
    setNewDates(dates);
    setNewSlotsByDate((prev) => {
      const next: Record<string, TimeRangeDraft[]> = {};
      for (const d of dates) {
        next[d] = prev[d]?.length ? prev[d] : [createDraftRange('14:00', '16:00')];
      }
      return next;
    });
  };

  const handleConfirmAddSlots = async () => {
    if (!token || !detail) return;
    setAddSlotsError(null);

    if (newDates.length === 0) {
      setAddSlotsError(t('create.errors.datesRequired'));
      return;
    }

    const flatSlots: SlotInput[] = [];
    for (const date of newDates) {
      if (!isValidDateStr(date)) {
        setAddSlotsError(t('errors.INVALID_SLOT_DATE'));
        return;
      }
      if (isPastDateHK(date)) {
        setAddSlotsError(t('errors.PAST_DATE_NOT_ALLOWED'));
        return;
      }
      const ranges = newSlotsByDate[date] || [];
      if (ranges.length === 0) {
        setAddSlotsError(t('create.errors.slotsRequired'));
        return;
      }
      for (const r of ranges) {
        if (timeToMinutes(r.end_time) <= timeToMinutes(r.start_time)) {
          setAddSlotsError(t('create.errors.invalidRange'));
          return;
        }
        flatSlots.push({ date, start_time: r.start_time, end_time: r.end_time });
      }
    }

    setAddingSlots(true);
    const res = await rpcAddSlots(token, detail.meeting.id, flatSlots);
    setAddingSlots(false);

    if (res.ok && res.data) {
      if (res.data.added > 0) {
        addToast({
          title: t('detail.addedSlotsToast', { count: res.data.added }),
          color: 'success',
        });
      }
      if (res.data.skipped_duplicates > 0) {
        addToast({
          title: t('detail.duplicateSkippedToast', { count: res.data.skipped_duplicates }),
          color: 'warning',
        });
      }
      setAddSlotsOpen(false);
      await loadDetail(true);
    } else {
      setAddSlotsError(t(`errors.${res.error || 'GENERIC'}`, t('errors.GENERIC')));
    }
  };

  // Confirmed destructive actions
  const handleConfirmDelete = async () => {
    if (!token || !detail || !confirmState) return;
    setConfirmLoading(true);

    if (confirmState.type === 'slot') {
      const res = await rpcDeleteSlot(token, confirmState.slot.id);
      if (res.ok) {
        addToast({ title: t('detail.deleteSuccessToast'), color: 'success' });
        await loadDetail(true);
      } else {
        addToast({ title: t('errors.GENERIC'), color: 'danger' });
      }
    } else if (confirmState.type === 'day') {
      const res = await rpcDeleteDaySlots(token, detail.meeting.id, confirmState.date);
      if (res.ok) {
        addToast({ title: t('detail.deleteSuccessToast'), color: 'success' });
        await loadDetail(true);
      } else {
        addToast({ title: t('errors.GENERIC'), color: 'danger' });
      }
    } else if (confirmState.type === 'meeting') {
      const res = await rpcDeleteMeeting(token, detail.meeting.id);
      if (res.ok) {
        addToast({ title: t('detail.meetingDeletedToast'), color: 'success' });
        navigate('/browse');
        return;
      } else {
        addToast({ title: t('errors.GENERIC'), color: 'danger' });
      }
    } else if (confirmState.type === 'suggestion') {
      const res = await rpcDeleteSuggestion(token, confirmState.suggestionId);
      if (res.ok) {
        addToast({ title: t('suggestions.deletedToast'), color: 'success' });
        setDetail((prev) =>
          prev
            ? {
                ...prev,
                suggestions: prev.suggestions.filter(
                  (sg) => sg.id !== confirmState.suggestionId
                ),
              }
            : prev
        );
      } else {
        addToast({ title: t('errors.GENERIC'), color: 'danger' });
      }
    }

    setConfirmLoading(false);
    setConfirmState(null);
  };

  // Add suggestion
  const handleAddSuggestion = async () => {
    if (!user || !token) {
      handleLoginRedirect();
      return;
    }
    if (!detail) return;
    const trimmed = suggestionText.trim();
    if (!trimmed) {
      addToast({ title: t('suggestions.errorRequired'), color: 'warning' });
      return;
    }

    setSubmittingSuggestion(true);
    const res = await rpcAddSuggestion(token, detail.meeting.id, trimmed);
    setSubmittingSuggestion(false);

    if (res.ok && res.data) {
      setSuggestionText('');
      addToast({ title: t('suggestions.addedToast'), color: 'success' });
      setDetail((prev) =>
        prev ? { ...prev, suggestions: [res.data!, ...prev.suggestions] } : prev
      );
    } else {
      addToast({ title: t('errors.GENERIC'), color: 'danger' });
    }
  };

  // Loading state
  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <Skeleton className="h-8 w-1/3 rounded-none" />
        <Skeleton className="h-24 w-full rounded-none" />
        <Skeleton className="h-64 w-full rounded-none" />
      </div>
    );
  }

  // Private gate
  if (errorCode === 'UNAUTHORIZED_PRIVATE') {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="warm-card p-8 text-center space-y-5">
          <div className="w-14 h-14 mx-auto rounded-none bg-mustard-50 border border-mustard-100 text-mustard-700 flex items-center justify-center">
            <Lock className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl text-ink">{t('detail.privateGateTitle')}</h1>
            <p className="text-sm text-ink-secondary">{t('detail.privateGateDesc')}</p>
          </div>
          <Button
            color="primary"
            onPress={handleLoginRedirect}
            className="w-full h-11 rounded-none font-medium"
          >
            {t('detail.privateGateAction')}
          </Button>
        </div>
      </div>
    );
  }

  // Not found / error
  if (!detail || errorCode) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="warm-card p-8 text-center space-y-4">
          <h1 className="font-display text-2xl text-ink">{t('detail.notFoundTitle')}</h1>
          <p className="text-sm text-ink-secondary">{t('detail.notFoundDesc')}</p>
          <Button as={Link} to="/browse" variant="flat" className="rounded-none">
            {t('detail.backToBrowse')}
          </Button>
        </div>
      </div>
    );
  }

  const { meeting } = detail;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      {/* Back link */}
      <Link
        to="/browse"
        className="inline-flex items-center gap-1.5 text-sm text-ink-secondary hover:text-ink transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        {t('detail.backToBrowse')}
      </Link>

      {/* Meeting header card */}
      <section className="warm-card p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Chip
                size="sm"
                variant="flat"
                className={`h-6 text-[11px] font-medium ${
                  meeting.visibility === 'public'
                    ? 'bg-mint-soft text-emerald-600 border border-mint'
                    : 'bg-mustard-50 text-mustard-700 border border-mustard-100'
                }`}
                startContent={
                  meeting.visibility === 'public' ? (
                    <Globe className="w-3 h-3 ml-1" />
                  ) : (
                    <Lock className="w-3 h-3 ml-1" />
                  )
                }
              >
                {meeting.visibility === 'public'
                  ? t('detail.publicBadge')
                  : t('detail.privateBadge')}
              </Chip>

              {isHost && (
                <Chip
                  size="sm"
                  variant="flat"
                  className="bg-emerald-50 text-emerald-700 border border-emerald-200/60 h-6 text-[11px] font-medium"
                >
                  {t('detail.hostBadge')}
                </Chip>
              )}

              <span className="text-xs text-ink-muted inline-flex items-center gap-1">
                <Clock className="w-3 h-3" />
                GMT+8
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-medium text-ink leading-snug">
              {meeting.title}
            </h1>

            {meeting.description && (
              <p className="text-sm text-ink-secondary leading-relaxed whitespace-pre-line">
                {meeting.description}
              </p>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              size="sm"
              variant="bordered"
              isLoading={refreshing}
              onPress={() => loadDetail(true)}
              startContent={!refreshing && <RefreshCw className="w-3.5 h-3.5" />}
              className="rounded-none border-line bg-surface hover:bg-subtle h-9 font-medium"
            >
              {refreshing ? t('detail.refreshing') : t('detail.refreshBtn')}
            </Button>

            <Button
              size="sm"
              color="primary"
              onPress={() => setShareOpen(true)}
              startContent={<Share2 className="w-3.5 h-3.5" />}
              className="rounded-none h-9 font-medium"
            >
              {t('detail.shareBtn')}
            </Button>
          </div>
        </div>

        {/* Meta footer */}
        <div className="pt-3 border-t border-line/70 flex flex-wrap items-center justify-between gap-3 text-xs text-ink-muted">
          <div className="flex items-center gap-2">
            <UserAvatar
              name={meeting.creator.display_name}
              color={meeting.creator.avatar_color}
              size="xs"
            />
            <span className="font-medium text-ink-secondary">
              {meeting.creator.display_name}
            </span>
            <span>·</span>
            <span>{t('detail.participantsCount', { count: totalParticipants })}</span>
          </div>

          <div className="flex items-center gap-2">
            {meeting.visibility === 'public' ? (
              <span className="inline-flex items-center gap-1 text-emerald-600">
                <Radio className="w-3 h-3" />
                {t('detail.realtimeConnected')}
              </span>
            ) : (
              lastUpdated && <span>{t('detail.lastUpdated', { time: lastUpdated })}</span>
            )}
          </div>
        </div>

        {/* Host management toolbar */}
        {isHost && (
          <div className="pt-3 border-t border-line/70 flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="flat"
              onPress={() => openAddSlotsModal(null)}
              startContent={<CalendarPlus className="w-3.5 h-3.5" />}
              className="rounded-none bg-subtle hover:bg-line/70 text-ink h-8 font-medium"
            >
              {t('detail.addSlotsBtn')}
            </Button>
            <Button
              size="sm"
              variant="flat"
              color="danger"
              onPress={() => setConfirmState({ type: 'meeting' })}
              startContent={<Trash2 className="w-3.5 h-3.5" />}
              className="rounded-none h-8 font-medium ml-auto"
            >
              {t('detail.deleteMeetingBtn')}
            </Button>
          </div>
        )}
      </section>

      {/* Private meeting manual refresh reminder */}
      {meeting.visibility === 'private' && (
        <div className="flex items-center justify-between gap-3 bg-mustard-50 border border-mustard-100 text-mustard-700 px-4 py-2.5 rounded-none text-xs sm:text-sm">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 shrink-0" />
            <span>{t('detail.privateRefreshNotice')}</span>
          </div>
          <Button
            size="sm"
            variant="light"
            isLoading={refreshing}
            onPress={() => loadDetail(true)}
            className="text-mustard-700 font-semibold h-7 shrink-0 rounded-none"
          >
            {t('detail.refreshBtn')}
          </Button>
        </div>
      )}

      {/* Mode toggle (Vote / Results) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Tabs
          selectedKey={viewMode}
          onSelectionChange={(k) => setViewMode(k as 'vote' | 'results')}
          radius="none"
          classNames={{
            tabList: 'bg-subtle p-1 border border-ink',
            cursor: 'bg-surface border border-ink/40 shadow-none rounded-none',
          }}
        >
          <Tab key="vote" title={t('detail.tabVote')} />
          <Tab key="results" title={t('detail.tabResults')} />
        </Tabs>

        {!user && meeting.visibility === 'public' && (
          <button
            type="button"
            onClick={handleLoginRedirect}
            className="text-xs text-emerald-600 hover:underline text-left sm:text-right font-medium"
          >
            {t('detail.loginToVote')} →
          </button>
        )}
      </div>

      {/* Slots grouped by date */}
      <AnimatePresence mode="wait">
        <motion.div
          key={viewMode}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={BP_NORMAL}
          className="space-y-4"
        >
          {groupedDates.map(({ date, isPast, slots }) => {
            const formatted = formatDateWithWeekday(date, i18n.language);
            const dayVoteCount = slots.reduce(
              (sum, s) => sum + (votesBySlot.get(s.id)?.length || 0),
              0
            );

            return (
              <section
                key={date}
                className={`warm-card overflow-hidden ${isPast ? 'opacity-70 bg-subtle/40' : ''}`}
              >
                {/* Date header */}
                <div className="px-5 py-3 bg-subtle/50 border-b border-line/70 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="font-medium text-ink font-mono text-sm">{formatted.full}</span>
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

                  {isHost && (
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmState({
                          type: 'day',
                          date,
                          slotCount: slots.length,
                          voteCount: dayVoteCount,
                        })
                      }
                      className="text-xs text-ink-muted hover:text-danger inline-flex items-center gap-1 px-2 py-1 rounded-none hover:bg-danger/10 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{t('detail.deleteDayBtn')}</span>
                    </button>
                  )}
                </div>

                {/* Slots */}
                <div className="divide-y divide-line/20">
                  {slots.map((slot) => {
                    const slotVotes = votesBySlot.get(slot.id) || [];
                    const isMine = Boolean(user && slotVotes.some((v) => v.user_id === user.id));
                    const pct =
                      totalParticipants > 0
                        ? Math.round((slotVotes.length / totalParticipants) * 100)
                        : 0;

                    const visibleVoters = slotVotes.slice(0, 5);
                    const hiddenVoters = slotVotes.slice(5);

                    if (viewMode === 'results') {
                      return (
                        <div key={slot.id} className="p-4 sm:px-5 space-y-2.5">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5">
                              <span className="font-mono font-medium text-ink tabular-nums">
                                {slot.start_time} – {slot.end_time}
                              </span>
                              {isMine && (
                                <Chip
                                  size="sm"
                                  className="bg-mint-soft text-emerald-600 h-5 text-[11px] border border-emerald-500/30"
                                >
                                  {t('detail.selectedYou')}
                                </Chip>
                              )}
                            </div>
                            <span className="font-mono text-xs sm:text-sm font-medium text-ink-secondary tabular-nums">
                              {slotVotes.length === 0
                                ? t('detail.noVotes')
                                : `${t('detail.votesCount', { count: slotVotes.length })} (${pct}%)`}
                            </span>
                          </div>

                          {/* Crisp blueprint animated progress bar */}
                          <div className="w-full h-2.5 bg-subtle border border-ink/40 overflow-hidden">
                            <motion.div
                              initial={{ scaleX: 0 }}
                              animate={{ scaleX: pct / 100 }}
                              transition={BP_BAR}
                              className={`h-full origin-left ${
                                slotVotes.length > 0 ? 'bg-emerald-500' : 'bg-transparent'
                              }`}
                            />
                          </div>

                          {slotVotes.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                              {slotVotes.map((v) => (
                                <span
                                  key={v.id}
                                  className="inline-flex items-center gap-1.5 text-xs bg-subtle border border-ink/30 px-2 py-0.5 rounded-none text-ink-secondary"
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
                        </div>
                      );
                    }

                    // Vote View
                    return (
                      <div
                        key={slot.id}
                        className="flex items-center justify-between gap-3 p-3.5 sm:px-5 hover:bg-subtle/40 transition-colors"
                      >
                        <button
                          type="button"
                          disabled={isPast}
                          onClick={() => handleToggleVote(slot)}
                          className={`flex-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left rounded-none p-2 -m-2 transition-colors ${
                            isPast
                              ? 'cursor-not-allowed'
                              : 'cursor-pointer active:translate-y-px'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <motion.span
                              animate={isMine ? { scale: [1, 0.86, 1.08, 1] } : { scale: 1 }}
                              transition={BP_FAST}
                              className={`w-6 h-6 rounded-none border flex items-center justify-center shrink-0 transition-colors duration-150 ${
                                isMine
                                  ? 'bg-emerald-500 border-ink text-canvas'
                                  : isPast
                                    ? 'bg-subtle border-ink/30 text-transparent'
                                    : 'bg-surface border-ink text-transparent hover:border-emerald-500 hover:bg-mint-soft/50'
                              }`}
                            >
                              <motion.span
                                initial={false}
                                animate={{ scale: isMine ? 1 : 0.3, opacity: isMine ? 1 : 0 }}
                                transition={BP_FAST}
                              >
                                <Check className="w-3.5 h-3.5 stroke-[2.6]" />
                              </motion.span>
                            </motion.span>

                            <div>
                              <div className="font-mono font-medium text-ink tabular-nums">
                                {slot.start_time} – {slot.end_time}
                              </div>
                              <div className="text-[11px] text-ink-muted">
                                {isPast
                                  ? t('detail.pastBadge')
                                  : isMine
                                    ? t('detail.selectedYou')
                                    : t('detail.clickToVote')}
                              </div>
                            </div>
                          </div>

                        {/* Avatar stack */}
                        <div className="flex items-center gap-2 pl-9 sm:pl-0">
                          {slotVotes.length === 0 ? (
                            <span className="text-xs text-ink-muted italic">
                              {t('detail.noVotes')}
                            </span>
                          ) : (
                            <>
                              <div className="flex -space-x-2">
                                {visibleVoters.map((v) => (
                                  <Tooltip key={v.id} content={v.user.display_name} delay={150}>
                                    <div>
                                      <UserAvatar
                                        name={v.user.display_name}
                                        color={v.user.avatar_color}
                                        size="xs"
                                      />
                                    </div>
                                  </Tooltip>
                                ))}
                                {hiddenVoters.length > 0 && (
                                  <Tooltip
                                    content={hiddenVoters
                                      .map((v) => v.user.display_name)
                                      .join(', ')}
                                  >
                                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-subtle border border-line text-[10px] font-semibold text-ink-secondary ring-2 ring-white">
                                      +{hiddenVoters.length}
                                    </span>
                                  </Tooltip>
                                )}
                              </div>
                              <span className="text-xs font-medium text-ink-secondary tabular-nums">
                                {slotVotes.length}
                              </span>
                            </>
                          )}
                        </div>
                      </button>

                      {isHost && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmState({
                              type: 'slot',
                              slot,
                              voteCount: slotVotes.length,
                            })
                          }
                          className="p-2 rounded-none text-ink-muted hover:text-danger hover:bg-danger/10 transition-colors shrink-0"
                          aria-label={t('create.removeSlot')}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
        </motion.div>
      </AnimatePresence>

      {/* Time Suggestions Section */}
      <section className="warm-card p-6 space-y-5">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-medium text-ink flex items-center gap-2">
            <MessageSquarePlus className="w-5 h-5 text-emerald-500" />
            {t('suggestions.title')}
          </h2>
          <p className="text-sm text-ink-secondary">{t('suggestions.subtitle')}</p>
        </div>

        {/* Composer */}
        <div className="space-y-2">
          <Textarea
            placeholder={
              user ? t('suggestions.placeholder') : t('suggestions.loginToSuggest')
            }
            value={suggestionText}
            onValueChange={setSuggestionText}
            maxLength={300}
            minRows={2}
            isDisabled={!user}
            variant="bordered"
            classNames={{
              inputWrapper: 'bg-surface border-line hover:border-line-strong rounded-none',
            }}
          />
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-ink-muted">
              {suggestionText.length} / 300
            </span>
            {user ? (
              <Button
                size="sm"
                color="primary"
                isLoading={submittingSuggestion}
                onPress={handleAddSuggestion}
                className="rounded-none font-medium px-4"
              >
                {t('suggestions.submit')}
              </Button>
            ) : (
              <Button
                size="sm"
                variant="flat"
                onPress={handleLoginRedirect}
                className="rounded-none font-medium"
              >
                {t('nav.login')}
              </Button>
            )}
          </div>
        </div>

        {/* Timeline list */}
        {detail.suggestions.length === 0 ? (
          <p className="text-sm text-ink-muted italic py-2">{t('suggestions.empty')}</p>
        ) : (
          <div className="space-y-3 pt-2 border-t border-line/70">
            {detail.suggestions.map((sg) => {
              const canDelete = Boolean(
                user && (sg.user_id === user.id || isHost)
              );
              return (
                <div
                  key={sg.id}
                  className="p-4 rounded-none bg-subtle/50 border border-line/80 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <UserAvatar
                        name={sg.user.display_name}
                        color={sg.user.avatar_color}
                        size="xs"
                      />
                      <span className="text-sm font-medium text-ink">
                        {sg.user.display_name}
                      </span>
                      <span className="text-[11px] text-ink-muted">
                        {formatDateTimeHK(sg.created_at, i18n.language)}
                      </span>
                    </div>

                    {canDelete && (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({ type: 'suggestion', suggestionId: sg.id })
                        }
                        className="text-xs text-ink-muted hover:text-danger transition-colors"
                      >
                        {t('suggestions.deleteBtn')}
                      </button>
                    )}
                  </div>

                  <p className="text-sm text-ink-secondary leading-relaxed whitespace-pre-line">
                    {sg.content}
                  </p>

                  {isHost && (
                    <div className="pt-1">
                      <Button
                        size="sm"
                        variant="bordered"
                        onPress={() => openAddSlotsModal(sg.content)}
                        startContent={<Plus className="w-3.5 h-3.5" />}
                        className="h-7 rounded-none text-xs border-emerald-200 bg-emerald-50/60 text-emerald-700 hover:bg-emerald-100 font-medium"
                      >
                        {t('suggestions.adoptBtn')}
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Share Modal */}
      <ShareModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        meeting={meeting}
        slots={detail.slots}
      />

      {/* Add Candidate Slots Modal (Host) */}
      <Modal
        isOpen={addSlotsOpen}
        onClose={() => setAddSlotsOpen(false)}
        size="3xl"
        scrollBehavior="inside"
        classNames={{
          base: 'bg-surface border border-line rounded-none',
          header: 'border-b border-line/70',
          footer: 'border-t border-line/70',
        }}
      >
        <ModalContent>
          <ModalHeader className="font-display text-xl text-ink">
            {t('detail.addSlotsModalTitle')}
          </ModalHeader>
          <ModalBody className="py-5 space-y-5">
            {referenceSuggestion && (
              <div className="p-3.5 rounded-none bg-emerald-50 border border-emerald-200/70 space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                  {t('detail.referenceSuggestionLabel')}
                </span>
                <p className="text-sm text-ink leading-relaxed">{referenceSuggestion}</p>
              </div>
            )}

            <div className="space-y-2">
              <label className="text-sm font-medium text-ink">
                {t('detail.dateInputLabel')}
              </label>
              <MultiCalendar selectedDates={newDates} onChange={handleNewDatesChange} />
            </div>

            {newDates.length > 0 && (
              <SlotConfigurator
                dates={newDates}
                slotsByDate={newSlotsByDate}
                granularity={newGranularity}
                onGranularityChange={setNewGranularity}
                onChangeSlotsByDate={setNewSlotsByDate}
                onRemoveDate={(date) => {
                  setNewDates((prev) => prev.filter((d) => d !== date));
                  setNewSlotsByDate((prev) => {
                    const next = { ...prev };
                    delete next[date];
                    return next;
                  });
                }}
                onRemoveDates={(datesToRemove) => {
                  const removeSet = new Set(datesToRemove);
                  setNewDates((prev) => prev.filter((d) => !removeSet.has(d)));
                  setNewSlotsByDate((prev) => {
                    const next = { ...prev };
                    for (const d of datesToRemove) delete next[d];
                    return next;
                  });
                }}
              />
            )}

            {addSlotsError && (
              <p className="text-sm text-danger bg-danger/10 px-3 py-2 rounded-none">
                {addSlotsError}
              </p>
            )}
          </ModalBody>
          <ModalFooter>
            <Button
              variant="flat"
              onPress={() => setAddSlotsOpen(false)}
              className="rounded-none"
            >
              {t('detail.cancel')}
            </Button>
            <Button
              color="primary"
              isLoading={addingSlots}
              onPress={handleConfirmAddSlots}
              className="rounded-none font-medium"
            >
              {t('detail.addSlotsBtn')}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Confirm Delete Modal */}
      <Modal
        isOpen={Boolean(confirmState)}
        onClose={() => setConfirmState(null)}
        placement="center"
        classNames={{
          base: 'bg-surface border border-line rounded-none',
          header: 'border-b border-line/70',
          footer: 'border-t border-line/70',
        }}
      >
        <ModalContent>
          <ModalHeader className="font-display text-xl text-ink">
            {confirmState?.type === 'slot' && t('detail.deleteSlotTitle')}
            {confirmState?.type === 'day' && t('detail.deleteDayTitle')}
            {confirmState?.type === 'meeting' && t('detail.deleteMeetingTitle')}
            {confirmState?.type === 'suggestion' && t('suggestions.deleteConfirmTitle')}
          </ModalHeader>
          <ModalBody className="py-5 space-y-2 text-sm text-ink-secondary">
            {confirmState?.type === 'slot' && (
              <>
                <p>
                  {t('detail.deleteSlotDesc', {
                    date: confirmState.slot.date,
                    start: confirmState.slot.start_time,
                    end: confirmState.slot.end_time,
                  })}
                </p>
                {confirmState.voteCount > 0 && (
                  <p className="text-danger bg-danger/10 px-3 py-2 rounded-none font-medium">
                    {t('detail.deleteSlotVotesWarn', { count: confirmState.voteCount })}
                  </p>
                )}
              </>
            )}
            {confirmState?.type === 'day' && (
              <>
                <p>
                  {t('detail.deleteDayDesc', {
                    date: confirmState.date,
                    slots: confirmState.slotCount,
                  })}
                </p>
                {confirmState.voteCount > 0 && (
                  <p className="text-danger bg-danger/10 px-3 py-2 rounded-none font-medium">
                    {t('detail.deleteDayVotesWarn', { votes: confirmState.voteCount })}
                  </p>
                )}
              </>
            )}
            {confirmState?.type === 'meeting' && (
              <p className="text-danger bg-danger/10 px-3 py-2.5 rounded-none">
                {t('detail.deleteMeetingDesc')}
              </p>
            )}
          </ModalBody>
          <ModalFooter>
            <Button
              variant="flat"
              onPress={() => setConfirmState(null)}
              className="rounded-none"
            >
              {t('detail.cancel')}
            </Button>
            <Button
              color="danger"
              isLoading={confirmLoading}
              onPress={handleConfirmDelete}
              className="rounded-none font-medium"
            >
              {t('detail.confirmDelete')}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </div>
  );
};
