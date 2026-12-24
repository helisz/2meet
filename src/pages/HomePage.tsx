import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, CalendarPlus, Compass, Lock, Mail, Radio } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BP_NORMAL } from '../lib/motion';

export const HomePage: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div className="relative overflow-x-clip">
      {/* Subtle morning window daylight band across the paper */}
      <div className="td-window-light" aria-hidden="true" />

      <div className="relative max-w-5xl mx-auto px-4 sm:px-6 py-14 sm:py-20 space-y-14">
        {/* Hero: centered bold Serif title + narrower subtitle, no top badge */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={BP_NORMAL}
          className="text-center max-w-2xl mx-auto space-y-5"
        >
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-ink leading-[1.18] whitespace-pre-line">
            {t('home.heroTitle')}
          </h1>

          <p className="text-base sm:text-lg text-ink-secondary leading-relaxed max-w-lg mx-auto">
            {t('home.heroSubtitle')}
          </p>
        </motion.section>

        {/* Primary Action Cards — two balanced Tandem paper cards */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...BP_NORMAL, delay: 0.08 }}
          className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-3xl mx-auto"
        >
          <Link
            to="/create"
            className="group warm-card-interactive p-7 flex flex-col justify-between min-h-[210px] active:translate-y-0.5"
          >
            <div className="space-y-4">
              <div className="w-11 h-11 rounded-[12px] bg-emerald-50 border border-emerald-200/80 text-emerald-600 flex items-center justify-center group-hover:bg-emerald-500 group-hover:text-white group-hover:border-emerald-600 transition-colors">
                <CalendarPlus className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h2 className="font-display text-2xl font-bold text-ink">
                  {t('home.createCardTitle')}
                </h2>
                <p className="text-sm text-ink-secondary leading-relaxed">
                  {t('home.createCardDesc')}
                </p>
              </div>
            </div>

            <div className="pt-6 flex items-center gap-1.5 text-sm font-medium text-emerald-600 group-hover:text-emerald-700">
              <span>{t('home.createCardAction')}</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-1" />
            </div>
          </Link>

          <Link
            to="/browse"
            className="group warm-card-interactive p-7 flex flex-col justify-between min-h-[210px] active:translate-y-0.5"
          >
            <div className="space-y-4">
              <div className="w-11 h-11 rounded-[12px] bg-subtle border border-line text-ink-secondary flex items-center justify-center group-hover:bg-ink group-hover:text-white group-hover:border-ink transition-colors">
                <Compass className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h2 className="font-display text-2xl font-bold text-ink">
                  {t('home.browseCardTitle')}
                </h2>
                <p className="text-sm text-ink-secondary leading-relaxed">
                  {t('home.browseCardDesc')}
                </p>
              </div>
            </div>

            <div className="pt-6 flex items-center gap-1.5 text-sm font-medium text-ink group-hover:text-emerald-600 transition-colors">
              <span>{t('home.browseCardAction')}</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-1" />
            </div>
          </Link>
        </motion.section>

        {/* Bottom 3-column highlights */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...BP_NORMAL, delay: 0.14 }}
          className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-8 border-t border-line max-w-4xl mx-auto"
        >
          <div className="space-y-2">
            <div className="w-8 h-8 rounded-[10px] bg-subtle border border-line flex items-center justify-center text-ink-secondary">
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
            <div className="w-8 h-8 rounded-[10px] bg-subtle border border-line flex items-center justify-center text-ink-secondary">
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
            <div className="w-8 h-8 rounded-[10px] bg-subtle border border-line flex items-center justify-center text-ink-secondary">
              <Mail className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-ink">
              {t('home.highlights.outlookTitle')}
            </h3>
            <p className="text-xs text-ink-muted leading-relaxed">
              {t('home.highlights.outlookDesc')}
            </p>
          </div>
        </motion.section>
      </div>
    </div>
  );
};
