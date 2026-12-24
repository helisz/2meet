import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { isSupabaseConfigured } from './lib/supabase';
import { Header } from './components/Header';
import { LogoMark } from './components/LogoMark';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { BrowsePage } from './pages/BrowsePage';
import { CreateMeetingPage } from './pages/CreateMeetingPage';
import { MeetingDetailPage } from './pages/MeetingDetailPage';

const AppShell: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div className="relative min-h-screen flex flex-col">
      {/* Paper grain layer sits above Vanta (z-0) and below all UI (z-10) */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-[1] pointer-events-none"
        style={{ backgroundImage: 'var(--td-grain)', backgroundRepeat: 'repeat' }}
      />

      <div className="relative z-10 min-h-screen flex flex-col">
        <Header />

        {!isSupabaseConfigured && (
          <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 pt-4">
            <div className="flex items-start gap-3 p-3.5 rounded-[12px] bg-mustard-50 border border-mustard-100 text-mustard-700 text-xs sm:text-sm">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">{t('app.configMissingTitle')}</p>
                <p className="opacity-90 mt-0.5">{t('app.configMissingDesc')}</p>
              </div>
            </div>
          </div>
        )}

        <main className="flex-1">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/browse" element={<BrowsePage />} />
            <Route path="/create" element={<CreateMeetingPage />} />
            <Route path="/meetings/:id" element={<MeetingDetailPage />} />
            <Route path="*" element={<HomePage />} />
          </Routes>
        </main>

        <footer className="border-t border-line py-6 mt-12">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-2 text-xs text-ink-muted">
            <div className="inline-flex items-center gap-2">
              <LogoMark variant="bw" className="w-5 h-5" />
              <span className="font-display text-sm font-bold text-ink-secondary leading-none pt-[1px]">
                {t('app.name')}
              </span>
              <span className="font-mono tabular-nums text-ink-muted">· {__APP_VERSION__}</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AppShell />
    </BrowserRouter>
  );
};

export default App;
