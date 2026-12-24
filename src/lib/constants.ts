/**
 * 精选与 Claude 暖色调官网视觉风格和谐统一的头像色板
 * 包含同色系暖调（陶土、焦糖、琥珀、玫瑰棕）与柔和低饱和冷调（鼠尾草绿、石板蓝、雾霾青、深暖灰）
 */
export const AVATAR_COLOR_PRESETS = [
  // 暖色系（同色系主调）
  { hex: '#D97757', label: 'Terracotta' }, // Claude 经典陶土橙
  { hex: '#B85D43', label: 'Rust' },       // 锈红
  { hex: '#C98A4B', label: 'Ochre' },      // 暖赭石
  { hex: '#A47551', label: 'Sienna' },     // 焦糖棕
  { hex: '#B56E78', label: 'Dusty Rose' }, // 干枯玫瑰
  // 柔和冷色系（冷暖平衡）
  { hex: '#5F7A61', label: 'Sage' },       // 鼠尾草绿
  { hex: '#4F7070', label: 'Teal Slate' }, // 灰青绿
  { hex: '#5A7184', label: 'Slate Blue' }, // 暖石板蓝
  { hex: '#7A6F8E', label: 'Muted Plum' }, // 雾紫灰
  { hex: '#4A4742', label: 'Charcoal' },   // 暖炭灰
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
