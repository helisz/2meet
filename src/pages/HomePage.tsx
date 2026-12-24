import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Check } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BP_NORMAL } from '../lib/motion';

interface DaySample {
  key: string;
  letter: string;
  dayZhCN: string;
  dayZhTW: string;
  dayEn: string;
  meetingZhCN: string;
  meetingZhTW: string;
  meetingEn: string;
  slot: string;
  votes: string;
  bg: string;
  pool: string;
  letterColor: string;
  voters: Array<{ name: string; statusZhCN: string; statusZhTW: string; statusEn: string; voted: boolean }>;
}

const WEEK_SAMPLES: DaySample[] = [
  {
    key: 'mon',
    letter: 'M',
    dayZhCN: '周一',
    dayZhTW: '週一',
    dayEn: 'Monday',
    meetingZhCN: '周会同步',
    meetingZhTW: '週會同步',
    meetingEn: 'Weekly Sync',
    slot: '10:00 – 11:00',
    votes: '3 / 4',
    bg: 'linear-gradient(180deg, rgba(246,193,204,0.88) 0%, rgba(235,169,184,0.92) 100%)',
    pool: 'rgba(240, 174, 189, 0.35)',
    letterColor: '#8B4A58',
    voters: [
      { name: 'John', statusZhCN: '有空', statusZhTW: '有空', statusEn: 'Free', voted: true },
      { name: 'Mia', statusZhCN: '有空', statusZhTW: '有空', statusEn: 'Free', voted: true },
      { name: 'Ken', statusZhCN: '有空', statusZhTW: '有空', statusEn: 'Free', voted: true },
    ],
  },
  {
    key: 'tue',
    letter: 'T',
    dayZhCN: '周二',
    dayZhTW: '週二',
    dayEn: 'Tuesday',
    meetingZhCN: '设计评审',
    meetingZhTW: '設計評審',
    meetingEn: 'Design Review',
    slot: '14:00 – 15:30',
    votes: '4 / 4',
    bg: 'linear-gradient(180deg, rgba(248,210,175,0.88) 0%, rgba(240,189,144,0.92) 100%)',
    pool: 'rgba(244, 198, 156, 0.35)',
    letterColor: '#8A5A2F',
    voters: [
      { name: 'John', statusZhCN: '有空', statusZhTW: '有空', statusEn: 'Free', voted: true },
      { name: 'Mia', statusZhCN: '有空', statusZhTW: '有空', statusEn: 'Free', voted: true },
      { name: 'Ken', statusZhCN: '有空', statusZhTW: '有空', statusEn: 'Free', voted: true },
    ],
  },
  {
    key: 'wed',
    letter: 'W',
    dayZhCN: '周三',
    dayZhTW: '週三',
    dayEn: 'Wednesday',
    meetingZhCN: '产品规划',
    meetingZhTW: '產品規劃',
    meetingEn: 'Q2 Roadmap',
    slot: '15:00 – 16:00',
    votes: '3 / 4',
    bg: 'linear-gradient(180deg, rgba(245,233,174,0.9) 0%, rgba(235,219,143,0.94) 100%)',
    pool: 'rgba(238, 224, 152, 0.35)',
    letterColor: '#7A681F',
    voters: [
      { name: 'John', statusZhCN: '有空', statusZhTW: '有空', statusEn: 'Free', voted: true },
      { name: 'Mia', statusZhCN: '待定', statusZhTW: '待定', statusEn: 'Pending', voted: false },
      { name: 'Ken', statusZhCN: '有空', statusZhTW: '有空', statusEn: 'Free', voted: true },
    ],
  },
  {
    key: 'thu',
    letter: 'T',
    dayZhCN: '周四',
    dayZhTW: '週四',
    dayEn: 'Thursday',
    meetingZhCN: '版本发布确认',
    meetingZhTW: '版本發佈確認',
    meetingEn: 'Release Check-in',
    slot: '14:00 – 15:00',
    votes: '4 / 4',
    bg: 'linear-gradient(180deg, rgba(169,232,199,0.9) 0%, rgba(132,216,174,0.94) 100%)',
    pool: 'rgba(132, 216, 174, 0.38)',
    letterColor: '#1E6B4B',
    voters: [
      { name: 'John', statusZhCN: '已投票', statusZhTW: '已投票', statusEn: 'Voted', voted: true },
      { name: 'Mia', statusZhCN: '已投票', statusZhTW: '已投票', statusEn: 'Voted', voted: true },
      { name: 'Ken', statusZhCN: '已投票', statusZhTW: '已投票', statusEn: 'Voted', voted: true },
    ],
  },
  {
    key: 'fri',
    letter: 'F',
    dayZhCN: '周五',
    dayZhTW: '週五',
    dayEn: 'Friday',
    meetingZhCN: '迭代复盘',
    meetingZhTW: '迭代覆盤',
    meetingEn: 'Sprint Retro',
    slot: '16:00 – 17:00',
    votes: '3 / 4',
    bg: 'linear-gradient(180deg, rgba(173,222,243,0.9) 0%, rgba(141,206,236,0.94) 100%)',
    pool: 'rgba(148, 210, 238, 0.35)',
    letterColor: '#2B617C',
    voters: [
      { name: 'John', statusZhCN: '有空', statusZhTW: '有空', statusEn: 'Free', voted: true },
      { name: 'Mia', statusZhCN: '有空', statusZhTW: '有空', statusEn: 'Free', voted: true },
      { name: 'Ken', statusZhCN: '有空', statusZhTW: '有空', statusEn: 'Free', voted: true },
    ],
  },
  {
    key: 'sat',
    letter: 'S',
    dayZhCN: '周六',
    dayZhTW: '週六',
    dayEn: 'Saturday',
    meetingZhCN: '非工作日',
    meetingZhTW: '非工作日',
    meetingEn: 'Weekend',
    slot: '—',
    votes: '0 / 4',
    bg: 'linear-gradient(180deg, rgba(188,200,245,0.88) 0%, rgba(164,179,237,0.92) 100%)',
    pool: 'rgba(170, 184, 240, 0.32)',
    letterColor: '#455186',
    voters: [
      { name: 'John', statusZhCN: '休息', statusZhTW: '休息', statusEn: 'Off', voted: false },
      { name: 'Mia', statusZhCN: '休息', statusZhTW: '休息', statusEn: 'Off', voted: false },
      { name: 'Ken', statusZhCN: '休息', statusZhTW: '休息', statusEn: 'Off', voted: false },
    ],
  },
  {
    key: 'sun',
    letter: 'S',
    dayZhCN: '周日',
    dayZhTW: '週日',
    dayEn: 'Sunday',
    meetingZhCN: '非工作日',
    meetingZhTW: '非工作日',
    meetingEn: 'Weekend',
    slot: '—',
    votes: '0 / 4',
    bg: 'linear-gradient(180deg, rgba(220,192,243,0.88) 0%, rgba(203,167,235,0.92) 100%)',
    pool: 'rgba(208, 174, 238, 0.32)',
    letterColor: '#664385',
    voters: [
      { name: 'John', statusZhCN: '休息', statusZhTW: '休息', statusEn: 'Off', voted: false },
      { name: 'Mia', statusZhCN: '休息', statusZhTW: '休息', statusEn: 'Off', voted: false },
      { name: 'Ken', statusZhCN: '休息', statusZhTW: '休息', statusEn: 'Off', voted: false },
    ],
  },
];

export const HomePage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const [activeIdx, setActiveIdx] = useState(3); // Thursday open by default, just like Tandem

  const active = WEEK_SAMPLES[activeIdx];
  const lang = i18n.language;
  const pick = (cn: string, tw: string, en: string) =>
    lang === 'zh-TW' ? tw : lang === 'zh-CN' ? cn : en;

  return (
    <div className="relative overflow-x-clip">
      {/* Subtle morning window daylight band across the paper */}
      <div className="td-window-light" aria-hidden="true" />

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-20 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          {/* Left column: Display headline + tactile action buttons */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={BP_NORMAL}
            className="lg:col-span-5 space-y-6"
          >
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-bold text-ink leading-[1.06] tracking-[-0.035em]">
              {t('home.heroTitle')}
            </h1>

            <p className="text-base sm:text-lg text-ink-secondary leading-relaxed max-w-md">
              {t('home.createCardDesc')}
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <Link to="/create" className="td-btn-primary h-[50px] px-6 text-[15px]">
                <span>{t('home.createCardTitle')}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <Link to="/browse" className="td-btn-secondary h-[50px] px-6 text-[15px]">
                <span>{t('home.browseCardTitle')}</span>
              </Link>
            </div>
          </motion.section>

          {/* Right column: Interactive 2Meet 7-day Tandem organiser + meeting slip + attendee tickets */}
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...BP_NORMAL, delay: 0.08 }}
            className="lg:col-span-7 flex flex-col items-center gap-7"
          >
            {/* Floating paper slip for selected day */}
            <div className="w-full max-w-[300px] min-h-[168px] flex items-end justify-center">
              <AnimatePresence mode="wait">
                <motion.article
                  key={active.key}
                  initial={{ opacity: 0, y: 14, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.98 }}
                  transition={BP_NORMAL}
                  className="w-full warm-card p-5 space-y-3 relative"
                >
                  <div className="flex items-center justify-between text-xs text-ink-muted pb-2 border-b border-line">
                    <span className="font-medium text-ink-secondary">2Meet</span>
                    <span className="font-mono">
                      {pick(active.dayZhCN, active.dayZhTW, active.dayEn)}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <p className="font-display text-lg font-semibold text-ink leading-snug">
                      {pick(active.meetingZhCN, active.meetingZhTW, active.meetingEn)}
                    </p>
                    <p className="font-mono text-xs text-ink-secondary">{active.slot}</p>
                  </div>

                  <div className="pt-1 flex items-center justify-between">
                    <span className="td-stamp text-[11px] leading-tight">
                      <span className="font-medium">
                        {active.slot === '—'
                          ? pick('无安排', '無安排', 'No slots')
                          : pick(`已确认 ${active.votes}`, `已確認 ${active.votes}`, `Confirmed ${active.votes}`)}
                      </span>
                      <span className="text-[10px] opacity-80">GMT+8</span>
                    </span>
                  </div>
                </motion.article>
              </AnimatePresence>
            </div>

            {/* 7-day pastel translucent tactile week organiser (M T W T F S S) */}
            <div
              className="td-week-bar w-full max-w-[540px] grid grid-cols-7 gap-2 sm:gap-2.5 px-1"
              role="tablist"
              aria-label="Weekly schedule preview"
            >
              {WEEK_SAMPLES.map((item, idx) => {
                const isOpen = idx === activeIdx;
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="tab"
                    aria-selected={isOpen}
                    onClick={() => setActiveIdx(idx)}
                    style={{
                      background: item.bg,
                      boxShadow: isOpen
                        ? `inset 0 2px 0 rgba(255,255,255,0.9), inset 0 -3px 6px rgba(23,38,34,0.08), 0 2px 0 rgba(23,38,34,0.16), 0 18px 26px -10px ${item.pool}`
                        : `inset 0 2px 0 rgba(255,255,255,0.75), inset 0 -4px 8px rgba(23,38,34,0.09), 0 4px 0 rgba(23,38,34,0.12), 0 12px 18px -10px ${item.pool}`,
                    }}
                    className={`td-day-box h-16 sm:h-20 flex flex-col items-center justify-center relative ${
                      isOpen ? 'is-open' : ''
                    }`}
                  >
                    <span
                      className="font-display text-xl sm:text-2xl font-bold select-none"
                      style={{
                        color: item.letterColor,
                        textShadow: '0 1px 0 rgba(255,255,255,0.65)',
                      }}
                    >
                      {item.letter}
                    </span>
                    {isOpen && (
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 mt-1" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Attendee ticket chips below */}
            <ul className="flex flex-wrap items-center justify-center gap-3">
              {active.voters.map((voter) => (
                <li
                  key={voter.name}
                  className="td-ticket px-3.5 py-2 flex items-center gap-2.5"
                >
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                      voter.voted
                        ? 'bg-emerald-500 text-white'
                        : 'bg-subtle border border-line text-ink-muted'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  </span>
                  <div className="leading-tight">
                    <p className="text-xs font-semibold text-ink">{voter.name}</p>
                    <p className="text-[11px] text-ink-muted">
                      {pick(voter.statusZhCN, voter.statusZhTW, voter.statusEn)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </motion.section>
        </div>
      </div>
    </div>
  );
};
