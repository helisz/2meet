import React, { useEffect, useMemo, useState } from 'react';
import { Chip, Input, Skeleton } from '@heroui/react';
import { CalendarDays, CheckCircle2, Globe, Lock, Plus, Search, Users } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { rpcListMeetings } from '../lib/api';
import { isSupabaseConfigured } from '../lib/supabase';
import type { MeetingSummary } from '../types';
import { AppButton } from '../components/AppButton';
import { UserAvatar } from '../components/UserAvatar';
import { UserHoverCard } from '../components/UserHoverCard';

type FilterType = 'all' | 'public' | 'private' | 'joined';

export const BrowsePage: React.FC = () => {
  const { t } = useTranslation();
  const { user, token } = useAuth();
  const navigate = useNavigate();

  const [meetings, setMeetings] = useState<MeetingSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterType>('all');

  useEffect(() => {
    let active = true;
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    rpcListMeetings(token).then((res) => {
      if (!active) return;
      if (res.ok && res.data) {
        setMeetings(res.data);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [token]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return meetings.filter((m) => {
      if (filter === 'public' && m.visibility !== 'public') return false;
      if (filter === 'private' && m.visibility !== 'private') return false;
      if (filter === 'joined' && !m.has_voted && m.creator.id !== user?.id) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        (m.description || '').toLowerCase().includes(q) ||
        m.creator.display_name.toLowerCase().includes(q)
      );
    });
  }, [meetings, search, filter, user?.id]);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-bold text-ink">{t('browse.title')}</h1>
          <p className="text-sm text-ink-secondary">{t('browse.subtitle')}</p>
        </div>

        <AppButton
          intent="primary"
          size="md"
          onPress={() => navigate('/create')}
          startContent={<Plus className="w-4 h-4" />}
          className="self-start sm:self-auto"
        >
          {t('browse.createBtn')}
        </AppButton>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <Input
          placeholder={t('browse.searchPlaceholder')}
          value={search}
          onValueChange={setSearch}
          startContent={<Search className="w-4 h-4 text-ink-muted" />}
          variant="bordered"
          className="sm:max-w-xs"
          classNames={{
            inputWrapper: 'bg-surface border-line-btn hover:border-line-btn-hover rounded-[10px]',
          }}
        />

        <div className="flex flex-wrap gap-1 bg-subtle/80 border border-line-btn p-1 rounded-[10px] self-start">
          {(
            [
              { key: 'all', label: t('browse.filterAll') },
              { key: 'public', label: t('browse.filterPublic') },
              { key: 'private', label: t('browse.filterPrivate') },
              ...(user ? [{ key: 'joined', label: t('browse.filterJoined') }] : []),
            ] as Array<{ key: FilterType; label: string }>
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(item.key)}
              className={`px-3 py-1.5 rounded-[8px] text-xs font-medium transition-colors ${
                filter === item.key
                  ? 'bg-emerald-500 text-[#FAFDFB] border border-emerald-700'
                  : 'text-ink-secondary hover:text-ink hover:bg-surface/60 border border-transparent'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="warm-card p-5 space-y-3">
              <Skeleton className="h-6 w-2/3 rounded-[10px]" />
              <Skeleton className="h-4 w-full rounded-[10px]" />
              <Skeleton className="h-4 w-1/2 rounded-[10px]" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="warm-card py-16 px-6 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-[10px] bg-subtle border border-line flex items-center justify-center text-ink-muted">
            <CalendarDays className="w-7 h-7 stroke-[1.6]" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-xl text-ink">{t('browse.emptyTitle')}</h2>
            <p className="text-sm text-ink-secondary max-w-sm mx-auto">
              {t('browse.emptyDesc')}
            </p>
          </div>
          <AppButton
            intent="primary"
            size="md"
            onPress={() => navigate('/create')}
            startContent={<Plus className="w-4 h-4" />}
          >
            {t('browse.emptyAction')}
          </AppButton>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((m) => (
            <Link
              key={m.id}
              to={`/meetings/${m.id}`}
              className="warm-card-interactive p-5 flex flex-col justify-between gap-4 group"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-display text-xl font-bold text-ink group-hover:text-emerald-600 transition-colors line-clamp-2">
                    {m.title}
                  </h2>
                  <Chip
                    size="sm"
                    variant="flat"
                    className={`shrink-0 h-6 text-[11px] font-medium ${
                      m.visibility === 'public'
                        ? 'bg-mint-soft text-emerald-600 border border-mint'
                        : 'bg-mustard-50 text-mustard-700 border border-mustard-100'
                    }`}
                    startContent={
                      m.visibility === 'public' ? (
                        <Globe className="w-3 h-3 ml-1" />
                      ) : (
                        <Lock className="w-3 h-3 ml-1" />
                      )
                    }
                  >
                    {m.visibility === 'public'
                      ? t('browse.publicBadge')
                      : t('browse.privateBadge')}
                  </Chip>
                </div>

                {m.description && (
                  <p className="text-[1em] text-ink-secondary line-clamp-2 leading-relaxed">
                    {m.description}
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-line flex items-center justify-between gap-3 text-xs text-ink-muted">
                <UserHoverCard user={m.creator}>
                  <div className="flex items-center gap-2 min-w-0">
                    <UserAvatar
                      name={m.creator.display_name}
                      color={m.creator.avatar_color}
                      size="xs"
                    />
                    <span className="truncate font-medium text-ink-secondary hover:text-ink transition-colors">
                      {m.creator.display_name}
                    </span>
                  </div>
                </UserHoverCard>

                <div className="flex items-center gap-3 shrink-0">
                  {m.has_voted && (
                    <span className="inline-flex items-center gap-1 text-emerald-600 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {t('browse.votedBadge')}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="w-3.5 h-3.5" />
                    {t('browse.slotCount', { count: m.slot_count })}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" />
                    {t('browse.participantCount', { count: m.participant_count })}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
