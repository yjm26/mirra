# Mirra

Follow the Solana wallets that win, see what they trade the moment they trade it, and check who holds a token before you buy. A native Android app for Seeker, built on CoinGecko on-chain data.

Built for **Long Tail: Seeker Mobile Apps with CoinGecko Data** (Superteam Earn, December 2026).

| Home | Feed | Token | Trader |
| --- | --- | --- | --- |
| ![Home](docs/screens/home.png) | ![Feed](docs/screens/feed.png) | ![Token](docs/screens/token.png) | ![Trader](docs/screens/profile.png) |

## Try it

- Download the APK from [Releases](https://github.com/yjm26/mirra/releases) and install it on any Android phone or emulator.
- The release APK uses the hosted server at `https://api.usemirra.xyz`, so there is nothing to set up.
- No Seeker? Install the Fake Wallet from [Solana Mobile's MWA repo](https://github.com/solana-mobile/mobile-wallet-adapter) to try connect and signing.

## What it does

- **Home & Watchlist.** Portfolio balance, top closed trades in the last 24h, live trending Solana tokens (`24h / 6h / 1h / 5m`), tokenized stocks (`xStocks`), and a persisted token watchlist.
- **Tracker & 1-Tap Copy Trading.** Four-tab command center (**Wallets · Copy · Lists · Insights**) with curated smart-money lists, overlap buy detection (`2+ tracked wallets`), configurable copy-trade presets (`Safe / Balanced / Degen`), exit mirroring (`Mirror % / Exit all / Hold`), TP/SL alerts, and actionable Android push notifications (`Copy / Sell / View`).
- **Feed.** Live trades from wallets you follow or the most active traders on trending pools, with trade size, entry market cap, live position PnL, and copy-aware quick buy.
- **Discover & Sector Radar.** Search tokens by symbol/CA or jump straight to any Solana wallet, browse **Trending**, **New** DEX launches (`new_pools`), run the **Screener** (`megafilter`) matched to your own safety rules, or track Solana **Sectors** (`AI Agents`, `DePIN`, `Memes`, `DeFi`, `xStocks`) ranked by 24h CoinGecko performance.
- **Token page, Confluence & Custom Safety Rules.** Interactive price/candle chart (`LIVE / 1H / 4H / ALL`) with native haptic scrubbing, **Tracked Wallets Confluence** card (shows when your tracked wallets hold/traded the token with avg entry & ROI), token socials (website, X, Telegram), user-configurable safety rules (`Trench / Balanced / Strict` + per-indicator thresholds), and top 20 holders tagged as Sniper, Insider, Dev, Early, Whale, Exchange or Liquidity pool.
- **Trader profile & Cluster Map.** Holdings, realized PnL over time, win rate, hold time, activity feed, and an interactive **Related Wallet Cluster Map** linking funders, side wallets (`Track all`), and transfer counterparties.
- **Leaderboard & Brand Share Cards.** Period leaderboards (`24h / 7d / 30d`) and exportable Mirra PnL/trader share cards.
- **Non-custodial Buy / Sell.** Custom Quick Zap (`⚡`) & slippage settings, real balance checks, Jupiter Swap V2 routing with 0% Mirra fee (a 0.5% fee via Jupiter's referral program is built in and switched on from the server), and signing in Seeker / Mobile Wallet Adapter.
- **Seeker Mobile-Native Utilities & Pocket Protection.** Automatic **Clipboard Smart Paste** banner when copying any Solana CA, wallet, or explorer URL; **Android Share Sheet (`ACTION_SEND`) & Deep Link** receiver ("Share to Mirra" from Telegram/X/DexScreener/Pump.fun); in-app **QR Camera Scanner** (`expo-camera`) in Discover & Tracker; **Token Price Target Alerts** (`−20% / −10% / +20% / +50% / 2x` or custom USD); and **Whale & Dev Dump Alerts** with 1-tap Sell notifications when a dev or top-10 whale sells $2K+ of a watched/copied token.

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
| Leaderboard, top trades | `/onchain/networks/solana/tokens/{address}/top_traders` |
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
- Holdings come from Solana mainnet RPC via the server; trade history and PnL from CoinGecko.
- **Seeker Genesis Token.** When a wallet holds one (one per Seeker phone), its profile shows a Seeker badge with the token number, and the wallet gets a Seeker tag. Checked onchain with the same rule as `@solana-mobile/skr-genesis-token`: a Token-2022 mint whose group and metadata pointer are the Genesis Token group. Code: `seekerMember` in `apps/server/src/sources/helius.ts`.
- **SKR.** Home shows Seeker's token with its CoinGecko price, 24h change, your SKR balance and a Buy button that signs through your wallet.
- **Onchain reads.** Launch buyers (Sniper, Insider tags), wallet age (Fresh %), a wallet's first funder and its SOL transfers (Related tab) are read from Solana history through Helius, with Alchemy and public RPC as backups.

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
