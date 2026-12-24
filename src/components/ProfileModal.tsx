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
  const [color, setColor] = useState(user?.avatar_color ?? '#007B69');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && user) {
      setDisplayName(user.display_name);
      setColor(user.avatar_color);
      setError(null);
    }
  }, [isOpen, user]);

  const handleSave = async () => {
    setError(null);
    const trimmed = displayName.trim();
    if (!trimmed || trimmed.length > 40) {
      setError(t('auth.errors.INVALID_DISPLAY_NAME'));
      return;
    }
    if (!/^#[0-9A-Fa-f]{6}$/.test(color)) {
      setError(t('auth.errors.INVALID_COLOR'));
      return;
    }

    setSaving(true);
    const res = await updateProfile(trimmed, color);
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
        base: 'bg-surface border border-line rounded-none',
        header: 'border-b border-line/70',
        footer: 'border-t border-line/70',
      }}
    >
      <ModalContent>
        <ModalHeader className="text-ink font-display text-xl">
          {t('auth.profileTitle')}
        </ModalHeader>
        <ModalBody className="py-5 space-y-5">
          <div className="flex items-center gap-4 p-3 rounded-none bg-subtle/70 border border-line/70">
            <UserAvatar name={displayName || user?.username || '?'} color={color} size="lg" />
            <div>
              <p className="font-medium text-ink">{displayName || user?.display_name}</p>
              <p className="text-xs text-ink-muted">@{user?.username}</p>
            </div>
          </div>

          <Input
            label={t('auth.displayName')}
            value={displayName}
            onValueChange={setDisplayName}
            maxLength={40}
            variant="bordered"
            classNames={{
              inputWrapper: 'bg-surface border-line hover:border-line-strong rounded-none',
            }}
          />

          <div className="space-y-2">
            <label className="text-sm font-medium text-ink-secondary">
              {t('auth.avatarColor')}
            </label>
            <ColorPicker value={color} onChange={setColor} />
          </div>

          {error && (
            <p className="text-sm text-danger bg-danger/10 px-3 py-2 rounded-none">{error}</p>
          )}
        </ModalBody>
        <ModalFooter>
          <Button variant="flat" onPress={onClose} className="rounded-none">
            {t('detail.cancel')}
          </Button>
          <Button
            color="primary"
            isLoading={saving}
            onPress={handleSave}
            className="rounded-none font-medium"
          >
            {t('auth.saveProfile')}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};
