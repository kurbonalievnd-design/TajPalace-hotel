// Price arithmetic. Safe to import in the browser; usdRate() is for the server only.
import { DAY, toTime } from './dates';
import type { Lang } from './i18n';

export interface GroupPrice {
  priceTjs: number;
  includedPeople: number;
  extraPersonTjs: number;
}

/** One price for the first few people, then so much for each additional one. */
export const saunaTotal = (people: number, rule: GroupPrice) =>
  rule.priceTjs + Math.max(0, people - rule.includedPeople) * rule.extraPersonTjs;

export function stayTotal(pricePerNight: number, checkIn: string, checkOut: string): number | null {
  const nights = (toTime(checkOut) - toTime(checkIn)) / DAY;
  return nights >= 1 ? pricePerNight * nights : null;
}

/** Somoni per US dollar, from the server settings. Without it no USD price is shown: none is made up. */
export function usdRate(): number | null {
  const rate = Number((process.env.USD_TJS_RATE ?? '').trim().replace(',', '.'));
  return Number.isFinite(rate) && rate > 0 ? rate : null;
}

/** The currency the visitor picked, unless there is no rate to show dollars with. */
export const shownCurrency = (chosen: string | undefined, rate: number | null) => (chosen === 'usd' && rate ? 'usd' : 'tjs');

export const toUsd = (tjs: number, rate: number) => Math.round(tjs / rate);

/** One figure, or "from–to" when the price is a range. */
export const formatRange = (from: number, to: number | undefined, lang: Lang) =>
  to === undefined ? formatAmount(from, lang) : `${formatAmount(from, lang)}–${formatAmount(to, lang)}`;

/** 1 100 in Russian and Tajik, 1,100 in English. */
export const formatAmount = (value: number, lang: Lang) =>
  String(value).replace(/\B(?=(\d{3})+(?!\d))/g, lang === 'en' ? ',' : ' ');
