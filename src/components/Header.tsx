import React, { useState } from 'react';
import {
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownTrigger,
} from '@heroui/react';
import { Globe, LogIn, LogOut, Settings } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { setAppLanguage, type SupportedLang } from '../i18n';
import { UserAvatar } from './UserAvatar';
import { ProfileModal } from './ProfileModal';
import { LogoMark } from './LogoMark';
import { AppButton } from './AppButton';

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
      <header
        className="sticky top-0 z-40 bg-canvas/90 backdrop-blur-md"
        style={{
          boxShadow: '0 1px 0 #D6DFD4, 0 2px 0 rgba(255, 255, 255, 0.75)',
        }}
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-[70px] flex items-center justify-between gap-4">
          {/* Left: Brand + Nav links */}
          <div className="flex items-center gap-7 min-w-0">
            <Link
              to="/"
              className="inline-flex items-center gap-2.5 shrink-0"
              aria-label="2Meet Home"
            >
              <LogoMark className="w-8 h-8 sm:w-9 sm:h-9" />
              <span className="font-display text-[1.55em] sm:text-[2em] font-bold text-ink tracking-[-0.025em] leading-none pt-[2px]">
                {t('app.name')}
              </span>
            </Link>

            <nav className="hidden md:flex items-center gap-6">
              <Link
                to="/browse"
                className={`text-sm font-medium transition-colors underline underline-offset-[6px] decoration-2 ${
                  location.pathname.startsWith('/browse')
                    ? 'text-ink decoration-emerald-500'
                    : 'text-ink-secondary decoration-transparent hover:text-ink hover:decoration-emerald-400'
                }`}
              >
                {t('nav.browse')}
              </Link>
              <Link
                to="/create"
                className={`text-sm font-medium transition-colors underline underline-offset-[6px] decoration-2 ${
                  location.pathname.startsWith('/create')
                    ? 'text-ink decoration-emerald-500'
                    : 'text-ink-secondary decoration-transparent hover:text-ink hover:decoration-emerald-400'
                }`}
              >
                {t('nav.create')}
              </Link>
            </nav>
          </div>

          {/* Right actions — language button & user box share exact height and rounded-[10px] */}
          <div className="flex items-center gap-2.5 shrink-0">
            <Dropdown placement="bottom-end">
              <DropdownTrigger>
                <AppButton
                  intent="secondary"
                  size="md"
                  className="min-w-0 px-3"
                  startContent={<Globe className="w-3.5 h-3.5" />}
                >
                  {currentLangShort}
                </AppButton>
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

            {user ? (
              <Dropdown placement="bottom-end">
                <DropdownTrigger>
                  <AppButton
                    intent="secondary"
                    size="md"
                    className="min-w-0 pl-2 pr-3"
                  >
                    <UserAvatar
                      name={user.display_name}
                      color={user.avatar_color}
                      size="xs"
                    />
                    <span className="hidden sm:inline text-sm font-medium text-ink max-w-[110px] truncate">
                      {user.display_name}
                    </span>
                    {user.is_guest && (
                      <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-mustard-50 border border-mustard-100 text-mustard-700 leading-none">
                        {t('guest.badgeShort')}
                      </span>
                    )}
                  </AppButton>
                </DropdownTrigger>
                <DropdownMenu aria-label="User menu">
                  {user.is_guest ? (
                    <DropdownItem
                      key="login-formal"
                      startContent={<LogIn className="w-4 h-4" />}
                      onPress={handleLoginClick}
                    >
                      {t('guest.switchToAccount')}
                    </DropdownItem>
                  ) : (
                    <DropdownItem
                      key="profile"
                      startContent={<Settings className="w-4 h-4" />}
                      onPress={() => setProfileOpen(true)}
                    >
                      {t('nav.profile')}
                    </DropdownItem>
                  )}
                  <DropdownItem
                    key="logout"
                    color="danger"
                    className="text-danger"
                    startContent={<LogOut className="w-4 h-4" />}
                    onPress={handleLogout}
                  >
                    {user.is_guest ? t('guest.exitGuest') : t('nav.logout')}
                  </DropdownItem>
                </DropdownMenu>
              </Dropdown>
            ) : (
              <AppButton
                intent="primary"
                size="md"
                onPress={handleLoginClick}
                startContent={<LogIn className="w-3.5 h-3.5" />}
              >
                <span className="hidden sm:inline">{t('nav.login')}</span>
                <span className="sm:hidden">{t('auth.tabLogin')}</span>
              </AppButton>
            )}
          </div>
        </div>
      </header>

      {!user?.is_guest && (
        <ProfileModal isOpen={profileOpen} onClose={() => setProfileOpen(false)} />
      )}
    </>
  );
};
