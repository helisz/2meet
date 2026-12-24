import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, CalendarPlus, Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BP_NORMAL } from '../lib/motion';

export const HomePage: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div className="relative overflow-x-clip">
      {/* Subtle morning window daylight band across the paper */}
      <div className="td-window-light" aria-hidden="true" />

      <div className="relative max-w-5xl mx-auto px-4 sm:px-6 py-14 sm:py-24 space-y-12">
        {/* Centered Hero — matches previous layout & alignment with bold Serif display */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={BP_NORMAL}
          className="text-center max-w-2xl mx-auto space-y-5"
        >
          <div className="inline-flex items-center gap-3 font-mono text-[11px] tracking-[0.18em] text-ink-muted uppercase">
            <motion.span
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ ...BP_NORMAL, delay: 0.08 }}
              className="w-6 h-px bg-line-strong origin-right"
            />
            <span>2MEET · 00</span>
            <motion.span
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ ...BP_NORMAL, delay: 0.08 }}
              className="w-6 h-px bg-line-strong origin-left"
            />
          </div>

          <h1 className="font-display text-4xl sm:text-5xl font-bold text-ink leading-[1.18] whitespace-pre-line">
            {t('home.heroTitle')}
          </h1>
        </motion.section>

        {/* Centered 2-column Action Cards — previous structure in Tandem tactile theme */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...BP_NORMAL, delay: 0.1 }}
          className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-3xl mx-auto"
        >
          {/* Card 01: Create Meeting (Tandem tactile emerald card) */}
          <Link
            to="/create"
            className="group p-7 sm:p-8 rounded-[14px] flex flex-col justify-between min-h-[210px] text-[#FAFDFB] transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0.5"
            style={{
              background: 'linear-gradient(180deg, #178E67 0%, #0E704F 100%)',
              boxShadow:
                'inset 0 1px 0 rgba(168, 223, 198, 0.55), inset 0 -2px 1px rgba(6, 58, 42, 0.45), 0 0 0 1px #084D37, 0 3px 0 #084D37, 0 18px 34px -18px rgba(8, 77, 55, 0.5)',
            }}
          >
            <div className="flex items-start justify-between">
              <div className="w-11 h-11 rounded-[10px] border border-white/25 bg-white/10 text-white flex items-center justify-center group-hover:bg-white/15 transition-colors">
                <CalendarPlus className="w-5 h-5" />
              </div>
              <span className="font-mono text-xs tracking-widest text-mint">01</span>
            </div>

            <div className="space-y-1.5 pt-6">
              <h2 className="font-display text-2xl font-bold text-white">
                {t('home.createCardTitle')}
              </h2>
              <p className="text-sm text-white/85 leading-relaxed">
                {t('home.createCardDesc')}
              </p>
            </div>

            <div className="pt-6 flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-mustard-100">
              <span>{t('home.createCardAction')}</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-1.5" />
            </div>
          </Link>

          {/* Card 02: Browse Meetings (Tandem sunlit paper card) */}
          <Link
            to="/browse"
            className="group warm-card-interactive p-7 sm:p-8 flex flex-col justify-between min-h-[210px] active:translate-y-0.5"
          >
            <div className="flex items-start justify-between">
              <div className="w-11 h-11 rounded-[10px] border border-line bg-subtle text-emerald-600 flex items-center justify-center group-hover:bg-emerald-500 group-hover:text-white group-hover:border-emerald-600 transition-colors">
                <Compass className="w-5 h-5" />
              </div>
              <span className="font-mono text-xs tracking-widest text-ink-muted group-hover:text-emerald-600 transition-colors">
                02
              </span>
            </div>

            <div className="space-y-1.5 pt-6">
              <h2 className="font-display text-2xl font-bold text-ink">
                {t('home.browseCardTitle')}
              </h2>
              <p className="text-sm text-ink-secondary leading-relaxed">
                {t('home.browseCardDesc')}
              </p>
            </div>

            <div className="pt-6 flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-emerald-600 group-hover:text-emerald-700">
              <span>{t('home.browseCardAction')}</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-1.5" />
            </div>
          </Link>
        </motion.section>
      </div>
    </div>
  );
};
