import React, { useEffect, useState } from 'react';
import {
  Input,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  addToast,
} from '@heroui/react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { AppButton } from './AppButton';
import { ColorPicker } from './ColorPicker';
import { UserIdentityCard } from './UserHoverCard';

const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;
const DEFAULT_WORKING_DAYS = [1, 2, 3, 4, 5];

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ isOpen, onClose }) => {
  const { t } = useTranslation();
  const { user, updateProfile } = useAuth();
  const [displayName, setDisplayName] = useState(user?.display_name ?? '');
  const [department, setDepartment] = useState(user?.department ?? '');
  const [color, setColor] = useState(user?.avatar_color ?? '#107A57');
  const [workingDays, setWorkingDays] = useState<number[]>(
    user?.working_days?.length ? user.working_days : DEFAULT_WORKING_DAYS
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const weekdaysShort = t('create.weekdaysShort', { returnObjects: true }) as string[];

  useEffect(() => {
    if (isOpen && user) {
      setDisplayName(user.display_name);
      setDepartment(user.department ?? '');
      setColor(user.avatar_color);
      setWorkingDays(
        Array.isArray(user.working_days) ? user.working_days : DEFAULT_WORKING_DAYS
      );
      setError(null);
    }
  }, [isOpen, user]);

  const toggleWorkingDay = (dayIdx: number) => {
    setWorkingDays((prev) =>
      prev.includes(dayIdx) ? prev.filter((d) => d !== dayIdx) : [...prev, dayIdx]
    );
  };

  const handleSave = async () => {
    setError(null);
    const trimmed = displayName.trim();
    const trimmedDept = department.trim();
    if (!trimmed || trimmed.length > 40) {
      setError(t('auth.errors.INVALID_DISPLAY_NAME'));
      return;
    }
    if (trimmedDept.length > 60) {
      setError(t('auth.errors.INVALID_DEPARTMENT'));
      return;
    }
    if (!/^#[0-9A-Fa-f]{6}$/.test(color)) {
      setError(t('auth.errors.INVALID_COLOR'));
      return;
    }

    setSaving(true);
    const res = await updateProfile(trimmed, color, trimmedDept || undefined, workingDays);
    setSaving(false);

    if (res.ok) {
      addToast({ title: t('auth.profileSaved'), color: 'success' });
      onClose();
    } else {
      setError(t(`auth.errors.${res.error || 'NETWORK_ERROR'}`, t('errors.GENERIC')));
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      placement="center"
      scrollBehavior="inside"
      classNames={{
        base: 'bg-surface border border-line rounded-[14px] shadow-card',
        header: 'border-b border-line',
        footer: 'border-t border-line',
      }}
    >
      <ModalContent>
        <ModalHeader className="text-ink font-display text-xl">
          {t('auth.profileTitle')}
        </ModalHeader>
        <ModalBody className="py-5 space-y-5">
          <UserIdentityCard
            displayName={displayName || user?.display_name || ''}
            username={user?.username || ''}
            department={department}
            avatarColor={color}
            size="lg"
          />

          <div className="space-y-1.5">
            <label htmlFor="profile-display-name" className="block text-sm font-medium text-ink">
              {t('auth.displayName')} <span className="text-signal">*</span>
            </label>
            <Input
              id="profile-display-name"
              aria-label={t('auth.displayName')}
              value={displayName}
              onValueChange={setDisplayName}
              maxLength={40}
              variant="bordered"
              classNames={{
                inputWrapper: 'bg-surface border border-line rounded-[10px] h-10 shadow-none',
              }}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-department"
              className="flex items-center justify-between text-sm font-medium text-ink"
            >
              <span>{t('auth.department')}</span>
              <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                {t('auth.optional')}
              </span>
            </label>
            <Input
              id="profile-department"
              aria-label={t('auth.department')}
              value={department}
              onValueChange={setDepartment}
              maxLength={60}
              variant="bordered"
              classNames={{
                inputWrapper: 'bg-surface border border-line rounded-[10px] h-10 shadow-none',
              }}
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-ink">
              {t('auth.avatarColor')}
            </label>
            <div className="p-3 rounded-[10px] border border-line bg-subtle/40">
              <ColorPicker value={color} onChange={setColor} />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-sm font-medium text-ink">
                {t('create.workingDays')}
              </label>
              <span className="text-[11px] text-ink-muted">
                {t('auth.workingDaysHint')}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAY_ORDER.map((dayIdx) => {
                const active = workingDays.includes(dayIdx);
                return (
                  <button
                    key={dayIdx}
                    type="button"
                    onClick={() => toggleWorkingDay(dayIdx)}
                    className={`px-2.5 h-8 rounded-[8px] border text-xs font-medium transition-colors ${
                      active
                        ? 'bg-emerald-500 border-emerald-700 text-[#FAFDFB]'
                        : 'bg-surface border-line-btn text-ink-secondary hover:border-line-btn-hover'
                    }`}
                  >
                    {weekdaysShort[dayIdx]}
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <p className="text-sm text-signal bg-signal-50 border border-signal rounded-[10px] px-3 py-2">
              {error}
            </p>
          )}
        </ModalBody>
        <ModalFooter>
          <AppButton intent="secondary" size="md" onPress={onClose}>
            {t('detail.cancel')}
          </AppButton>
          <AppButton intent="primary" size="md" isLoading={saving} onPress={handleSave}>
            {t('auth.saveProfile')}
          </AppButton>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};
