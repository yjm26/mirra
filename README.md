# Mirra

Follow the Solana wallets that win, see what they trade the moment they trade it, and check who holds a token before you buy. A native Android app for Seeker, built on CoinGecko on-chain data.

Built for **Long Tail: Seeker Mobile Apps with CoinGecko Data** (Superteam Earn, December 2026).

| Home | Feed | Token | Trader |
| --- | --- | --- | --- |
| ![Home](docs/screens/home.png) | ![Feed](docs/screens/feed.png) | ![Token](docs/screens/token.png) | ![Trader](docs/screens/profile.png) |

## What it does

- **Feed.** Live trades from wallets you follow, or from the most active traders on today's trending pools. Each card shows the trade, the market cap it happened at, and where that position stands now.
- **Trade detail.** Tap a trade for the price chart with the trader's average entry, their position, PnL and every buy and sell.
- **Token page.** Price chart (1H / 4H / ALL), market cap, liquidity, volume, pool age, and the top 20 holders tagged as Sniper, Insider, Dev, Early, Whale, Exchange or Liquidity pool.
- **Trader profile.** Realized PnL over time, win rate, hold time and best trades for any wallet.
- **Leaderboard.** Top traders across today's trending tokens.
- **PnL card.** A shareable image of a trade or a wallet's PnL.
- **Buy / sell.** Amount entry with your real balance, a review step, then signing in your wallet.

## How CoinGecko API is used

All CoinGecko calls go through `apps/server`, so the API key never ships in the APK. Endpoints (on-chain, network `solana`):

| Feature | Endpoint |
| --- | --- |
| Trending tokens, Home and Discover | `/onchain/networks/solana/trending_pools` |
| Token page header and stats | `/onchain/networks/solana/tokens/{address}?include=top_pools` |
| Token price chart | `/onchain/networks/solana/pools/{pool}/ohlcv/{timeframe}` |
| Token search | `/onchain/search/pools` |
| Top holders with PnL, holder tags | `/onchain/networks/solana/tokens/{address}/top_holders` |
| Leaderboard, top trades | `/onchain/networks/solana/tokens/{address}/top_traders` |
| Active traders for the For You feed | `/onchain/networks/solana/pools/{pool}/trades` |
| Token prices, logos and supply for PnL | `/onchain/networks/solana/tokens/multi/{addresses}` |
| SOL price history for PnL in USD | `/coins/solana/market_chart` |

**Holder tags** combine CoinGecko's top holders (share of supply, average buy price) with the token's first trades read from Solana:

- **Early:** average entry at 10% of today's market cap or less (from CoinGecko's average buy price × supply).
- **Sniper:** first buy within 2 minutes of launch.
- **Insider:** bought in the launch block, or received tokens straight from the creator.
- **Whale:** holds 2% or more of supply.
- **Liquidity pool:** the address is one of the token's pools.

Data is attributed to CoinGecko on every screen that shows it.

## How Solana Mobile is used

- The app is scaffolded from the official template: `npx solana-mobile@latest create -t expo-kit-minimal` (see the first commit). The UI written from 1 Dec was moved onto it on 12 Dec.
- Wallet connect and signing go through the template's `SeekerWalletProvider` (`apps/mobile/src/components/seeker-wallet-provider.tsx`), which uses Seeker Connect and Mobile Wallet Adapter.
- Wallet history and balances come from Solana mainnet RPC (Helius) via the server.

## Run it

Requirements: Node 24, pnpm 10, Android Studio or a device with the [Fake Wallet](https://docs.solanamobile.com) for the wallet flow.

```bash
pnpm install

# Server: CoinGecko + Helius proxy
cp apps/server/.env.example apps/server/.env   # add your keys
pnpm server

# App
cd apps/mobile
pnpm fonts                                      # downloads Switzer from Fontshare (not redistributable)
echo "EXPO_PUBLIC_API_URL=http://<your-ip>:4500" > .env
pnpm android
```

`apps/server/.env.example` lists every variable. No real keys are in this repo.

## Layout

```
apps/mobile    Expo app (Solana Mobile template, Expo Router, React Query)
apps/server    Node 24 server: CoinGecko + Helius proxy, PnL engine, SQLite cache
packages/core  Shared PnL math and schemas
```

## Built during the hackathon

Everything in this repo was built from 1 December 2026.
