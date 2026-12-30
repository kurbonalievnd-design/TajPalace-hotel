export const LANGS = ['ru', 'en', 'tg'] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = 'ru';

export const isLang = (value: unknown): value is Lang => (LANGS as readonly unknown[]).includes(value);
