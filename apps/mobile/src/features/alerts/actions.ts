import { router } from 'expo-router';
import { useSession } from '@/features/session';
import type { FeedItem } from '@/features/following/api';
import { useCoinSheet, useTradeDetail, useTradeSheet } from '@/features/token';
import { DEFAULT_RULES, spentToday, useTracker } from '@/features/tracker/store';
import { judge, sellShare } from '@/features/tracker/copy';
import { shortAddress } from '@/shared/lib/format';
import type { AlertData } from './inApp';

export const nameOf = (wallet: string) => useTracker.getState().labels[wallet] ?? shortAddress(wallet);

// Your copy size for a tracked wallet's buy: your rules when they pass, else Quick buy.
export function copyUsdFor(item: FeedItem) {
  const t = useTracker.getState();
  const rules = t.rules[item.wallet] ?? DEFAULT_RULES;
  const v = judge(item, rules, spentToday(t, item.wallet));
  return { usd: rules.on && v.ok && v.usd > 0 ? v.usd : useSession.getState().quickBuyUsd, rules };
}

// Share of your coin to sell when a tracked wallet sells, from your rules for it.
export const sellShareFor = (item: FeedItem) => sellShare(item, useTracker.getState().rules[item.wallet] ?? DEFAULT_RULES);

// What a tap or button does, from a notification or an in-app card.
export function act(action: string, d: AlertData) {
  if (d.kind === 'more') return router.push('/alerts');
  if (!d.mint) return;
  const token = { address: d.mint, symbol: d.symbol ?? '', name: d.symbol ?? '', imageUrl: d.imageUrl ?? null };
  if (action === 'copy' && d.wallet) {
    const item = { id: '', wallet: d.wallet, side: 'buy', token, totalUsd: d.usd ?? 0, mcUsd: d.mcUsd ?? null, at: Date.now(), position: null } as FeedItem;
    const { usd, rules } = copyUsdFor(item);
    useTradeSheet.getState().open(token, 'buy', null, usd, { who: nameOf(d.wallet), mcUsd: d.mcUsd ?? 0, maxLate: rules.maxLate, copyOf: d.wallet });
  } else if (action === 'copy' || action === 'buy') useTradeSheet.getState().open(token, 'buy', null, useSession.getState().quickBuyUsd);
  else if (action === 'sell') useTradeSheet.getState().open(token, 'sell', null, undefined, undefined, d.share ?? null);
  else if (d.wallet) useTradeDetail.getState().open(d.wallet, token);
  else useCoinSheet.getState().open(d.mint, token);
}
