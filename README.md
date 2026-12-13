# Mirra

Copy the Solana wallets that win. Mirra finds wallets with real profit, tells you the moment they trade, and lets you copy the trade with one signature from your Seeker. The numbers come from CoinGecko on-chain data.

Built for **Long Tail: Seeker Mobile Apps with CoinGecko Data** (Superteam Earn, December 2026).

**[Download the APK](https://github.com/yjm26/mirra/releases/latest)** · [Docs](https://docs.usemirra.xyz) · [usemirra.xyz](https://usemirra.xyz)

| Home | Top traders | Feed | Token |
| --- | --- | --- | --- |
| ![Home](docs/screens/home.png) | ![Top traders](docs/screens/top.png) | ![Feed](docs/screens/feed.png) | ![Token](docs/screens/token.png) |

## At a glance

- **Push alerts with buttons.** When a wallet you track trades, your phone gets a push with Copy, Sell or View. Our server sends it, so it arrives with the app closed.
- **Exit and dump alerts.** A push when a wallet you copied sells, and when a dev or top whale sells a coin you hold, with a Sell button.
- **Copy with one signature.** Copy from the push or the feed. You sign the Jupiter swap in your own wallet over Mobile Wallet Adapter.
- **Top traders from CoinGecko.** Wallets ranked by realized PnL (24h / 7d / 30d), with win rate, hold time and a copy score.
- **Safety check before you buy.** Mint and freeze authority, top 10 share, creator share, GeckoTerminal score and pool age on every token.
- **Camera.** Scan a QR code to open a token or wallet.
- **Works with your other apps.** Share a link from X, Telegram, DexScreener or pump.fun to Mirra, or copy an address and Mirra offers to open it. `usemirra.xyz/wallet` links open straight in the app.
- **Haptics** on taps, the swipe to buy and confirmations.
- **Seeker extras.** Seeker Connect sign-in, a Seeker badge for wallets holding the Seeker Genesis Token, an SKR card with one-tap buy, and a release APK signed with our own key, ready for the dApp Store.

## Try it

1. Install the APK from [Releases](https://github.com/yjm26/mirra/releases/latest) on an Android phone or emulator.
2. No Seeker? Install the Fake Wallet from [Solana Mobile's MWA repo](https://github.com/solana-mobile/mobile-wallet-adapter) to connect and sign.
3. Open Mirra, connect your wallet and sign one message. There is nothing to set up: the APK uses the hosted server at `https://api.usemirra.xyz`.

## What it does

### Find wallets that win
- Top traders (24h / 7d / 30d) and the biggest closed trades of the day on Home.
- Wallet profile: realized PnL, win rate, hold time, holdings, trade history, tags (Sniper, Bot, Whale, Seeker…) and a copy score.
- Related wallets: who funded a wallet, its side wallets and where its SOL went.

### Know the moment they move
- Feed of live trades from the wallets you track, with size, entry market cap and their PnL on the position.
- Push alerts with Copy, Sell and View buttons, a minimum trade size, and exit alerts when a wallet you copied sells.
- Insights: the coins your tracked wallets buy most, and when two or more of them buy the same coin.

### Copy with one signature
- Copy rules per wallet: presets (Safe, Balanced, Degen), a fixed size or a share of their buy, mirror exits (sell the same share they sell), take profit and stop loss.
- Every trade is signed in your own wallet over Mobile Wallet Adapter. Mirra never holds keys. Swaps go through Jupiter.
- Mirra takes no fee today. A 0.5% fee through Jupiter's referral program is built in and can be switched on from the server.

### Check a token before you buy
- Price and candle chart, market cap, liquidity, volume, holders and their 24h change, buys and sells.
- Safety check against your own rules: mint and freeze authority, top 10 share, creator share, GeckoTerminal score, pool age.
- Top 20 holders with their PnL, tagged Sniper, Insider, Dev, Early, Whale, Exchange or Liquidity pool.
- Which of your tracked wallets hold it, and at what entry.
- Discover: live search, Trending, New pools, a Screener that uses your safety rules, and Sectors (AI Agents, DePIN, Memes, DeFi, xStocks).

### Share
- A PnL card for your own wallet, in white or black.
- A wallet card for anyone else's wallet, with a link. `usemirra.xyz/wallet/<address>` opens the wallet in Mirra, or a web page with its numbers when the app isn't installed.

### Made for the phone
- Copy an address or an explorer link and Mirra offers to open it. Share links to Mirra from X, Telegram, DexScreener or pump.fun. Scan a QR code.
- Price alerts, and alerts when a dev or a top 10 holder sells a coin you watch.

## How CoinGecko API is used

All CoinGecko calls go through `apps/server`, so the API key never ships in the APK. Endpoints (on-chain, network `solana`):

| Feature | Endpoint |
| --- | --- |
| Trending tokens, Home and Discover | `/onchain/networks/solana/trending_pools` |
| "#N searched" label on trending coins | `/onchain/pools/trending_search` |
| Newly launched Solana DEX pools | `/onchain/networks/solana/new_pools` |
| Custom-rule pool screener (no honeypot, min liq/age) | `/onchain/pools/megafilter` |
| Token page header and stats, SKR card on Home | `/onchain/networks/solana/tokens/{address}?include=top_pools` |
| Token socials, mint/freeze authority, GT score, creator address and share (safety check, Dev tag) | `/onchain/networks/solana/tokens/{address}/info` |
| Holder count change over 24h | `/onchain/networks/solana/tokens/{address}/holders_chart` |
| Token price chart | `/onchain/networks/solana/pools/{pool}/ohlcv/{timeframe}` |
| Token search | `/onchain/search/pools` |
| Top holders with PnL, holder tags | `/onchain/networks/solana/tokens/{address}/top_holders` |
| Top traders, top trades | `/onchain/networks/solana/tokens/{address}/top_traders` |
| Active traders for the For You feed, buy/sell pressure | `/onchain/networks/solana/pools/{pool}/trades` |
| Whale and dev dump alerts (all pools of a coin) | `/onchain/networks/solana/tokens/{address}/trades` |
| Wallet DEX trade history | `/onchain/networks/solana/wallets/{wallet}/trades` |
| Wallet all-time PnL per token | `/onchain/wallets/{wallet}/pnl` |
| Token prices, logos and supply for PnL | `/onchain/networks/solana/tokens/multi/{addresses}` |
| SOL price history for PnL in USD | `/coins/solana/market_chart` |
| Sectors and tokenized stocks | `/coins/markets?category=...`, `/coins/list?include_platform=true` |

**Holder tags** combine CoinGecko's top holders (share of supply, average buy price) with the token's first trades read from Solana:

- **Early:** average entry at 10% of today's market cap or less (from CoinGecko's average buy price × supply).
- **Sniper:** first buy within 2 minutes of launch.
- **Insider:** bought in the launch block, or received tokens straight from the creator.
- **Dev:** the token's creator, from CoinGecko's creator address (or the launch trades).
- **Whale:** holds 2% or more of supply.
- **Liquidity pool:** the address is one of the token's pools.

Every screen with CoinGecko data shows "Powered by CoinGecko API", linked to CoinGecko.

## How Solana Mobile is used

- The app is scaffolded from the official template: `npx solana-mobile@latest create -t expo-kit-minimal` (see the first commit). The UI written from 1 Dec was moved onto it on 12 Dec.
- **Sign in with your wallet.** Connect opens the wallet app through Seeker Connect (Mobile Wallet Adapter) and signs one message (Sign-In With Solana). No transaction, no cost. Code: `apps/mobile/src/features/session/wallet.ts`.
- **Buy and sell.** The server gets an unsigned Jupiter swap for your wallet, the wallet app signs it over Mobile Wallet Adapter, and Jupiter lands it on mainnet. Mirra never holds keys.
- The template's `SeekerWalletProvider` stays mounted around the app (`apps/mobile/src/components/app-providers.tsx`).
- Works with any MWA wallet: the Seeker wallet, Phantom, Solflare, or the Fake Wallet for testing.
- **Seeker Genesis Token.** When a wallet holds one (one per Seeker phone), its profile shows a Seeker badge with the token number, and the wallet gets a Seeker tag. Checked onchain with the same rule as `@solana-mobile/skr-genesis-token`: a Token-2022 mint whose group and metadata pointer are the Genesis Token group. Code: `seekerMember` in `apps/server/src/sources/helius.ts`.
- **SKR.** Home shows Seeker's token with its CoinGecko price, 24h change, your SKR balance and a Buy button that signs through your wallet.
- **App identity.** The wallet sees Mirra as `https://usemirra.xyz`. The domain publishes a Digital Asset Links file for the app's signing key, and Android verifies it, so `usemirra.xyz/wallet` links open straight in Mirra.
- **Release build.** The APK is signed with Mirra's own release key, not a debug key, as the Solana dApp Store requires.
- **Onchain reads.** Holdings come from Solana mainnet RPC. Launch buyers (Sniper, Insider tags), wallet age (Fresh %), a wallet's first funder and its SOL transfers (Related tab) are read from Solana history through Helius, with Alchemy and public RPC as backups.

## Run it

Requirements: Node 24, pnpm 10, Android Studio or a device with the [Fake Wallet](https://docs.solanamobile.com) for the wallet flow.

```bash
pnpm install

# Server: CoinGecko proxy (or skip it and use the hosted server)
cp apps/server/.env.example apps/server/.env   # add your keys
pnpm server

# App
cd apps/mobile
pnpm fonts                                      # downloads Switzer from Fontshare (not redistributable)
echo "EXPO_PUBLIC_API_URL=https://api.usemirra.xyz" > .env   # or http://<your-ip>:4500 for your own server
pnpm android
```

`apps/server/.env.example` lists every variable. No real keys are in this repo.

Admin page: `http://<server>:4500/admin`. Sign in with a wallet listed in `ADMIN_WALLETS`. It shows users, connected wallets, trades made in Mirra and API usage, with switches to pause trading, pause alerts and block a token.

## Layout

```
apps/mobile    Expo app (Solana Mobile template, Expo Router, React Query)
apps/server    Node 24 server: CoinGecko proxy, PnL engine, alerts, SQLite cache (no npm dependencies)
packages/core  Shared PnL math and schemas
```

## Built during the hackathon

Everything in this repo was built from 1 December 2026.
