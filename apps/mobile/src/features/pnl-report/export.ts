import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { totalPnl, type PnlRow } from '@mirra/core';
import { formatSignedUsd, formatUsd } from '@/shared/lib/format';

export function toCsv(rows: PnlRow[]) {
  const head = 'token,address,bought_usd,sold_usd,realized_usd,unrealized_usd,trades';
  const body = rows.map((r) =>
    [r.token.symbol, r.token.address, r.boughtUsd, r.soldUsd, r.realizedUsd, r.unrealizedUsd, r.trades].join(','),
  );
  return [head, ...body].join('\n');
}

function toHtml(rows: PnlRow[], wallet: string, year: number) {
  const t = totalPnl(rows);
  const tr = rows
    .map((r) => `<tr><td>${r.token.symbol}</td><td>${formatUsd(r.boughtUsd)}</td><td>${formatUsd(r.soldUsd)}</td><td>${formatSignedUsd(r.realizedUsd)}</td></tr>`)
    .join('');
  return `<html><body style="font-family:-apple-system,Roboto,sans-serif;padding:32px;color:#111418">
  <h1 style="font-weight:300">Mirra · PnL report ${year}</h1><p>Wallet ${wallet}</p>
  <p>Realized ${formatSignedUsd(t.realizedUsd)} · Unrealized ${formatSignedUsd(t.unrealizedUsd)}</p>
  <table width="100%" cellpadding="8" style="border-collapse:collapse"><tr style="text-align:left;border-bottom:1px solid #ccc"><th>Token</th><th>Bought</th><th>Sold</th><th>Realized</th></tr>${tr}</table>
  <p style="color:#8A929A;font-size:12px">Prices: CoinGecko. Not tax advice.</p></body></html>`;
}

export async function exportPdf(rows: PnlRow[], wallet: string, year: number) {
  const html = toHtml(rows, wallet, year);
  if (Platform.OS === 'web') return Print.printAsync({ html });
  const { uri } = await Print.printToFileAsync({ html });
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
}
