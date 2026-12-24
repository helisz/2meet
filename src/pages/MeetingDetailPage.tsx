import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Chip,
  Input,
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
import { BP_FAST, BP_NORMAL } from '../lib/motion';
import { AppButton } from '../components/AppButton';
import { ResultsPanel } from '../components/ResultsPanel';
import { UserHoverCard } from '../components/UserHoverCard';
import {
  ArrowLeft,
  CalendarPlus,
  Check,
  Globe,
  Lock,
  MessageSquarePlus,
  Pencil,
  Plus,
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
  rpcHostDeleteGuestVotes,
  rpcToggleVote,
  rpcUpdateMeeting,
} from '../lib/api';
import {
  formatDateTimeHK,
  formatDateWithWeekday,
  getNowTimeHK,
  isPastDateHK,
  isValidDateStr,
  timeToMinutes,
} from '../lib/date';
import type { MeetingDetail, Slot, SlotInput, UserPublic, Vote } from '../types';
import { UserAvatar } from '../components/UserAvatar';
import { ShareModal } from '../components/ShareModal';
import { GuestVoteModal } from '../components/GuestVoteModal';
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
  const { user, token, isGuest, createGuest } = useAuth();
  const navigate = useNavigate();

  const [detail, setDetail] = useState<MeetingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>('');
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'vote' | 'results'>('vote');
  const [shareOpen, setShareOpen] = useState(false);
  const [guestModalOpen, setGuestModalOpen] = useState(false);
  const [pendingVoteSlot, setPendingVoteSlot] = useState<Slot | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  // Edit meeting modal (host only)
  const [editOpen, setEditOpen] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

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

  // Track pending optimistic vote toggles to avoid refresh clobbering local state
  const pendingSlotIdsRef = useRef<Set<string>>(new Set());
  // Guard against out-of-order responses overwriting newer meeting loads
  const loadSeqRef = useRef(0);

  const loadDetail = useCallback(
    async (silent = false) => {
      if (!id) return;
      const seq = ++loadSeqRef.current;
      if (silent) setRefreshing(true);
      else setLoading(true);
      setErrorCode(null);

      const res = await rpcGetMeetingDetail(id, token);
      if (seq !== loadSeqRef.current) return;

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

  const openEditModal = () => {
    if (!detail) return;
    setEditTitle(detail.meeting.title);
    setEditDesc(detail.meeting.description || '');
    setEditError(null);
    setEditOpen(true);
  };

  const handleSaveEdit = async () => {
    if (!token || !detail) return;
    const trimmedTitle = editTitle.trim();
    if (!trimmedTitle) {
      setEditError(t('create.errors.titleRequired'));
      return;
    }
    setEditError(null);
    setEditSaving(true);
    const res = await rpcUpdateMeeting(token, detail.meeting.id, trimmedTitle, editDesc.trim());
    setEditSaving(false);

    if (res.ok && res.data) {
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              meeting: {
                ...prev.meeting,
                title: res.data!.title,
                description: res.data!.description,
              },
            }
          : prev
      );
      addToast({ title: t('detail.meetingUpdatedToast'), color: 'success' });
      setEditOpen(false);
    } else {
      setEditError(t(`errors.${res.error || 'GENERIC'}`, t('errors.GENERIC')));
    }
  };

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

  // Optimistic Vote Toggle (supports overrideAuth right after guest creation)
  const handleToggleVote = async (
    slot: Slot,
    overrideAuth?: { user: UserPublic; token: string }
  ) => {
    if (isPastDateHK(slot.date)) return;
    const activeUser = overrideAuth?.user ?? user;
    const activeToken = overrideAuth?.token ?? token;

    if (!activeUser || !activeToken) {
      if (detail?.meeting.visibility === 'public') {
        setPendingVoteSlot(slot);
        setGuestModalOpen(true);
        return;
      }
      handleLoginRedirect();
      return;
    }
    if (!detail) return;

    const currentVotes = votesBySlot.get(slot.id) || [];
    const alreadyVoted = currentVotes.some((v) => v.user_id === activeUser.id);

    const prevVotesSnapshot = detail.votes;
    pendingSlotIdsRef.current.add(slot.id);

    // Apply optimistic update immediately
    setDetail((prev) => {
      if (!prev) return prev;
      if (alreadyVoted) {
        return {
          ...prev,
          votes: prev.votes.filter(
            (v) => !(v.slot_id === slot.id && v.user_id === activeUser.id)
          ),
        };
      }
      const optimisticVote: Vote = {
        id: `temp-${Date.now()}`,
        slot_id: slot.id,
        user_id: activeUser.id,
        created_at: new Date().toISOString(),
        user: activeUser,
      };
      return {
        ...prev,
        votes: [...prev.votes, optimisticVote],
      };
    });

    const res = await rpcToggleVote(activeToken, slot.id);
    pendingSlotIdsRef.current.delete(slot.id);

    if (!res.ok) {
      // Revert on failure
      setDetail((prev) => (prev ? { ...prev, votes: prevVotesSnapshot } : prev));
      if (res.error === 'GUEST_NAME_TAKEN') {
        addToast({ title: t('guest.errors.GUEST_NAME_TAKEN'), color: 'warning' });
      } else {
        addToast({ title: t('detail.voteError'), color: 'danger' });
      }
      return;
    }

    if (res.data?.voted && res.data.vote) {
      const serverVote = res.data.vote;
      setDetail((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          votes: [
            ...prev.votes.filter((v) => !(v.slot_id === slot.id && v.user_id === activeUser.id)),
            serverVote,
          ],
        };
      });
    }
  };

  const handleConfirmGuest = async (
    displayName: string,
    avatarColor: string
  ): Promise<string | null> => {
    if (!detail) return 'GENERIC';
    const res = await createGuest({
      display_name: displayName,
      meeting_id: detail.meeting.id,
      avatar_color: avatarColor,
    });
    if (!res.ok || !res.data) {
      return res.error || 'GENERIC';
    }

    const slotToVote = pendingVoteSlot;
    setGuestModalOpen(false);
    setPendingVoteSlot(null);

    if (slotToVote) {
      await handleToggleVote(slotToVote, {
        user: res.data.user,
        token: res.data.token,
      });
    }
    return null;
  };

  const handleDeleteGuestVotes = async (guestUser: UserPublic) => {
    if (!token || !detail || !isHost) return;
    const res = await rpcHostDeleteGuestVotes(token, detail.meeting.id, guestUser.id);
    if (res.ok) {
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              votes: prev.votes.filter((v) => v.user_id !== guestUser.id),
            }
          : prev
      );
      addToast({
        title: t('guest.deleteVotesSuccess', { name: guestUser.display_name }),
        color: 'success',
      });
    } else {
      addToast({ title: t('errors.GENERIC'), color: 'danger' });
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
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <Skeleton className="h-8 w-1/3 rounded-[10px]" />
        <Skeleton className="h-24 w-full rounded-[10px]" />
        <Skeleton className="h-64 w-full rounded-[10px]" />
      </div>
    );
  }

  // Private gate
  if (errorCode === 'UNAUTHORIZED_PRIVATE') {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="warm-card p-8 text-center space-y-5">
          <div className="w-14 h-14 mx-auto rounded-[10px] bg-mustard-50 border border-mustard-100 text-mustard-700 flex items-center justify-center">
            <Lock className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl text-ink">{t('detail.privateGateTitle')}</h1>
            <p className="text-sm text-ink-secondary">{t('detail.privateGateDesc')}</p>
          </div>
          <AppButton
            intent="primary"
            size="lg"
            onPress={handleLoginRedirect}
            className="w-full"
          >
            {t('detail.privateGateAction')}
          </AppButton>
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
          <AppButton intent="secondary" size="md" onPress={() => navigate('/browse')}>
            {t('detail.backToBrowse')}
          </AppButton>
        </div>
      </div>
    );
  }

  const { meeting } = detail;

  return (
    <div className="max-w-5xl min-[1600px]:max-w-[1600px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Back link */}
      <Link
        to="/browse"
        className="inline-flex items-center gap-1.5 text-sm text-ink-secondary hover:text-ink transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        {t('detail.backToBrowse')}
      </Link>

      {/* Responsive layout: single column <1600px; 2/3 left (detail + suggestions) & 1/3 right (vote/results) >=1600px */}
      <div className="flex flex-col gap-6 min-[1600px]:grid min-[1600px]:grid-cols-3 min-[1600px]:grid-rows-[auto_1fr] min-[1600px]:gap-6 min-[1600px]:items-start">
      {/* Meeting header card */}
      <section className="warm-card p-5 sm:p-6 space-y-4 min-[1600px]:col-span-2 min-[1600px]:col-start-1 min-[1600px]:row-start-1">
        {/* Top row: Badges (left) + Share action (right) on the exact same row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Chip
              size="sm"
              variant="flat"
              className={`h-6 text-[11px] font-medium ${
                meeting.visibility === 'public'
                  ? 'bg-mint-soft text-emerald-700 border border-emerald-400/50'
                  : 'bg-mustard-50 text-mustard-700 border border-mustard-600/40'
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
                className="bg-emerald-50 text-emerald-700 border border-emerald-400/50 h-6 text-[11px] font-medium"
              >
                {t('detail.hostBadge')}
              </Chip>
            )}
          </div>

          {/* Desktop action: same row as badges */}
          <div className="hidden sm:flex flex-wrap items-center gap-2 shrink-0">
            <AppButton
              intent="primary"
              size="sm"
              onPress={() => setShareOpen(true)}
              startContent={<Share2 className="w-3.5 h-3.5" />}
            >
              {t('detail.shareBtn')}
            </AppButton>
          </div>
        </div>

        {/* Full-width title and description */}
        <div className="space-y-2.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-ink leading-snug">
            {meeting.title}
          </h1>

          {meeting.description && (
            <p className="text-[1em] text-ink-secondary leading-relaxed whitespace-pre-line">
              {meeting.description}
            </p>
          )}
        </div>

        {/* Mobile action: placed at bottom of meeting body */}
        <div className="flex sm:hidden items-center gap-2 pt-1">
          <AppButton
            intent="primary"
            size="sm"
            onPress={() => setShareOpen(true)}
            startContent={<Share2 className="w-3.5 h-3.5" />}
            className="w-full"
          >
            {t('detail.shareBtn')}
          </AppButton>
        </div>

        {/* Meta footer */}
        <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-3 text-xs text-ink-muted">
          <div className="flex items-center gap-2">
            <UserHoverCard user={meeting.creator}>
              <span className="inline-flex items-center gap-2 cursor-default">
                <UserAvatar
                  name={meeting.creator.display_name}
                  color={meeting.creator.avatar_color}
                  size="xs"
                />
                <span className="font-medium text-ink-secondary hover:text-ink transition-colors">
                  {meeting.creator.display_name}
                </span>
              </span>
            </UserHoverCard>
            <span>·</span>
            <span>{t('detail.participantsCount', { count: totalParticipants })}</span>
          </div>

          <div className="flex items-center gap-2">
            {lastUpdated && <span>{t('detail.lastUpdated', { time: lastUpdated })}</span>}
          </div>
        </div>

        {/* Host management toolbar (left-aligned: Edit -> Add candidate slots -> Delete meeting) */}
        {isHost && (
          <div className="pt-3 border-t border-line flex flex-wrap items-center gap-2">
            <AppButton
              intent="secondary"
              size="sm"
              onPress={openEditModal}
              startContent={<Pencil className="w-3.5 h-3.5" />}
            >
              {t('detail.editMeetingBtn')}
            </AppButton>
            <AppButton
              intent="secondary"
              size="sm"
              onPress={() => openAddSlotsModal(null)}
              startContent={<CalendarPlus className="w-3.5 h-3.5" />}
            >
              {t('detail.addSlotsBtn')}
            </AppButton>
            <AppButton
              intent="danger"
              size="sm"
              onPress={() => setConfirmState({ type: 'meeting' })}
              startContent={<Trash2 className="w-3.5 h-3.5" />}
            >
              {t('detail.deleteMeetingBtn')}
            </AppButton>
          </div>
        )}
      </section>

      {/* Vote / Results column (right 1/3 on >=1600px) */}
      <div className="space-y-4 min-[1600px]:col-span-1 min-[1600px]:col-start-3 min-[1600px]:row-start-1 min-[1600px]:row-span-2 min-w-0">
      {/* Mode toggle (Vote / Results) + Primary Refresh button on the same row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          selectedKey={viewMode}
          onSelectionChange={(k) => setViewMode(k as 'vote' | 'results')}
          radius="md"
          classNames={{
            tabList: 'bg-subtle p-1 border border-line',
            cursor: 'bg-surface border border-line shadow-none rounded-[10px]',
          }}
        >
          <Tab key="vote" title={t('detail.tabVote')} />
          <Tab key="results" title={t('detail.tabResults')} />
        </Tabs>

        <AppButton
          intent="primary"
          size="sm"
          isLoading={refreshing}
          onPress={() => loadDetail(true)}
          startContent={!refreshing && <RefreshCw className="w-3.5 h-3.5" />}
          className="shrink-0"
        >
          {refreshing ? t('detail.refreshing') : t('detail.refreshBtn')}
        </AppButton>
      </div>

      {/* Slots view: Vote vs Results */}
      <AnimatePresence mode="wait">
        {viewMode === 'results' ? (
          <motion.div
            key="results"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={BP_NORMAL}
          >
            <ResultsPanel
              slots={detail.slots}
              votes={detail.votes}
              currentUserId={user?.id}
              onDeleteGuestVotes={isHost ? handleDeleteGuestVotes : undefined}
            />
          </motion.div>
        ) : (
        <motion.div
          key="vote"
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
                className={`warm-card overflow-hidden ${isPast ? 'opacity-50 bg-subtle/60 text-ink-muted' : ''}`}
              >
                {/* Compact date header */}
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
                      className="text-xs text-ink-muted hover:text-signal inline-flex items-center gap-1 px-2 py-1 rounded-[8px] hover:bg-signal-50 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{t('detail.deleteDayBtn')}</span>
                    </button>
                  )}
                </div>

                {/* Compact single-row slots */}
                <div className="divide-y divide-line/70">
                  {slots.map((slot) => {
                    const slotVotes = votesBySlot.get(slot.id) || [];
                    const isMine = Boolean(user && slotVotes.some((v) => v.user_id === user.id));
                    const visibleVoters = slotVotes.slice(0, 6);
                    const hiddenVoters = slotVotes.slice(6);

                    return (
                      <div
                        key={slot.id}
                        className={`flex items-center justify-between gap-2 px-4 py-2.5 transition-colors ${
                          isMine && !isPast
                            ? 'bg-emerald-50/60 hover:bg-emerald-50'
                            : 'hover:bg-subtle/50'
                        }`}
                      >
                        <button
                          type="button"
                          disabled={isPast}
                          onClick={() => handleToggleVote(slot)}
                          className={`flex-1 flex items-center justify-between gap-3 text-left min-w-0 ${
                            isPast ? 'cursor-not-allowed' : 'cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <motion.span
                              animate={isMine ? { scale: [1, 0.88, 1.08, 1] } : { scale: 1 }}
                              transition={BP_FAST}
                              className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors duration-150 ${
                                isMine
                                  ? 'bg-emerald-500 border-emerald-600 text-white'
                                  : isPast
                                    ? 'bg-subtle border-line text-transparent'
                                    : 'bg-surface border-line-btn text-transparent hover:border-emerald-500'
                              }`}
                            >
                              <motion.span
                                initial={false}
                                animate={{ scale: isMine ? 1 : 0.3, opacity: isMine ? 1 : 0 }}
                                transition={BP_FAST}
                              >
                                <Check className="w-3 h-3 stroke-[2.8]" />
                              </motion.span>
                            </motion.span>

                            <span className="font-mono text-sm font-medium text-ink tabular-nums whitespace-nowrap">
                              {slot.start_time} – {slot.end_time}
                            </span>
                          </div>

                          {/* Right: Compact avatar stack + count */}
                          <div className="flex items-center gap-2 shrink-0">
                            {slotVotes.length === 0 ? (
                              <span className="text-xs text-ink-muted">
                                {t('detail.noVotes')}
                              </span>
                            ) : (
                              <>
                                <div className="flex -space-x-1.5">
                                  {visibleVoters.map((v) => (
                                    <UserHoverCard
                                      key={v.id}
                                      user={v.user}
                                      onDeleteGuestVotes={
                                        isHost ? handleDeleteGuestVotes : undefined
                                      }
                                    >
                                      <div>
                                        <UserAvatar
                                          name={v.user.display_name}
                                          color={v.user.avatar_color}
                                          size="xs"
                                        />
                                      </div>
                                    </UserHoverCard>
                                  ))}
                                  {hiddenVoters.length > 0 && (
                                    <Tooltip
                                      content={hiddenVoters
                                        .map((v) => v.user.display_name)
                                        .join(', ')}
                                    >
                                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-subtle border border-line-btn text-[10px] font-mono font-semibold text-ink-secondary ring-2 ring-white">
                                        +{hiddenVoters.length}
                                      </span>
                                    </Tooltip>
                                  )}
                                </div>
                                <span className="font-mono text-xs font-semibold text-ink-secondary tabular-nums min-w-[18px] text-right">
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
                            className="p-1.5 rounded-[8px] text-ink-muted hover:text-signal hover:bg-signal-50 transition-colors shrink-0"
                            aria-label={t('create.removeSlot')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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
        )}
      </AnimatePresence>
      </div>

      {/* Time Suggestions Section (left 2/3 below meeting detail on >=1600px) */}
      <section className="warm-card p-6 space-y-5 min-[1600px]:col-span-2 min-[1600px]:col-start-1 min-[1600px]:row-start-2">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-bold text-ink flex items-center gap-2">
            <MessageSquarePlus className="w-5 h-5 text-emerald-500" />
            {t('suggestions.title')}
          </h2>
          <p className="text-sm text-ink-secondary">{t('suggestions.subtitle')}</p>
        </div>

        {/* Composer */}
        <div className="space-y-2">
          <Textarea
            aria-label={t('suggestions.title')}
            placeholder={
              !user
                ? t('suggestions.loginToSuggest')
                : isGuest
                  ? t('guest.noSuggestions')
                  : undefined
            }
            value={suggestionText}
            onValueChange={setSuggestionText}
            maxLength={300}
            minRows={2}
            isDisabled={!user || isGuest}
            variant="bordered"
            classNames={{
              inputWrapper: 'bg-surface border-line hover:border-line-strong rounded-[10px]',
            }}
          />
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-ink-muted">
              {suggestionText.length} / 300
            </span>
            {user && !isGuest ? (
              <AppButton
                intent="primary"
                size="sm"
                isLoading={submittingSuggestion}
                onPress={handleAddSuggestion}
              >
                {t('suggestions.submit')}
              </AppButton>
            ) : (
              <AppButton
                intent="secondary"
                size="sm"
                onPress={handleLoginRedirect}
              >
                {t('nav.login')}
              </AppButton>
            )}
          </div>
        </div>

        {/* Timeline list */}
        {detail.suggestions.length === 0 ? (
          <p className="text-sm text-ink-muted italic py-2">{t('suggestions.empty')}</p>
        ) : (
          <div className="space-y-3 pt-2 border-t border-line">
            {detail.suggestions.map((sg) => {
              const canDelete = Boolean(
                user && (sg.user_id === user.id || isHost)
              );
              return (
                <div
                  key={sg.id}
                  className="p-4 rounded-[10px] bg-subtle/50 border border-line space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <UserHoverCard user={sg.user}>
                        <span className="inline-flex items-center gap-2 cursor-default">
                          <UserAvatar
                            name={sg.user.display_name}
                            color={sg.user.avatar_color}
                            size="xs"
                          />
                          <span className="text-sm font-medium text-ink hover:text-emerald-700 transition-colors">
                            {sg.user.display_name}
                          </span>
                        </span>
                      </UserHoverCard>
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
                        className="text-xs text-ink-muted hover:text-signal transition-colors"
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
                      <AppButton
                        intent="secondary"
                        size="sm"
                        onPress={() => openAddSlotsModal(sg.content)}
                        startContent={<Plus className="w-3.5 h-3.5" />}
                      >
                        {t('suggestions.adoptBtn')}
                      </AppButton>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
      </div>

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
          base: 'bg-surface border border-line rounded-[14px] shadow-card',
          header: 'border-b border-line',
          footer: 'border-t border-line',
        }}
      >
        <ModalContent>
          <ModalHeader className="font-display text-xl text-ink">
            {t('detail.addSlotsModalTitle')}
          </ModalHeader>
          <ModalBody className="py-5 space-y-5">
            {referenceSuggestion && (
              <div className="p-3.5 rounded-[10px] bg-emerald-50 border border-emerald-200/70 space-y-1">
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
              />
            )}

            {addSlotsError && (
              <p className="text-sm text-danger bg-danger/10 px-3 py-2 rounded-[10px]">
                {addSlotsError}
              </p>
            )}
          </ModalBody>
          <ModalFooter>
            <AppButton
              intent="secondary"
              size="md"
              onPress={() => setAddSlotsOpen(false)}
            >
              {t('detail.cancel')}
            </AppButton>
            <AppButton
              intent="primary"
              size="md"
              isLoading={addingSlots}
              onPress={handleConfirmAddSlots}
            >
              {t('detail.addSlotsBtn')}
            </AppButton>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Confirm Delete Modal */}
      <Modal
        isOpen={Boolean(confirmState)}
        onClose={() => setConfirmState(null)}
        placement="center"
        classNames={{
          base: 'bg-surface border border-line rounded-[14px] shadow-card',
          header: 'border-b border-line',
          footer: 'border-t border-line',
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
                  <p className="text-danger bg-danger/10 px-3 py-2 rounded-[10px] font-medium">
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
                  <p className="text-danger bg-danger/10 px-3 py-2 rounded-[10px] font-medium">
                    {t('detail.deleteDayVotesWarn', { votes: confirmState.voteCount })}
                  </p>
                )}
              </>
            )}
            {confirmState?.type === 'meeting' && (
              <p className="text-danger bg-danger/10 px-3 py-2.5 rounded-[10px]">
                {t('detail.deleteMeetingDesc')}
              </p>
            )}
          </ModalBody>
          <ModalFooter>
            <AppButton
              intent="secondary"
              size="md"
              onPress={() => setConfirmState(null)}
            >
              {t('detail.cancel')}
            </AppButton>
            <AppButton
              intent="danger"
              size="md"
              isLoading={confirmLoading}
              onPress={handleConfirmDelete}
            >
              {t('detail.confirmDelete')}
            </AppButton>
          </ModalFooter>
        </ModalContent>
      </Modal>
      {/* Edit Meeting Modal (Host only) */}
      <Modal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        size="lg"
        placement="center"
        classNames={{
          base: 'bg-surface border border-line rounded-[14px] shadow-card',
          header: 'border-b border-line',
          footer: 'border-t border-line',
        }}
      >
        <ModalContent>
          <ModalHeader className="font-display text-xl text-ink">
            {t('detail.editMeetingTitle')}
          </ModalHeader>
          <ModalBody className="py-5 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="edit-meeting-title" className="block text-sm font-medium text-ink">
                {t('create.meetingTitle')} <span className="text-signal">*</span>
              </label>
              <Input
                id="edit-meeting-title"
                aria-label={t('create.meetingTitle')}
                value={editTitle}
                onValueChange={(val) => {
                  setEditTitle(val);
                  if (editError) setEditError(null);
                }}
                maxLength={200}
                variant="bordered"
                classNames={{
                  inputWrapper: 'bg-surface border border-line rounded-[10px] h-10 shadow-none',
                }}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="edit-meeting-desc" className="block text-sm font-medium text-ink">
                {t('create.meetingDesc')}
              </label>
              <Textarea
                id="edit-meeting-desc"
                aria-label={t('create.meetingDesc')}
                value={editDesc}
                onValueChange={setEditDesc}
                maxLength={1000}
                minRows={4}
                maxRows={10}
                variant="bordered"
                classNames={{
                  inputWrapper: 'bg-surface border border-line rounded-[10px] shadow-none',
                }}
              />
              <div className="text-right text-[11px] text-ink-muted">
                {editDesc.length} / 1000
              </div>
            </div>

            {editError && (
              <p className="text-sm text-signal bg-signal-50 border border-signal rounded-[10px] px-3 py-2">
                {editError}
              </p>
            )}
          </ModalBody>
          <ModalFooter>
            <AppButton
              intent="secondary"
              size="md"
              onPress={() => setEditOpen(false)}
              isDisabled={editSaving}
            >
              {t('detail.cancel')}
            </AppButton>
            <AppButton
              intent="primary"
              size="md"
              isLoading={editSaving}
              onPress={handleSaveEdit}
            >
              {t('detail.editMeetingSave')}
            </AppButton>
          </ModalFooter>
        </ModalContent>
      </Modal>

      <GuestVoteModal
        isOpen={guestModalOpen}
        onClose={() => {
          setGuestModalOpen(false);
          setPendingVoteSlot(null);
        }}
        onLoginClick={() => {
          setGuestModalOpen(false);
          setPendingVoteSlot(null);
          handleLoginRedirect();
        }}
        onConfirmGuest={handleConfirmGuest}
      />
    </div>
  );
};
