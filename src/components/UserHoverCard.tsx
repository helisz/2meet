import React, { useEffect, useRef, useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger, Tooltip } from '@heroui/react';
import { Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { UserPublic } from '../types';
import { UserAvatar } from './UserAvatar';
import { AppButton } from './AppButton';

interface UserIdentityCardProps {
  displayName: string;
  username: string;
  department?: string | null;
  avatarColor: string;
  isGuest?: boolean;
  size?: 'md' | 'lg';
  className?: string;
  footer?: React.ReactNode;
}

/**
 * Rounded user identity card shared across Profile settings, Register preview, and username hover cards.
 * Renders department inline after @username separated by " · " in emerald green using the same font/size.
 * For temporary guest users, shows a Guest tag instead of the internal username.
 */
export const UserIdentityCard: React.FC<UserIdentityCardProps> = ({
  displayName,
  username,
  department,
  avatarColor,
  isGuest = false,
  size = 'md',
  className = '',
  footer,
}) => {
  const { t } = useTranslation();
  const cleanName = displayName.trim();
  const cleanUser = username.trim();
  const cleanDept = department?.trim();

  return (
    <div
      className={`rounded-[12px] border border-line bg-subtle/70 p-3 ${className}`}
    >
      <div className="flex items-center gap-3">
        <UserAvatar
          name={cleanName || cleanUser || '?'}
          color={avatarColor}
          size={size === 'lg' ? 'lg' : 'md'}
        />
        <div className="min-w-0 flex-1">
          <p className="font-medium text-sm text-ink truncate">{cleanName || '—'}</p>
          {isGuest ? (
            <div className="mt-0.5 flex items-center gap-1.5">
              <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[11px] font-medium bg-mustard-50 border border-mustard-100 text-mustard-700 leading-none">
                {t('guest.tag')}
              </span>
            </div>
          ) : (
            <p className="font-mono text-xs text-ink-muted truncate">
              <span>{cleanUser ? `@${cleanUser}` : '—'}</span>
              {cleanDept && (
                <>
                  <span> · </span>
                  <span className="text-emerald-600">{cleanDept}</span>
                </>
              )}
            </p>
          )}
        </div>
      </div>
      {footer && <div className="mt-2.5 pt-2.5 border-t border-line">{footer}</div>}
    </div>
  );
};

interface UserHoverCardProps {
  user: UserPublic;
  children: React.ReactNode;
  onDeleteGuestVotes?: (guestUser: UserPublic) => Promise<void>;
}

export const UserHoverCard: React.FC<UserHoverCardProps> = ({
  user,
  children,
  onDeleteGuestVotes,
}) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  const canDelete = Boolean(user.is_guest && onDeleteGuestVotes);

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const scheduleClose = () => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
      setConfirming(false);
    }, 180);
  };

  useEffect(() => {
    return () => clearCloseTimer();
  }, []);

  if (!canDelete) {
    return (
      <Tooltip
        delay={180}
        closeDelay={80}
        placement="top-start"
        classNames={{
          content: 'p-0 bg-transparent shadow-none border-0',
        }}
        content={
          <UserIdentityCard
            displayName={user.display_name}
            username={user.username}
            department={user.department}
            avatarColor={user.avatar_color}
            isGuest={Boolean(user.is_guest)}
            size="md"
            className="bg-surface shadow-card min-w-[210px] max-w-[280px]"
          />
        }
      >
        <span className="inline-flex items-center">{children}</span>
      </Tooltip>
    );
  }

  const handleDeleteConfirm = async () => {
    if (!onDeleteGuestVotes) return;
    setDeleting(true);
    try {
      await onDeleteGuestVotes(user);
      setOpen(false);
      setConfirming(false);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Popover
      isOpen={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setConfirming(false);
      }}
      placement="top-start"
      offset={6}
      classNames={{
        content: 'p-0 bg-transparent shadow-none border-0',
      }}
    >
      <PopoverTrigger>
        <span
          className="inline-flex items-center"
          onMouseEnter={() => {
            clearCloseTimer();
            setOpen(true);
          }}
          onMouseLeave={scheduleClose}
          onClick={(e) => {
            // Prevent triggering parent slot vote toggle when clicking avatar/name on touch devices
            e.stopPropagation();
          }}
        >
          {children}
        </span>
      </PopoverTrigger>
      <PopoverContent
        onMouseEnter={clearCloseTimer}
        onMouseLeave={scheduleClose}
        onClick={(e) => e.stopPropagation()}
      >
        <UserIdentityCard
          displayName={user.display_name}
          username={user.username}
          department={user.department}
          avatarColor={user.avatar_color}
          isGuest
          size="md"
          className="bg-surface shadow-card min-w-[230px] max-w-[290px]"
          footer={
            confirming ? (
              <div className="space-y-2">
                <p className="text-xs text-ink-secondary">
                  {t('guest.deleteVotesConfirm', { name: user.display_name })}
                </p>
                <div className="flex items-center justify-end gap-1.5">
                  <AppButton
                    intent="secondary"
                    size="sm"
                    onPress={() => setConfirming(false)}
                    isDisabled={deleting}
                  >
                    {t('detail.cancel')}
                  </AppButton>
                  <AppButton
                    intent="danger"
                    size="sm"
                    isLoading={deleting}
                    onPress={handleDeleteConfirm}
                  >
                    {t('detail.confirmDelete')}
                  </AppButton>
                </div>
              </div>
            ) : (
              <AppButton
                intent="danger"
                size="sm"
                className="w-full"
                startContent={<Trash2 className="w-3.5 h-3.5" />}
                onPress={() => setConfirming(true)}
              >
                {t('guest.deleteVotesBtn')}
              </AppButton>
            )
          }
        />
      </PopoverContent>
    </Popover>
  );
};
