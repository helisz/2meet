import React from 'react';
import { HashRouter, Route, Routes } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { isSupabaseConfigured } from './lib/supabase';
import { Header } from './components/Header';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { BrowsePage } from './pages/BrowsePage';
import { CreateMeetingPage } from './pages/CreateMeetingPage';
import { MeetingDetailPage } from './pages/MeetingDetailPage';

const AppShell: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      {!isSupabaseConfigured && (
        <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 pt-4">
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
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-2 font-mono text-xs text-ink-muted">
          <span className="tabular-nums">2Meet · {__APP_VERSION__}</span>
          <span>{t('app.timezone')}</span>
        </div>
      </footer>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <HashRouter>
      <AppShell />
    </HashRouter>
  );
};

export default App;
