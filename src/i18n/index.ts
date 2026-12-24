import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { LANGUAGE_STORAGE_KEY } from '../lib/constants';
import zhCN from './locales/zh-CN';
import zhTW from './locales/zh-TW';
import en from './locales/en';

export type SupportedLang = 'zh-CN' | 'zh-TW' | 'en';

export function detectInitialLanguage(): SupportedLang {
  try {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (saved === 'zh-CN' || saved === 'zh-TW' || saved === 'en') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }

  const nav = (navigator.language || '').toLowerCase();
  if (nav.startsWith('zh-tw') || nav.startsWith('zh-hk') || nav.startsWith('zh-mo') || nav.includes('hant')) {
    return 'zh-TW';
  }
  if (nav.startsWith('zh')) {
    return 'zh-CN';
  }
  return 'en';
}

const initialLang = detectInitialLanguage();

i18n.use(initReactI18next).init({
  resources: {
    'zh-CN': { translation: zhCN },
    'zh-TW': { translation: zhTW },
    en: { translation: en },
  },
  lng: initialLang,
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

export function setAppLanguage(lang: SupportedLang) {
  i18n.changeLanguage(lang);
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // ignore storage errors
  }
  document.documentElement.lang = lang;
}

document.documentElement.lang = initialLang;

export default i18n;
