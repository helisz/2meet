import React, { useEffect, useState } from 'react';
import {
  Input,
  Modal,
  ModalBody,
  ModalContent,
  ModalHeader,
} from '@heroui/react';
import { AlertCircle, LogIn, UserCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AVATAR_COLOR_PRESETS } from '../lib/constants';
import { AppButton } from './AppButton';

interface GuestVoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginClick: () => void;
  onConfirmGuest: (displayName: string, avatarColor: string) => Promise<string | null>;
}

function pickRandomAvatarColor(): string {
  const idx = Math.floor(Math.random() * AVATAR_COLOR_PRESETS.length);
  return AVATAR_COLOR_PRESETS[idx]?.hex || '#107A57';
}

export const GuestVoteModal: React.FC<GuestVoteModalProps> = ({
  isOpen,
  onClose,
  onLoginClick,
  onConfirmGuest,
}) => {
  const { t } = useTranslation();
  const [mode, setMode] = useState<'choose' | 'guest'>('choose');
  const [displayName, setDisplayName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMode('choose');
      setDisplayName('');
      setError(null);
      setSubmitting(false);
    }
  }, [isOpen]);

  const handleGuestSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError(null);
    const trimmed = displayName.trim();
    if (!trimmed || trimmed.length > 40) {
      setError(t('auth.errors.INVALID_DISPLAY_NAME'));
      return;
    }

    setSubmitting(true);
    const errCode = await onConfirmGuest(trimmed, pickRandomAvatarColor());
    setSubmitting(false);

    if (errCode) {
      setError(t(`guest.errors.${errCode}`, t(`errors.${errCode}`, t('errors.GENERIC'))));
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
      }}
    >
      <ModalContent>
        <ModalHeader className="text-ink font-display text-xl">
          {t('guest.modalTitle')}
        </ModalHeader>
        <ModalBody className="py-5 space-y-4">
          {mode === 'choose' ? (
            <div className="space-y-3">
              <p className="text-sm text-ink-secondary leading-relaxed">
                {t('guest.modalDesc')}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={onLoginClick}
                  className="text-left p-4 rounded-[12px] border border-line bg-surface hover:border-emerald-500 hover:bg-emerald-50/40 transition-colors space-y-2"
                >
                  <div className="w-9 h-9 rounded-[10px] bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center">
                    <LogIn className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-ink">{t('guest.optionAccountTitle')}</p>
                    <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
                      {t('guest.optionAccountDesc')}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setMode('guest')}
                  className="text-left p-4 rounded-[12px] border border-emerald-600 bg-emerald-50/50 hover:bg-emerald-50 transition-colors space-y-2"
                >
                  <div className="w-9 h-9 rounded-[10px] bg-emerald-500 text-white flex items-center justify-center">
                    <UserCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-ink">{t('guest.optionGuestTitle')}</p>
                    <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
                      {t('guest.optionGuestDesc')}
                    </p>
                  </div>
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleGuestSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="guest-display-name"
                  className="block text-sm font-medium text-ink"
                >
                  {t('guest.nameLabel')} <span className="text-signal">*</span>
                </label>
                <Input
                  id="guest-display-name"
                  aria-label={t('guest.nameLabel')}
                  placeholder={t('guest.namePlaceholder')}
                  value={displayName}
                  onValueChange={(val) => {
                    setDisplayName(val);
                    if (error) setError(null);
                  }}
                  maxLength={40}
                  autoFocus
                  variant="bordered"
                  classNames={{
                    inputWrapper: 'bg-surface border border-line rounded-[10px] h-10 shadow-none',
                  }}
                />
              </div>

              <div className="flex items-start gap-2 rounded-[10px] bg-mustard-50 border border-mustard-100 px-3 py-2.5 text-xs text-mustard-700 leading-relaxed">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{t('guest.localWarning')}</span>
              </div>

              {error && (
                <p className="text-sm text-signal bg-signal-50 border border-signal rounded-[10px] px-3 py-2">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                <AppButton
                  intent="ghost"
                  size="md"
                  onPress={() => {
                    setMode('choose');
                    setError(null);
                  }}
                >
                  {t('guest.backToChoose')}
                </AppButton>
                <div className="flex items-center gap-2">
                  <AppButton intent="secondary" size="md" onPress={onClose}>
                    {t('detail.cancel')}
                  </AppButton>
                  <AppButton
                    intent="primary"
                    size="md"
                    type="submit"
                    isLoading={submitting}
                  >
                    {t('guest.confirmBtn')}
                  </AppButton>
                </div>
              </div>
            </form>
          )}
        </ModalBody>
      </ModalContent>
    </Modal>
  );
};
