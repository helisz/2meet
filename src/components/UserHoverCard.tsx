import React from 'react';
import { Tooltip } from '@heroui/react';
import type { UserPublic } from '../types';
import { UserAvatar } from './UserAvatar';

interface UserIdentityCardProps {
  displayName: string;
  username: string;
  department?: string | null;
  avatarColor: string;
  size?: 'md' | 'lg';
  className?: string;
}

/**
 * Rounded user identity card shared across Profile settings, Register preview, and username hover cards.
 * Renders department inline after @username separated by " · " in emerald green using the same font/size.
 */
export const UserIdentityCard: React.FC<UserIdentityCardProps> = ({
  displayName,
  username,
  department,
  avatarColor,
  size = 'md',
  className = '',
}) => {
  const cleanName = displayName.trim();
  const cleanUser = username.trim();
  const cleanDept = department?.trim();

  return (
    <div
      className={`flex items-center gap-3 rounded-[12px] border border-line bg-subtle/70 p-3 ${className}`}
    >
      <UserAvatar
        name={cleanName || cleanUser || '?'}
        color={avatarColor}
        size={size === 'lg' ? 'lg' : 'md'}
      />
      <div className="min-w-0">
        <p className="font-medium text-sm text-ink truncate">{cleanName || '—'}</p>
        <p className="font-mono text-xs text-ink-muted truncate">
          <span>{cleanUser ? `@${cleanUser}` : '—'}</span>
          {cleanDept && (
            <>
              <span> · </span>
              <span className="text-emerald-600">{cleanDept}</span>
            </>
          )}
        </p>
      </div>
    </div>
  );
};

interface UserHoverCardProps {
  user: UserPublic;
  children: React.ReactNode;
}

export const UserHoverCard: React.FC<UserHoverCardProps> = ({ user, children }) => {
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
          size="md"
          className="bg-surface shadow-card min-w-[210px] max-w-[280px]"
        />
      }
    >
      <span className="inline-flex items-center">{children}</span>
    </Tooltip>
  );
};
