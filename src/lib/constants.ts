/**
 * 12 款按色谱顺序排列的头像预设色（红 → 珊瑚 → 杏橙 → 暖金 → 苔绿 → 翡翠 → 深青 → 蓝 → 靛蓝 → 紫 → 梅红 → 炭绿）
 */
export const AVATAR_COLOR_PRESETS = [
  { hex: '#C94B43', label: 'Crimson' },
  { hex: '#D47259', label: 'Coral' },
  { hex: '#D98C4E', label: 'Apricot' },
  { hex: '#C99D2E', label: 'Warm Honey' },
  { hex: '#758E4F', label: 'Moss Olive' },
  { hex: '#107A57', label: 'Emerald' },
  { hex: '#1E7A7A', label: 'Deep Teal' },
  { hex: '#3B7EA1', label: 'Ocean Blue' },
  { hex: '#4E6796', label: 'Slate Indigo' },
  { hex: '#7562A3', label: 'Iris Purple' },
  { hex: '#A85C7E', label: 'Plum Rose' },
  { hex: '#35453E', label: 'Forest Ink' },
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
