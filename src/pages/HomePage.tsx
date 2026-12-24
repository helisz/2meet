import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, CalendarPlus, Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BP_NORMAL } from '../lib/motion';

export const HomePage: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-14 sm:py-24 space-y-12">
      {/* Hero */}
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
            className="w-6 h-px bg-ink origin-right"
          />
          <span>TWOMEET · 00</span>
          <motion.span
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ ...BP_NORMAL, delay: 0.08 }}
            className="w-6 h-px bg-ink origin-left"
          />
        </div>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-ink leading-[1.18] whitespace-pre-line tracking-wide">
          {t('home.heroTitle')}
        </h1>
      </motion.section>

      {/* Primary Action Cards — flat Swiss grid with 1px ink border */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...BP_NORMAL, delay: 0.1 }}
        className="grid grid-cols-1 md:grid-cols-2 border border-ink max-w-3xl mx-auto bg-surface"
      >
        <Link
          to="/create"
          className="group p-7 sm:p-8 flex flex-col justify-between min-h-[200px] border-b md:border-b-0 md:border-r border-ink bg-emerald-500 text-canvas hover:bg-emerald-600 active:translate-y-px transition-all duration-150 relative overflow-hidden"
        >
          {/* Technical corner reticle markers on hover */}
          <span className="pointer-events-none absolute top-2 left-2 w-2.5 h-2.5 border-t border-l border-mustard opacity-0 group-hover:opacity-100 transition-opacity duration-150" />
          <span className="pointer-events-none absolute bottom-2 right-2 w-2.5 h-2.5 border-b border-r border-mustard opacity-0 group-hover:opacity-100 transition-opacity duration-150" />

          <div className="flex items-start justify-between">
            <div className="w-11 h-11 border border-canvas/70 text-canvas flex items-center justify-center bg-emerald-600/40 group-hover:border-mustard group-hover:text-mustard transition-colors duration-150">
              <CalendarPlus className="w-5 h-5" />
            </div>
            <span className="font-mono text-xs tracking-widest text-mint group-hover:text-mustard transition-colors duration-150">
              01
            </span>
          </div>

          <div className="space-y-1.5 pt-6">
            <h2 className="font-display text-2xl font-semibold text-canvas">
              {t('home.createCardTitle')}
            </h2>
            <p className="text-sm text-canvas/85 leading-relaxed">
              {t('home.createCardDesc')}
            </p>
          </div>

          <div className="pt-6 flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-mustard">
            <span>{t('home.createCardAction')}</span>
            <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-1.5" />
          </div>
        </Link>

        <Link
          to="/browse"
          className="group p-7 sm:p-8 flex flex-col justify-between min-h-[200px] bg-surface text-ink hover:bg-subtle active:translate-y-px transition-all duration-150 relative overflow-hidden"
        >
          {/* Technical corner reticle markers on hover */}
          <span className="pointer-events-none absolute top-2 left-2 w-2.5 h-2.5 border-t border-l border-signal opacity-0 group-hover:opacity-100 transition-opacity duration-150" />
          <span className="pointer-events-none absolute bottom-2 right-2 w-2.5 h-2.5 border-b border-r border-signal opacity-0 group-hover:opacity-100 transition-opacity duration-150" />

          <div className="flex items-start justify-between">
            <div className="w-11 h-11 border border-ink bg-mustard text-ink flex items-center justify-center group-hover:bg-emerald-500 group-hover:text-canvas transition-colors duration-150">
              <Compass className="w-5 h-5" />
            </div>
            <span className="font-mono text-xs tracking-widest text-ink-muted group-hover:text-signal transition-colors duration-150">
              02
            </span>
          </div>

          <div className="space-y-1.5 pt-6">
            <h2 className="font-display text-2xl font-semibold text-ink">
              {t('home.browseCardTitle')}
            </h2>
            <p className="text-sm text-ink-secondary leading-relaxed">
              {t('home.browseCardDesc')}
            </p>
          </div>

          <div className="pt-6 flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-emerald-500 group-hover:text-emerald-600">
            <span>{t('home.browseCardAction')}</span>
            <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-1.5" />
          </div>
        </Link>
      </motion.section>
    </div>
  );
};
