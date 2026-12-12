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

Two colours do all the work: cobalt and white (black and white in the light theme). Green and red only mean up and down.

- **Cobalt** fills what you can act on or have picked: the primary button, the selected tab or range, the active nav item. Text on cobalt is always white.
- **The logo** is never cobalt. It is white on dark and black on light.

| Role | Light | Dark |
| --- | --- | --- |
| Background | `#FFFFFF` | `#0E1116` |
| Surface (cards) | `#F4F6F8` | `#161A21` |
| Text | `#111418` | `#EEF1F5` |
| Cobalt | `#2D4BFF` | `#4462FF` |
| Up / down | `#0E9F62` / `#E0464C` | `#3DD68C` / `#FF6B6B` |

The theme follows the phone, or Settings > Appearance (System, Light, Dark). It is picked when the app opens. Colours live in `apps/mobile/src/shared/theme/palettes.ts`. In the web dev build, `?palette=cobalt` or `?palette=cobaltDark` previews a theme.
