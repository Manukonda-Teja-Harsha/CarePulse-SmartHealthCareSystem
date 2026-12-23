export const LANGUAGES = [
  { code: 'en', label: 'English', nativeLabel: 'English', short: 'EN', speechLocale: 'en-IN' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు', short: 'తె', speechLocale: 'te-IN' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', short: 'हि', speechLocale: 'hi-IN' },
  { code: 'kn', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ', short: 'ಕ', speechLocale: 'kn-IN' },
  { code: 'ml', label: 'Malayalam', nativeLabel: 'മലയാളം', short: 'മ', speechLocale: 'ml-IN' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்', short: 'த', speechLocale: 'ta-IN' },
];

export const LANGUAGE_MAP = Object.fromEntries(LANGUAGES.map(l => [l.code, l]));
