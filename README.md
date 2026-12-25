![KeepYourFee — fail the challenge, keep the fee](docs/banner.webp)

# KeepYourFee

**Fail the challenge. Keep the fee.**

A parody prop-firm challenge checkout with one change: the fee you were about to pay goes into a savings jar in a wallet you control, instead of a prop firm's bank account.

It is a joke on the surface and a real point underneath. Most people who buy a trading challenge fail it, reset, and pay the fee again. KeepYourFee shows you the fee before you pay it, lets you keep it instead, and then shows you how much you kept.

[Live app](https://mohammadharrisbin.github.io/keepyourfee/) · [MIT license](LICENSE)

## What it does

- **Prop-firm-style challenge picker** — 5K, 10K, 25K, 50K and 100K evaluations with typical fees ($49 to $499) and typical rules (8% target, 5% daily loss, 10% max loss). Pick the one you were about to buy.
- **Keep the fee instead** — one click moves the fee into your jar. A second button ("or pay it to a prop firm anyway") records the fee as burned, for when you want to see the damage.
- **Fake local login + demo terminal (paper trading)** — any email and any password works. It creates a demo account in this browser only, next to your wallet; the password is never stored and nothing is sent anywhere. The terminal looks like a prop firm dashboard: a seeded XAU/USD-style price ticks every second, you buy or sell with a lot size, and watch live P&L, balance, equity, rule meters, open positions and trade history.
- **Rules that really run** — profit target 8%, daily loss limit 5%, max loss limit 10% of the size you picked at checkout (5K to 100K). The moment a limit is hit the simulated account is marked passed or failed. If it fails, the fee for that challenge (for example $179 for 25K) goes into your jar automatically, once. If it passes, the challenge is marked passed. All simulated: no real broker, no real money.
- **A local wallet you control** — a real EVM keypair generated in your browser with `ethers`, saved only in this browser's local storage. No account needed, no server, no custody. You can reveal and copy the key; it never leaves your device.
- **Dashboard** — total saved, total burned, failed challenges skipped, what your savings equal in 25K challenges, a kept-vs-burned bar comparison, and a running chart of both lines over time.
- **Record past wasted fees** — add challenges you already paid for. Every entry can be deleted.
- **Share the receipt** — a generated 1200×630 savings card (PNG download) and a read-only share link that carries totals only: saved, burned, kept count. Never the key, never the address.
- **Works as a static site** — Vite + React + TypeScript, all state in `localStorage`, no backend, no API keys, no analytics.

## Screenshots

All screenshots below are real captures of the running app. The `Screenshots` GitHub Actions workflow rebuilds them from the production bundle, so they cannot drift far from the code.

### Desktop

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/desktop-hero.webp" alt="KeepYourFee landing page: Fail the challenge. Keep the fee." /></td>
    <td width="50%"><img src="docs/screenshots/desktop-challenge.webp" alt="Challenge picker with the 50K tier selected, Keep the $299 button and the confirmation toast" /></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/desktop-jar.webp" alt="Your jar section: glass jar visual, milestone progress and the local wallet address" /></td>
    <td><img src="docs/screenshots/desktop-dashboard.webp" alt="Dashboard: fees kept vs fees paid to prop firms, running chart, receipts and the record-a-fee form" /></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/desktop-share.webp" alt="Share panel with the generated savings card and download / copy link buttons" /></td>
    <td width="50%"><img src="docs/screenshots/desktop-terminal.webp" alt="Simulated trading terminal: demo account bar, XAU/USD price chart, rule meters, buy/sell ticket and open positions" /></td>
  </tr>
</table>

### Phone

<table>
  <tr>
    <td width="14.2%"><img src="docs/screenshots/mobile-hero.webp" alt="Phone: KeepYourFee landing page" /></td>
    <td width="14.2%"><img src="docs/screenshots/mobile-challenge.webp" alt="Phone: challenge picker and checkout" /></td>
    <td width="14.2%"><img src="docs/screenshots/mobile-jar.webp" alt="Phone: your jar and the local wallet explanation" /></td>
    <td width="14.2%"><img src="docs/screenshots/mobile-terminal.webp" alt="Phone: simulated trading terminal with price chart and order ticket" /></td>
    <td width="14.2%"><img src="docs/screenshots/mobile-dashboard.webp" alt="Phone: dashboard stats and scoreboard" /></td>
    <td width="14.2%"><img src="docs/screenshots/mobile-chart.webp" alt="Phone: the running kept vs burned chart" /></td>
    <td width="14.2%"><img src="docs/screenshots/mobile-share.webp" alt="Phone: share card and buttons" /></td>
  </tr>
</table>

## The honest part

- **Not a prop firm.** No funded accounts, no trading, no market data, no payouts, no broker, no financial advice.
- **The terminal is a simulation, not a broker.** Prices come from a seeded random generator and tick once a second; they are not real market data. Orders never leave your browser, no real money moves, and there are no payouts. The demo login is not security: any email and password works, the password is never stored, and the account lives in this browser only. A failed simulated challenge adds a ledger entry to your jar; it does not move real money.
- **No real payments.** The site never asks for money and has no backend. Nothing here is connected to any payment provider.
- **No custody.** The site cannot hold, move or freeze funds. Your wallet key and ledger live in your browser only.
- **No blockchain transactions.** The wallet is a locally generated EVM keypair and the jar is a local ledger. If an on-chain jar is ever added, it will run on **Base Sepolia testnet only** and the page will say so plainly. The footer and the ticker already state this.
- **The key is stored unencrypted in local storage.** Treat it as a novelty ledger, not a vault. Clearing site data deletes it.
- **Not affiliated with any real prop firm.** No real company names, logos or brands are used.

## Run it locally

```bash
npm install
npm run dev       # http://localhost:3000
npm test          # vitest: savings logic, share links, wallet, storage, sim rule engine, payout to the jar
npm run build     # typecheck + static build into dist/
npm run preview   # serve the production build on http://localhost:4173
```

No environment variables, no API keys.

## How it is built

- **Vite 5 + React 18 + TypeScript** (strict), static output with a relative base so it runs from any folder or sub-path, including GitHub Pages.
- **ethers 6** for the local EVM wallet (`Wallet.createRandom()`).
- **Hand-drawn SVG chart** (no chart library) with a responsive ResizeObserver layout.
- **Canvas share card** drawn with the same fonts and colours as the app.
- **Self-hosted fonts** via Fontsource: Anton (display), Barlow (body), JetBrains Mono (numbers).
- **Screenshots** by Playwright from the built app; the banner (1280×640) is composed from those real screenshots.

Project layout:

```
src/
  App.tsx                  sections, state and interactions
  main.tsx                 entry point and stylesheet imports
  styles/
    base.css, hero.css, challenge-jar.css, dashboard.css, share-truth.css
    terminal.css           simulated trading terminal, demo login, rule meters, positions
  sections/
    Hero.tsx, Jar.tsx, Dashboard.tsx, Share.tsx
    Terminal.tsx           simulator: ticks, orders, pass/fail, fee into the jar
    TerminalAuth.tsx       fake local login/signup
    TerminalBoard.tsx      stats strip, chart, order ticket, positions, history
    parts.tsx               shared section head and icons
  lib/
    keep.ts                tiers, summaries, chart series, milestones, share links, wallet, storage
    keep.test.ts           vitest suite for the savings logic
    sim.ts                 seeded price feed, rule engine, positions, payout-to-jar rules
    sim.test.ts            vitest suite for the rule engine and payout logic
    simStore.ts            local demo account and simulator storage
    simStore.test.ts       vitest suite for demo account and stored state
    shareCard.ts           canvas drawing for the share card
    useReveal.ts           scroll-reveal hook
  components/              logo, ticker, animated numbers, jar, chart, share panel, terminal widgets
scripts/
  screenshots.mjs          Playwright capture of desktop, phone, terminal and banner
  optimize.mjs             converts shots/*.png into docs/ webp images
  banner.html              1280×640 banner template
.github/workflows/
  deploy.yml               typecheck + test + build + deploy to GitHub Pages
  screenshots.yml          rebuild docs/ images from the running app
```

## License

[MIT](LICENSE)
