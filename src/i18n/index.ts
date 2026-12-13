import i18n from 'i18next';
import {initReactI18next} from 'react-i18next';
import en from './en.json';
import kn from './kn.json';

const savedLang = typeof window !== 'undefined' ? window.localStorage.getItem('arteryone_lang') : null;

i18n.use(initReactI18next).init({
  resources: {
    en: {translation: en},
    kn: {translation: kn},
  },
  lng: savedLang === 'kn' ? 'kn' : 'en',
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;
