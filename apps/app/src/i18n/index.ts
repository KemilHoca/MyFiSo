import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import tr from './locales/tr.json';
import { FALLBACK_LANGUAGE, resolveLanguage } from './resolve-language';

export const resources = { tr: { translation: tr }, en: { translation: en } } as const;

// The account-synced language preference (PRD §17) replaces the device default once accounts exist.
const deviceLanguage = resolveLanguage(getLocales().map((locale) => locale.languageTag));

const i18n = createInstance();

void i18n.use(initReactI18next).init({
  resources,
  lng: deviceLanguage,
  fallbackLng: FALLBACK_LANGUAGE,
  interpolation: { escapeValue: false },
  returnNull: false,
});

export default i18n;
