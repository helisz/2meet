import React, { useEffect, useState } from 'react';
import {
  Button,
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
import { ColorPicker } from './ColorPicker';
import { UserAvatar } from './UserAvatar';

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
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && user) {
      setDisplayName(user.display_name);
      setDepartment(user.department ?? '');
      setColor(user.avatar_color);
      setError(null);
    }
  }, [isOpen, user]);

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
    const res = await updateProfile(trimmed, color, trimmedDept || undefined);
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
          <div className="flex items-center gap-4 p-3 border border-line bg-subtle/70">
            <UserAvatar name={displayName || user?.username || '?'} color={color} size="lg" />
            <div className="min-w-0">
              <p className="font-medium text-ink truncate">{displayName || user?.display_name}</p>
              <p className="font-mono text-xs text-ink-muted truncate">@{user?.username}</p>
              {department.trim() && (
                <p className="text-xs text-emerald-600 font-medium truncate">{department.trim()}</p>
              )}
            </div>
          </div>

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
              placeholder={t('auth.departmentPlaceholder')}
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
            <div className="p-3 border border-line bg-subtle/40">
              <ColorPicker value={color} onChange={setColor} />
            </div>
          </div>

          {error && (
            <p className="text-sm text-signal bg-signal-50 border border-signal px-3 py-2">
              {error}
            </p>
          )}
        </ModalBody>
        <ModalFooter>
          <Button variant="flat" onPress={onClose} className="rounded-[10px] border border-line">
            {t('detail.cancel')}
          </Button>
          <Button
            color="primary"
            isLoading={saving}
            onPress={handleSave}
            className="rounded-[10px] font-medium border border-line"
          >
            {t('auth.saveProfile')}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};
