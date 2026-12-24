import React, { useState } from 'react';
import {
  Button,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownTrigger,
} from '@heroui/react';
import { CalendarDays, Globe, LogIn, LogOut, Plus, Settings } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { setAppLanguage, type SupportedLang } from '../i18n';
import { HK_TIMEZONE_LABEL } from '../lib/constants';
import { UserAvatar } from './UserAvatar';
import { ProfileModal } from './ProfileModal';

const LANG_OPTIONS: Array<{ key: SupportedLang; label: string; short: string }> = [
  { key: 'zh-TW', label: '繁體中文', short: '繁' },
  { key: 'zh-CN', label: '简体中文', short: '简' },
  { key: 'en', label: 'English', short: 'EN' },
];

export const Header: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [profileOpen, setProfileOpen] = useState(false);

  const currentLang = (i18n.language as SupportedLang) || 'en';
  const currentLangShort =
    LANG_OPTIONS.find((l) => l.key === currentLang)?.short || 'EN';

  const handleLoginClick = () => {
    const redirect = encodeURIComponent(location.pathname + location.search);
    navigate(`/login?redirect=${redirect}`);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-canvas/85 backdrop-blur-md border-b border-line/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand */}
          <Link
            to="/"
            className="flex items-center gap-2.5 group shrink-0"
            aria-label="TwoMeet Home"
          >
            <div className="w-8 h-8 rounded-none border border-ink bg-emerald-500 text-canvas flex items-center justify-center group-hover:bg-emerald-600 transition-colors">
              <CalendarDays className="w-4 h-4 stroke-[2]" />
            </div>
            <div className="flex items-baseline gap-2.5">
              <span className="font-display text-xl font-semibold text-ink tracking-wide">
                {t('app.name')}
              </span>
              <span
                className="hidden sm:inline-block font-mono text-[10px] font-medium tracking-wider text-ink-muted bg-subtle border border-ink/40 px-1.5 py-0.5 rounded-none"
                title={t('app.timezoneHint')}
              >
                {HK_TIMEZONE_LABEL}
              </span>
            </div>
          </Link>

          {/* Center nav (desktop) */}
          <nav className="hidden md:flex items-center gap-1">
            <Link
              to="/browse"
              className={`px-3 py-1.5 rounded-none text-sm font-medium transition-colors ${
                location.pathname.startsWith('/browse')
                  ? 'bg-subtle text-ink'
                  : 'text-ink-secondary hover:text-ink hover:bg-subtle/60'
              }`}
            >
              {t('nav.browse')}
            </Link>
            <Link
              to="/create"
              className={`px-3 py-1.5 rounded-none text-sm font-medium transition-colors flex items-center gap-1.5 ${
                location.pathname.startsWith('/create')
                  ? 'bg-subtle text-ink'
                  : 'text-ink-secondary hover:text-ink hover:bg-subtle/60'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              {t('nav.create')}
            </Link>
          </nav>

          {/* Right actions */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Language switcher */}
            <Dropdown placement="bottom-end">
              <DropdownTrigger>
                <Button
                  size="sm"
                  variant="bordered"
                  className="min-w-0 px-2.5 h-9 rounded-none border-line bg-surface hover:bg-subtle text-ink-secondary font-medium"
                  startContent={<Globe className="w-3.5 h-3.5" />}
                >
                  {currentLangShort}
                </Button>
              </DropdownTrigger>
              <DropdownMenu
                aria-label={t('nav.language')}
                selectedKeys={new Set([currentLang])}
                selectionMode="single"
                onAction={(key) => setAppLanguage(key as SupportedLang)}
              >
                {LANG_OPTIONS.map((opt) => (
                  <DropdownItem key={opt.key}>{opt.label}</DropdownItem>
                ))}
              </DropdownMenu>
            </Dropdown>

            {/* User area */}
            {user ? (
              <Dropdown placement="bottom-end">
                <DropdownTrigger>
                  <button
                    type="button"
                    className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full border border-line bg-surface hover:bg-subtle transition-colors"
                  >
                    <UserAvatar
                      name={user.display_name}
                      color={user.avatar_color}
                      size="sm"
                    />
                    <span className="hidden sm:inline text-sm font-medium text-ink max-w-[110px] truncate">
                      {user.display_name}
                    </span>
                  </button>
                </DropdownTrigger>
                <DropdownMenu aria-label="User menu">
                  <DropdownItem
                    key="profile"
                    startContent={<Settings className="w-4 h-4" />}
                    onPress={() => setProfileOpen(true)}
                  >
                    {t('nav.profile')}
                  </DropdownItem>
                  <DropdownItem
                    key="logout"
                    color="danger"
                    className="text-danger"
                    startContent={<LogOut className="w-4 h-4" />}
                    onPress={handleLogout}
                  >
                    {t('nav.logout')}
                  </DropdownItem>
                </DropdownMenu>
              </Dropdown>
            ) : (
              <Button
                size="sm"
                color="primary"
                onPress={handleLoginClick}
                className="h-9 rounded-none font-medium px-3.5"
                startContent={<LogIn className="w-3.5 h-3.5" />}
              >
                <span className="hidden sm:inline">{t('nav.login')}</span>
                <span className="sm:hidden">{t('auth.tabLogin')}</span>
              </Button>
            )}
          </div>
        </div>
      </header>

      <ProfileModal isOpen={profileOpen} onClose={() => setProfileOpen(false)} />
    </>
  );
};
