import React, { useEffect, useState } from 'react';
import { Input, Switch, Textarea, addToast } from '@heroui/react';
import { ArrowLeft, ArrowRight, Check, Globe, Lock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { rpcCreateMeeting } from '../lib/api';
import { timeToMinutes } from '../lib/date';
import type { SlotInput, Visibility } from '../types';
import { AppButton } from '../components/AppButton';
import { MultiCalendar } from '../components/MultiCalendar';
import {
  SlotConfigurator,
  createDraftRange,
  type TimeRangeDraft,
} from '../components/SlotConfigurator';

const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

function getWeekdayIndex(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export const CreateMeetingPage: React.FC = () => {
  const { t } = useTranslation();
  const { user, token, initializing } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2>(1);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<Visibility>('public');
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [workingDays, setWorkingDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [autoVoteCreator, setAutoVoteCreator] = useState(true);

  const [granularity, setGranularity] = useState<15 | 30>(30);
  const [slotsByDate, setSlotsByDate] = useState<Record<string, TimeRangeDraft[]>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const weekdaysShort = t('create.weekdaysShort', { returnObjects: true }) as string[];
  const offDaysSelected = selectedDates.filter(
    (d) => !workingDays.includes(getWeekdayIndex(d))
  );

  const toggleWorkingDay = (dayIdx: number) => {
    setWorkingDays((prev) =>
      prev.includes(dayIdx) ? prev.filter((d) => d !== dayIdx) : [...prev, dayIdx]
    );
  };

  const handleRemoveOffDays = () => {
    if (offDaysSelected.length === 0) return;
    const offSet = new Set(offDaysSelected);
    setSelectedDates((prev) => prev.filter((d) => !offSet.has(d)));
    setSlotsByDate((prev) => {
      const next = { ...prev };
      for (const d of offDaysSelected) delete next[d];
      return next;
    });
  };

  useEffect(() => {
    if (!initializing && !user) {
      navigate('/login?redirect=/create', { replace: true });
    }
  }, [user, initializing, navigate]);

  // Keep slotsByDate synced with selectedDates (adding default slot for newly selected dates)
  const handleDatesChange = (dates: string[]) => {
    setSelectedDates(dates);
    setSlotsByDate((prev) => {
      const next: Record<string, TimeRangeDraft[]> = {};
      for (const d of dates) {
        next[d] = prev[d]?.length ? prev[d] : [createDraftRange('14:00', '16:00')];
      }
      return next;
    });
  };

  const handleNextStep = () => {
    setError(null);
    if (!title.trim()) {
      setError(t('create.errors.titleRequired'));
      return;
    }
    if (selectedDates.length === 0) {
      setError(t('create.errors.datesRequired'));
      return;
    }
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async () => {
    setError(null);
    if (!token) {
      navigate('/login?redirect=/create');
      return;
    }

    const flatSlots: SlotInput[] = [];
    for (const date of selectedDates) {
      const ranges = slotsByDate[date] || [];
      if (ranges.length === 0) {
        setError(t('create.errors.slotsRequired'));
        return;
      }
      for (const r of ranges) {
        if (timeToMinutes(r.end_time) <= timeToMinutes(r.start_time)) {
          setError(t('create.errors.invalidRange'));
          return;
        }
        flatSlots.push({
          date,
          start_time: r.start_time,
          end_time: r.end_time,
        });
      }
    }

    setSubmitting(true);
    const res = await rpcCreateMeeting(token, {
      title: title.trim(),
      description: description.trim(),
      visibility,
      granularity_minutes: granularity,
      slots: flatSlots,
      auto_vote_creator: autoVoteCreator,
    });
    setSubmitting(false);

    if (res.ok && res.data?.meeting_id) {
      addToast({ title: t('app.name') + ' ✓', color: 'success' });
      navigate(`/meetings/${res.data.meeting_id}`);
    } else {
      setError(t(`errors.${res.error || 'GENERIC'}`, t('errors.GENERIC')));
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Page Title & Step Indicator */}
      <div className="space-y-4">
        <h1 className="font-display text-3xl font-bold text-ink">{t('create.title')}</h1>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span
              className={`w-7 h-7 rounded-full text-xs font-semibold flex items-center justify-center transition-colors ${
                step === 1
                  ? 'bg-emerald-500 text-white'
                  : 'bg-emerald-600 text-white'
              }`}
            >
              {step > 1 ? <Check className="w-3.5 h-3.5" /> : '1'}
            </span>
            <span className={`text-sm font-medium ${step === 1 ? 'text-ink' : 'text-ink-muted'}`}>
              {t('create.step1Label')}
            </span>
          </div>

          <div className="h-px w-8 bg-line-strong" />

          <div className="flex items-center gap-2">
            <span
              className={`w-7 h-7 rounded-full text-xs font-semibold flex items-center justify-center transition-colors ${
                step === 2
                  ? 'bg-emerald-500 text-white'
                  : 'bg-subtle text-ink-muted border border-line'
              }`}
            >
              2
            </span>
            <span className={`text-sm font-medium ${step === 2 ? 'text-ink' : 'text-ink-muted'}`}>
              {t('create.step2Label')}
            </span>
          </div>
        </div>
      </div>

      {step === 1 ? (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Left: Form fields */}
          <div className="lg:col-span-3 warm-card p-6 space-y-5">
            <div className="space-y-1.5">
              <label htmlFor="meeting-title" className="block text-sm font-medium text-ink">
                {t('create.meetingTitle')} <span className="text-signal">*</span>
              </label>
              <Input
                id="meeting-title"
                aria-label={t('create.meetingTitle')}
                value={title}
                onValueChange={setTitle}
                maxLength={200}
                variant="bordered"
                classNames={{
                  inputWrapper: 'bg-surface border-line hover:border-line-strong rounded-[10px]',
                }}
              />
              <div className="text-right font-mono text-[11px] text-ink-muted">
                {title.length} / 200
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="meeting-desc" className="block text-sm font-medium text-ink">
                {t('create.meetingDesc')}
              </label>
              <Textarea
                id="meeting-desc"
                aria-label={t('create.meetingDesc')}
                value={description}
                onValueChange={setDescription}
                maxLength={1000}
                minRows={3}
                variant="bordered"
                classNames={{
                  inputWrapper: 'bg-surface border-line hover:border-line-strong rounded-[10px]',
                }}
              />
              <div className="text-right font-mono text-[11px] text-ink-muted">
                {description.length} / 1000
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-ink-secondary">
                {t('create.visibility')}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(
                  [
                    {
                      value: 'public' as const,
                      title: t('create.publicTitle'),
                      desc: t('create.publicDesc'),
                      icon: Globe,
                    },
                    {
                      value: 'private' as const,
                      title: t('create.privateTitle'),
                      desc: t('create.privateDesc'),
                      icon: Lock,
                    },
                  ]
                ).map((opt) => {
                  const Icon = opt.icon;
                  const active = visibility === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setVisibility(opt.value)}
                      className={`text-left p-3.5 rounded-[10px] border transition-all ${
                        active
                          ? 'bg-emerald-50/70 border-emerald-400 ring-1 ring-emerald-300'
                          : 'bg-surface border-line hover:border-line-strong'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-medium text-sm text-ink">
                        <Icon
                          className={`w-4 h-4 ${active ? 'text-emerald-600' : 'text-ink-muted'}`}
                        />
                        {opt.title}
                      </div>
                      <p className="text-xs text-ink-muted mt-1 leading-relaxed">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 border-t border-line">
              <Switch
                isSelected={autoVoteCreator}
                onValueChange={setAutoVoteCreator}
                size="sm"
                color="primary"
              >
                <span className="text-sm text-ink-secondary">
                  {t('create.autoVoteCreator')}
                </span>
              </Switch>
            </div>
          </div>

          {/* Right: Calendar + Working Days */}
          <div className="lg:col-span-2 space-y-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-ink">{t('create.selectDates')}</label>
                <span className="font-mono text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-[8px]">
                  {t('create.selectedDatesCount', { count: selectedDates.length })}
                </span>
              </div>
              <MultiCalendar selectedDates={selectedDates} onChange={handleDatesChange} />
              <p className="text-xs text-ink-muted">{t('create.selectDatesHint')}</p>
            </div>

            {/* Working Days panel — consistent card style with Step 2 controls */}
            <div className="warm-card p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-ink-secondary">
                  {t('create.workingDays')}
                </label>
                {offDaysSelected.length > 0 && (
                  <button
                    type="button"
                    onClick={handleRemoveOffDays}
                    className="text-[11px] font-medium text-signal hover:underline"
                  >
                    {t('create.removeOffDays', { count: offDaysSelected.length })}
                  </button>
                )}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {WEEKDAY_ORDER.map((dayIdx) => {
                  const active = workingDays.includes(dayIdx);
                  return (
                    <button
                      key={dayIdx}
                      type="button"
                      onClick={() => toggleWorkingDay(dayIdx)}
                      className={`h-9 rounded-[8px] border text-xs font-medium transition-colors ${
                        active
                          ? 'bg-emerald-500 text-[#FAFDFB] border-emerald-700'
                          : 'bg-surface text-ink-muted border-line-btn hover:border-line-btn-hover'
                      }`}
                    >
                      {weekdaysShort[dayIdx]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <SlotConfigurator
          dates={selectedDates}
          slotsByDate={slotsByDate}
          granularity={granularity}
          workingDays={workingDays}
          onGranularityChange={setGranularity}
          onChangeSlotsByDate={setSlotsByDate}
          onRemoveDate={(date) => {
            setSelectedDates((prev) => prev.filter((d) => d !== date));
            setSlotsByDate((prev) => {
              const next = { ...prev };
              delete next[date];
              return next;
            });
          }}
        />
      )}

      {error && (
        <div className="text-sm text-danger bg-danger/10 border border-danger/20 px-4 py-3 rounded-[10px]">
          {error}
        </div>
      )}

      {/* Footer nav */}
      <div className="flex items-center justify-between pt-4 border-t border-line">
        {step === 1 ? (
          <AppButton intent="secondary" size="md" onPress={() => navigate('/')}>
            {t('detail.cancel')}
          </AppButton>
        ) : (
          <AppButton
            intent="secondary"
            size="md"
            onPress={() => {
              setError(null);
              setStep(1);
            }}
            startContent={<ArrowLeft className="w-4 h-4" />}
          >
            {t('create.prevStep')}
          </AppButton>
        )}

        {step === 1 ? (
          <AppButton
            intent="primary"
            size="md"
            onPress={handleNextStep}
            endContent={<ArrowRight className="w-4 h-4" />}
          >
            {t('create.nextStep')}
          </AppButton>
        ) : (
          <AppButton
            intent="primary"
            size="md"
            isLoading={submitting}
            onPress={handleSubmit}
          >
            {submitting ? t('create.submitting') : t('create.submit')}
          </AppButton>
        )}
      </div>
    </div>
  );
};
