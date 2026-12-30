import type { CoinConfig } from '../types/models';

export const DEFAULT_COIN_CONFIG: CoinConfig = {
  coinsPerInr: 2, // 20 coins = ₹10 minimum redeem
  minRedeemCoins: 20,
  minRedeemInr: 10,
  dailyCheckInReward: 0.12,
  referralBonusCoins: 0.50,
};

/**
 * Prevents IEEE-754 floating-point drift on fractional coins (e.g., 0.12 + 0.33 = 0.45).
 */
export function roundCoins(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function addCoins(a: number, b: number): number {
  return roundCoins(a + b);
}

export function subtractCoins(a: number, b: number): number {
  return roundCoins(Math.max(0, a - b));
}

export function formatCoins(value: number): string {
  return roundCoins(value).toFixed(2);
}

export function coinsToInr(coins: number, coinsPerInr = DEFAULT_COIN_CONFIG.coinsPerInr): number {
  if (coinsPerInr <= 0) return 0;
  return roundCoins(coins / coinsPerInr);
}

export function inrToCoins(inr: number, coinsPerInr = DEFAULT_COIN_CONFIG.coinsPerInr): number {
  return roundCoins(inr * coinsPerInr);
}

export function formatInr(amount: number): string {
  return `₹${roundCoins(amount).toFixed(2)}`;
}

export function getRedeemProgress(coins: number, minRedeemCoins = DEFAULT_COIN_CONFIG.minRedeemCoins): number {
  if (minRedeemCoins <= 0) return 100;
  return Math.min(100, Math.max(0, roundCoins((coins / minRedeemCoins) * 100)));
}

export function formatRelativeDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTimeShort(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateTimeWithSeconds(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  const datePart = date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timePart = date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
  return `${datePart} · ${timePart}`;
}
