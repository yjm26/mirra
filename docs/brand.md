# Mirra brand direction

**Idea.** Mirra is a mirror held up to the wallets that win. It shows what they do, plainly and fast, so you can copy or skip. The brand should feel like a calm trading desk, not a casino.

## Principles

1. **Numbers first.** The biggest thing on any screen is a figure: price, PnL, market cap. Labels are short and small.
2. **Three colours, each with one job.**
   - Black and white carry the layout and text.
   - The accent marks what you can act on: primary buttons, the selected tab or range, the logo.
   - Green and red only mean up and down. Never use them for buttons or decoration.
3. **Flat and square.** No gradients, glows or shadows, and no rounded corners. Logos and avatars are the only round shapes.
4. **One action per screen.** Each screen has one accent-filled button, for example Buy on a token page.
5. **Say where data comes from.** Every data screen credits CoinGecko. Estimates say they are estimates.

## Type

- Switzer Semibold for titles and headings.
- Switzer Light for big numbers.
- Switzer Regular for body text.
- Numbers are always tabular.

## Colour

| Role | Value |
| --- | --- |
| Background | `#FFFFFF` |
| Surface (cards) | `#F4F6F8` |
| Text | `#111418` |
| Up | `#0E9F62` |
| Down | `#E0464C` |
| Accent | one of the options below |

Accent options, defined in `apps/mobile/src/shared/theme/palettes.ts`:

| Name | Fill | Reads as |
| --- | --- | --- |
| Cobalt | `#2D4BFF` | trusted, precise (default) |
| Ember | `#FF6A1F` | energetic, degen-friendly |
| Violet | `#6E4BFF` | playful, crypto-native |
| Lime | `#C6F432` | loud, needs dark text on top |

To preview any palette in the web dev build, add `?palette=cobalt` (or another name) to the URL.

![Accent options, Home](screens/accent-home.png)
![Accent options, Token](screens/accent-token.png)
