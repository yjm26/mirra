import { config } from '../config.ts';
import { getJson } from '../sources/fetch.ts';
import { taggedHolders } from './holders.ts';
import { cached, token } from './market.ts';

// Raw safety facts for a token, all from CoinGecko on-chain data. The app scores them with @mirra/core.
const headers = { 'x-cg-pro-api-key': config.cgKey, accept: 'application/json' };
const num = (v: string | number | null | undefined) => (v === null || v === undefined || v === '' ? null : Number(v));

type Info = {
  gt_score: number | null;
  gt_verified: boolean;
  mint_authority: string | null;
  freeze_authority: string | null;
  developer_address: string | null;
  developer_holding_percentage: string | null;
  holders: { count: number | null; distribution_percentage: { top_10?: string } | null } | null;
};
type Tx = { buys: number; sells: number; buyers: number; sellers: number };

// CoinGecko answers "yes", "no" or an address; anything but "no" means the authority is live.
const live = (v: string | null) => v !== null && v !== 'no';

export function tokenInfo(mint: string) {
  return cached(`info:${mint}`, 5 * 60_000, async () => {
    const r = await getJson<{ data: { attributes: Info } }>(`${config.cgBase}/onchain/networks/solana/tokens/${mint}/info`, { headers });
    return r.data.attributes;
  });
}

function poolTx(pool: string) {
  return cached(`pooltx:${pool}`, 60_000, async () => {
    const r = await getJson<{ data: { attributes: { transactions: { h1?: Tx } } } }>(`${config.cgBase}/onchain/networks/solana/pools/${pool}`, { headers });
    return r.data.attributes.transactions.h1 ?? null;
  });
}

export async function safety(mint: string) {
  const [t, info] = await Promise.all([token(mint), tokenInfo(mint)]);
  const [h1, holders] = await Promise.all([t.pool ? poolTx(t.pool).catch(() => null) : null, taggedHolders(mint).catch(() => null)]);
  const crowd = holders && holders.launch ? holders.summary.sniperPct + holders.summary.insiderPct : null;
  return {
    mintAuthority: live(info.mint_authority),
    freezeAuthority: live(info.freeze_authority),
    top10HolderPct: num(info.holders?.distribution_percentage?.top_10) ?? holders?.summary.top10Pct ?? 0,
    holdersCount: info.holders?.count ?? null,
    liquidityUsd: t.liquidityUsd ?? 0,
    poolAgeHours: t.poolCreatedAt ? (Date.now() - t.poolCreatedAt) / 3_600_000 : 0,
    gtScore: info.gt_score,
    verified: info.gt_verified,
    devAddress: info.developer_address,
    devHoldingPct: num(info.developer_holding_percentage),
    launchCrowdPct: crowd,
    sellerRatioH1: h1 && h1.buyers > 0 ? h1.sellers / h1.buyers : null,
    buyersH1: h1?.buyers ?? null,
    sellersH1: h1?.sellers ?? null,
  };
}
