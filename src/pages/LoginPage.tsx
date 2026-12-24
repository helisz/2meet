import React, { useEffect, useState } from 'react';
import { Button, Input, Tab, Tabs } from '@heroui/react';
import { AlertCircle, KeyRound, User } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { AVATAR_COLOR_PRESETS } from '../lib/constants';
import { ColorPicker } from '../components/ColorPicker';
import { UserAvatar } from '../components/UserAvatar';

export const LoginPage: React.FC = () => {
  const { t } = useTranslation();
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const redirectTo = searchParams.get('redirect') || '/';
  const [mode, setMode] = useState<'login' | 'register'>('login');

  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [avatarColor, setAvatarColor] = useState<string>(AVATAR_COLOR_PRESETS[0].hex);
  const [pin, setPin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      navigate(redirectTo.startsWith('/') ? redirectTo : '/', { replace: true });
    }
  }, [user, navigate, redirectTo]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanUsername = username.trim().toLowerCase();
    if (!/^[a-z0-9_.-]{3,24}$/.test(cleanUsername)) {
      setError(t('auth.errors.INVALID_USERNAME'));
      return;
    }
    if (!/^[0-9]{4}$/.test(pin)) {
      setError(t('auth.errors.INVALID_PIN'));
      return;
    }

    setSubmitting(true);

    if (mode === 'login') {
      const res = await login(cleanUsername, pin);
      setSubmitting(false);
      if (res.ok) {
        navigate(redirectTo.startsWith('/') ? redirectTo : '/', { replace: true });
      } else if (res.error === 'ACCOUNT_LOCKED') {
        setError(t('auth.errors.ACCOUNT_LOCKED', { seconds: res.retry_after_seconds ?? 60 }));
      } else if (
        res.error === 'INVALID_CREDENTIALS' &&
        typeof res.remaining_attempts === 'number'
      ) {
        setError(t('auth.errors.INVALID_CREDENTIALS_REMAINING', { count: res.remaining_attempts }));
      } else {
        setError(t(`auth.errors.${res.error || 'NETWORK_ERROR'}`, t('errors.GENERIC')));
      }
      return;
    }

    const cleanName = displayName.trim();
    if (!cleanName || cleanName.length > 40) {
      setSubmitting(false);
      setError(t('auth.errors.INVALID_DISPLAY_NAME'));
      return;
    }
    if (!/^#[0-9A-Fa-f]{6}$/.test(avatarColor)) {
      setSubmitting(false);
      setError(t('auth.errors.INVALID_COLOR'));
      return;
    }

    const res = await register({
      username: cleanUsername,
      display_name: cleanName,
      avatar_color: avatarColor,
      pin,
    });
    setSubmitting(false);
    if (res.ok) {
      navigate(redirectTo.startsWith('/') ? redirectTo : '/', { replace: true });
    } else {
      setError(t(`auth.errors.${res.error || 'NETWORK_ERROR'}`, t('errors.GENERIC')));
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12 sm:py-16">
      <div className="warm-card p-7 sm:p-9 space-y-6 shadow-soft">
        <div className="space-y-2 text-center">
          <h1 className="font-display text-3xl font-medium text-ink">
            {mode === 'login' ? t('auth.titleLogin') : t('auth.titleRegister')}
          </h1>
          <p className="text-sm text-ink-secondary leading-relaxed">
            {mode === 'login' ? t('auth.subtitleLogin') : t('auth.subtitleRegister')}
          </p>
        </div>

        {redirectTo !== '/' && redirectTo.includes('/meetings/') && (
          <div className="text-xs text-terracotta-700 bg-terracotta-50 border border-terracotta-200/70 rounded-xl px-3.5 py-2.5 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{t('auth.redirectNotice')}</span>
          </div>
        )}

        <Tabs
          selectedKey={mode}
          onSelectionChange={(k) => {
            setMode(k as 'login' | 'register');
            setError(null);
          }}
          fullWidth
          radius="lg"
          classNames={{
            tabList: 'bg-subtle p-1 border border-line/80 rounded-xl',
            cursor: 'bg-surface shadow-sm rounded-lg',
            tab: 'h-9 text-sm font-medium',
            tabContent: 'group-data-[selected=true]:text-ink text-ink-secondary',
          }}
        >
          <Tab key="login" title={t('auth.tabLogin')} />
          <Tab key="register" title={t('auth.tabRegister')} />
        </Tabs>

        <form onSubmit={handleSubmit} className="space-y-5 pt-1" autoComplete="off">
          <Input
            name="twomeet-username"
            label={t('auth.username')}
            labelPlacement="outside"
            placeholder={t('auth.usernamePlaceholder')}
            description={mode === 'register' ? t('auth.usernameHint') : undefined}
            value={username}
            onValueChange={(v) => setUsername(v.toLowerCase())}
            autoComplete="off"
            variant="bordered"
            startContent={<User className="w-4 h-4 text-ink-muted shrink-0" />}
            classNames={{
              label: 'text-sm font-medium text-ink-secondary pb-1',
              inputWrapper:
                'bg-surface border border-line hover:border-line-strong focus-within:!border-terracotta-500 rounded-xl h-11 shadow-none',
              input: 'text-sm text-ink placeholder:text-ink-muted/70',
              description: 'text-xs text-ink-muted pt-1',
            }}
          />

          {mode === 'register' && (
            <>
              <Input
                name="twomeet-display-name"
                label={t('auth.displayName')}
                labelPlacement="outside"
                placeholder={t('auth.displayNamePlaceholder')}
                value={displayName}
                onValueChange={setDisplayName}
                maxLength={40}
                variant="bordered"
                classNames={{
                  label: 'text-sm font-medium text-ink-secondary pb-1',
                  inputWrapper:
                    'bg-surface border border-line hover:border-line-strong focus-within:!border-terracotta-500 rounded-xl h-11 shadow-none',
                  input: 'text-sm text-ink placeholder:text-ink-muted/70',
                }}
              />

              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-ink-secondary">
                    {t('auth.avatarColor')}
                  </label>
                  <UserAvatar
                    name={displayName || username || '?'}
                    color={avatarColor}
                    size="sm"
                  />
                </div>
                <div className="p-3.5 rounded-xl bg-subtle/50 border border-line/80">
                  <ColorPicker value={avatarColor} onChange={setAvatarColor} />
                </div>
              </div>
            </>
          )}

          <Input
            name="twomeet-pin"
            label={t('auth.pin')}
            labelPlacement="outside"
            placeholder={t('auth.pinPlaceholder')}
            value={pin}
            onValueChange={(v) => setPin(v.replace(/\D/g, '').slice(0, 4))}
            inputMode="numeric"
            type="password"
            maxLength={4}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            variant="bordered"
            startContent={<KeyRound className="w-4 h-4 text-ink-muted shrink-0" />}
            classNames={{
              label: 'text-sm font-medium text-ink-secondary pb-1',
              inputWrapper:
                'bg-surface border border-line hover:border-line-strong focus-within:!border-terracotta-500 rounded-xl h-11 shadow-none',
              input: 'tracking-[0.35em] text-base font-medium text-ink placeholder:text-ink-muted/70',
            }}
          />

          {error && (
            <div className="text-sm text-danger bg-danger/10 border border-danger/20 px-3.5 py-2.5 rounded-xl flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <Button
            type="submit"
            color="primary"
            isLoading={submitting}
            className="w-full h-11 rounded-xl font-medium text-sm bg-terracotta-500 hover:bg-terracotta-600 text-white shadow-sm mt-2"
          >
            {mode === 'login' ? t('auth.submitLogin') : t('auth.submitRegister')}
          </Button>
        </form>
      </div>
    </div>
  );
};
