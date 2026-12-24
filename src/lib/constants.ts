/**
 * 与 Tandem (dose) 柔和日光纸面 + 半透明塑料色彩体系和谐统一的头像色板
 */
export const AVATAR_COLOR_PRESETS = [
  { hex: '#107A57', label: 'Emerald' },
  { hex: '#0B6346', label: 'Deep Mint' },
  { hex: '#3B9E7E', label: 'Seafoam' },
  { hex: '#4B82A6', label: 'Sky Slate' },
  { hex: '#7D6BA8', label: 'Soft Iris' },
  { hex: '#C96A7C', label: 'Blush Rose' },
  { hex: '#D4854E', label: 'Apricot' },
  { hex: '#C99A2E', label: 'Warm Honey' },
  { hex: '#5F746C', label: 'Sage Gray' },
  { hex: '#2B3D37', label: 'Forest Ink' },
] as const;

export const QUICK_SLOT_TEMPLATES: Array<{ start_time: string; end_time: string }> = [
  { start_time: '09:30', end_time: '12:00' },
  { start_time: '14:00', end_time: '16:00' },
  { start_time: '14:00', end_time: '18:00' },
];

export const HK_TIMEZONE = 'Asia/Hong_Kong';
export const HK_TIMEZONE_LABEL = 'GMT+8';
export const SESSION_STORAGE_KEY = 'twomeet_session_v1';
export const LANGUAGE_STORAGE_KEY = 'twomeet_lang_v1';
