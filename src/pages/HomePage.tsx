import React from 'react';
import { ArrowRight, CalendarPlus, Compass, Lock, Mail, Radio } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export const HomePage: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 sm:py-20 space-y-16">
      {/* Hero */}
      <section className="text-center max-w-2xl mx-auto space-y-5">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-subtle border border-line text-xs font-medium text-ink-secondary">
          <span className="w-1.5 h-1.5 rounded-full bg-terracotta-500" />
          {t('home.badge')}
        </div>

        <h1 className="font-display text-4xl sm:text-5xl font-medium text-ink leading-[1.15] whitespace-pre-line tracking-tight">
          {t('home.heroTitle')}
        </h1>

        <p className="text-base sm:text-lg text-ink-secondary leading-relaxed">
          {t('home.heroSubtitle')}
        </p>
      </section>

      {/* Primary Action Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-3xl mx-auto">
        <Link
          to="/create"
          className="group warm-card-interactive p-7 flex flex-col justify-between min-h-[210px] border-line hover:border-terracotta-300 bg-surface"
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
          className="group warm-card-interactive p-7 flex flex-col justify-between min-h-[210px] bg-surface"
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

      {/* Subtle highlights */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 border-t border-line/80 max-w-4xl mx-auto">
        <div className="space-y-2">
          <div className="w-8 h-8 rounded-xl bg-subtle border border-line flex items-center justify-center text-ink-secondary">
            <Lock className="w-4 h-4" />
          </div>
          <h3 className="text-sm font-semibold text-ink">
            {t('home.highlights.lowFrictionTitle')}
          </h3>
          <p className="text-xs text-ink-muted leading-relaxed">
            {t('home.highlights.lowFrictionDesc')}
          </p>
        </div>

        <div className="space-y-2">
          <div className="w-8 h-8 rounded-xl bg-subtle border border-line flex items-center justify-center text-ink-secondary">
            <Radio className="w-4 h-4" />
          </div>
          <h3 className="text-sm font-semibold text-ink">
            {t('home.highlights.realtimeTitle')}
          </h3>
          <p className="text-xs text-ink-muted leading-relaxed">
            {t('home.highlights.realtimeDesc')}
          </p>
        </div>

        <div className="space-y-2">
          <div className="w-8 h-8 rounded-xl bg-subtle border border-line flex items-center justify-center text-ink-secondary">
            <Mail className="w-4 h-4" />
          </div>
          <h3 className="text-sm font-semibold text-ink">
            {t('home.highlights.outlookTitle')}
          </h3>
          <p className="text-xs text-ink-muted leading-relaxed">
            {t('home.highlights.outlookDesc')}
          </p>
        </div>
      </section>
    </div>
  );
};
