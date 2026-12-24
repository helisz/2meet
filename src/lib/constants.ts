/**
 * 与复古科幻 / 工程图纸（Retro-Futurism / Technical Blueprint）配色和谐统一的头像色板
 * 包含深翡翠绿、薄荷青、灰橄榄、深炭黑绿、琥珀芥末黄、信号朱红及低饱和工业辅色
 */
export const AVATAR_COLOR_PRESETS = [
  // 核心工业绿/青系
  { hex: '#007B69', label: 'Emerald' },     // 深翡翠绿（主色）
  { hex: '#005C4E', label: 'Deep Teal' },   // 深青绿
  { hex: '#3D8C7D', label: 'Seafoam' },     // 蓝绿海泡
  { hex: '#5E857B', label: 'Sage Slate' },  // 灰绿石板
  { hex: '#1F2D2B', label: 'Ink Green' },   // 深炭黑绿
  // 强调与工业暖冷平衡色
  { hex: '#C79221', label: 'Mustard' },     // 沉稳琥珀黄
  { hex: '#D93829', label: 'Signal Red' },  // 信号朱红
  { hex: '#B55B3D', label: 'Rust Oxide' },  // 氧化锈橙
  { hex: '#4B6378', label: 'Blueprint' },   // 工程蓝灰
  { hex: '#6B7A72', label: 'Olive Muted' }, // 灰橄榄绿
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
