import React from 'react';
import { ArrowRight, CalendarPlus, Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export const HomePage: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-14 sm:py-24 space-y-12">
      {/* Hero */}
      <section className="text-center max-w-xl mx-auto space-y-4">
        <h1 className="font-display text-4xl sm:text-5xl font-medium text-ink leading-[1.15] whitespace-pre-line tracking-tight">
          {t('home.heroTitle')}
        </h1>
      </section>

      {/* Primary Action Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-3xl mx-auto">
        <Link
          to="/create"
          className="group warm-card-interactive p-7 flex flex-col justify-between min-h-[190px] border-line hover:border-terracotta-300 bg-surface"
        >
          <div className="space-y-4">
            <div className="w-11 h-11 rounded-2xl bg-terracotta-50 border border-terracotta-200/70 text-terracotta-600 flex items-center justify-center group-hover:bg-terracotta-500 group-hover:text-white group-hover:border-terracotta-500 transition-all">
              <CalendarPlus className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl font-medium text-ink">
                {t('home.createCardTitle')}
              </h2>
              <p className="text-sm text-ink-secondary leading-relaxed">
                {t('home.createCardDesc')}
              </p>
            </div>
          </div>

          <div className="pt-6 flex items-center gap-1.5 text-sm font-medium text-terracotta-600 group-hover:text-terracotta-700">
            <span>{t('home.createCardAction')}</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </div>
        </Link>

        <Link
          to="/browse"
          className="group warm-card-interactive p-7 flex flex-col justify-between min-h-[190px] bg-surface"
        >
          <div className="space-y-4">
            <div className="w-11 h-11 rounded-2xl bg-subtle border border-line text-ink-secondary flex items-center justify-center group-hover:bg-ink group-hover:text-white group-hover:border-ink transition-all">
              <Compass className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl font-medium text-ink">
                {t('home.browseCardTitle')}
              </h2>
              <p className="text-sm text-ink-secondary leading-relaxed">
                {t('home.browseCardDesc')}
              </p>
            </div>
          </div>

          <div className="pt-6 flex items-center gap-1.5 text-sm font-medium text-ink group-hover:text-terracotta-600 transition-colors">
            <span>{t('home.browseCardAction')}</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </div>
        </Link>
      </section>
    </div>
  );
};
