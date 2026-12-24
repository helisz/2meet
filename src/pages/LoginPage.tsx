import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Button, Input, Tab, Tabs } from '@heroui/react';
import { AlertCircle, Building2, KeyRound, User } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { AVATAR_COLOR_PRESETS } from '../lib/constants';
import { BP_NORMAL } from '../lib/motion';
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
  const [department, setDepartment] = useState('');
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
    const cleanDept = department.trim();
    if (cleanDept.length > 60) {
      setSubmitting(false);
      setError(t('auth.errors.INVALID_DEPARTMENT'));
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
      department: cleanDept || undefined,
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

  const inputWrapperClass =
    'bg-surface border border-ink hover:border-emerald-500 focus-within:!border-emerald-500 rounded-none h-11 shadow-none';

  return (
    <div
      className={`mx-auto px-4 py-10 sm:py-16 transition-all duration-200 ${
        mode === 'register' ? 'max-w-3xl' : 'max-w-md'
      }`}
    >
      <div className="warm-card p-6 sm:p-8 space-y-6">
        {/* Header */}
        <div className="space-y-1.5 text-center">
          <h1 className="font-display text-3xl font-semibold text-ink">
            {mode === 'login' ? t('auth.titleLogin') : t('auth.titleRegister')}
          </h1>
          <p className="text-sm text-ink-secondary">
            {mode === 'login' ? t('auth.subtitleLogin') : t('auth.subtitleRegister')}
          </p>
        </div>

        {redirectTo !== '/' && redirectTo.includes('/meetings/') && (
          <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-500 rounded-none px-3.5 py-2.5 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{t('auth.redirectNotice')}</span>
          </div>
        )}

        {/* Mode Switch */}
        <div className={mode === 'register' ? 'max-w-sm mx-auto' : ''}>
          <Tabs
            selectedKey={mode}
            onSelectionChange={(k) => {
              setMode(k as 'login' | 'register');
              setError(null);
            }}
            fullWidth
            radius="none"
            classNames={{
              tabList: 'bg-subtle p-1 border border-ink rounded-none',
              cursor: 'bg-surface border border-ink/40 shadow-none rounded-none',
              tab: 'h-9 text-sm font-medium rounded-none',
              tabContent: 'group-data-[selected=true]:text-ink text-ink-secondary',
            }}
          >
            <Tab key="login" title={t('auth.tabLogin')} />
            <Tab key="register" title={t('auth.tabRegister')} />
          </Tabs>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6" autoComplete="off">
          <AnimatePresence mode="wait">
            <motion.div
              key={mode}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={BP_NORMAL}
            >
          {mode === 'login' ? (
            /* Single-column Sign In */
            <div className="space-y-5">
              <div className="space-y-1.5">
                <label
                  htmlFor="login-username"
                  className="block text-sm font-medium text-ink"
                >
                  {t('auth.username')}
                </label>
                <Input
                  id="login-username"
                  name="twomeet-username"
                  aria-label={t('auth.username')}
                  placeholder={t('auth.usernamePlaceholder')}
                  value={username}
                  onValueChange={(v) => setUsername(v.toLowerCase())}
                  autoComplete="off"
                  variant="bordered"
                  startContent={<User className="w-4 h-4 text-ink-muted shrink-0" />}
                  classNames={{
                    inputWrapper: inputWrapperClass,
                    input: 'text-sm text-ink placeholder:text-ink-muted/70',
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="login-pin"
                  className="block text-sm font-medium text-ink"
                >
                  {t('auth.pin')}
                </label>
                <Input
                  id="login-pin"
                  name="twomeet-pin"
                  aria-label={t('auth.pin')}
                  placeholder={t('auth.pinPlaceholder')}
                  value={pin}
                  onValueChange={(v) => setPin(v.replace(/\D/g, '').slice(0, 4))}
                  inputMode="numeric"
                  type="password"
                  maxLength={4}
                  autoComplete="current-password"
                  variant="bordered"
                  startContent={<KeyRound className="w-4 h-4 text-ink-muted shrink-0" />}
                  classNames={{
                    inputWrapper: inputWrapperClass,
                    input:
                      'font-mono tracking-[0.35em] text-base font-medium text-ink placeholder:text-ink-muted/70',
                  }}
                />
              </div>
            </div>
          ) : (
            /* Two-column Register on desktop */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8 pt-1">
              {/* Left column: Account fields */}
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="reg-username"
                    className="block text-sm font-medium text-ink"
                  >
                    {t('auth.username')} <span className="text-signal">*</span>
                  </label>
                  <Input
                    id="reg-username"
                    name="twomeet-username"
                    aria-label={t('auth.username')}
                    placeholder={t('auth.usernamePlaceholder')}
                    value={username}
                    onValueChange={(v) => setUsername(v.toLowerCase())}
                    autoComplete="off"
                    variant="bordered"
                    startContent={<User className="w-4 h-4 text-ink-muted shrink-0" />}
                    classNames={{
                      inputWrapper: inputWrapperClass,
                      input: 'text-sm text-ink placeholder:text-ink-muted/70',
                    }}
                  />
                  <p className="text-xs text-ink-muted leading-snug">
                    {t('auth.usernameHint')}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="reg-display-name"
                    className="block text-sm font-medium text-ink"
                  >
                    {t('auth.displayName')} <span className="text-signal">*</span>
                  </label>
                  <Input
                    id="reg-display-name"
                    name="twomeet-display-name"
                    aria-label={t('auth.displayName')}
                    placeholder={t('auth.displayNamePlaceholder')}
                    value={displayName}
                    onValueChange={setDisplayName}
                    maxLength={40}
                    variant="bordered"
                    classNames={{
                      inputWrapper: inputWrapperClass,
                      input: 'text-sm text-ink placeholder:text-ink-muted/70',
                    }}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="reg-department"
                    className="flex items-center justify-between text-sm font-medium text-ink"
                  >
                    <span>{t('auth.department')}</span>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                      {t('auth.optional')}
                    </span>
                  </label>
                  <Input
                    id="reg-department"
                    name="twomeet-department"
                    aria-label={t('auth.department')}
                    placeholder={t('auth.departmentPlaceholder')}
                    value={department}
                    onValueChange={setDepartment}
                    maxLength={60}
                    variant="bordered"
                    startContent={<Building2 className="w-4 h-4 text-ink-muted shrink-0" />}
                    classNames={{
                      inputWrapper: inputWrapperClass,
                      input: 'text-sm text-ink placeholder:text-ink-muted/70',
                    }}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="reg-pin"
                    className="block text-sm font-medium text-ink"
                  >
                    {t('auth.pin')} <span className="text-signal">*</span>
                  </label>
                  <Input
                    id="reg-pin"
                    name="twomeet-pin"
                    aria-label={t('auth.pin')}
                    placeholder={t('auth.pinPlaceholder')}
                    value={pin}
                    onValueChange={(v) => setPin(v.replace(/\D/g, '').slice(0, 4))}
                    inputMode="numeric"
                    type="password"
                    maxLength={4}
                    autoComplete="new-password"
                    variant="bordered"
                    startContent={<KeyRound className="w-4 h-4 text-ink-muted shrink-0" />}
                    classNames={{
                      inputWrapper: inputWrapperClass,
                      input:
                        'font-mono tracking-[0.35em] text-base font-medium text-ink placeholder:text-ink-muted/70',
                    }}
                  />
                </div>
              </div>

              {/* Right column: Avatar preview & color picker */}
              <div className="flex flex-col gap-4 md:border-l md:border-ink/25 md:pl-8">
                {/* Live identity preview card */}
                <div className="flex items-center gap-4 p-4 border border-ink bg-subtle/70">
                  <UserAvatar
                    name={displayName || username || '?'}
                    color={avatarColor}
                    size="lg"
                  />
                  <div className="min-w-0">
                    <p className="font-medium text-ink truncate">
                      {displayName.trim() || t('auth.displayNamePlaceholder').replace(/^(e\.g\. |例如 )/, '')}
                    </p>
                    <p className="font-mono text-xs text-ink-muted truncate">
                      @{username.trim() || 'username'}
                    </p>
                    {department.trim() && (
                      <p className="text-xs text-emerald-600 font-medium mt-0.5 truncate">
                        {department.trim()}
                      </p>
                    )}
                  </div>
                </div>

                {/* Color picker */}
                <div className="space-y-2 flex-1">
                  <label className="block text-sm font-medium text-ink">
                    {t('auth.avatarColor')}
                  </label>
                  <div className="p-4 border border-ink bg-subtle/40">
                    <ColorPicker value={avatarColor} onChange={setAvatarColor} />
                  </div>
                </div>
              </div>
            </div>
          )}
            </motion.div>
          </AnimatePresence>

          {error && (
            <div className="text-sm text-signal bg-signal-50 border border-signal px-3.5 py-2.5 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className={mode === 'register' ? 'pt-2 border-t border-ink/20 flex justify-end' : ''}>
            <Button
              type="submit"
              color="primary"
              isLoading={submitting}
              className={`h-11 rounded-none font-medium text-sm bg-emerald-500 hover:bg-emerald-600 text-canvas border border-ink shadow-none ${
                mode === 'register' ? 'w-full md:w-auto md:min-w-[200px]' : 'w-full'
              }`}
            >
              {mode === 'login' ? t('auth.submitLogin') : t('auth.submitRegister')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
