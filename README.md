# HOLLO Wallet

HOLLO Wallet is a private, non-custodial multi-chain crypto wallet for the web. It combines a Cake Wallet-inspired interface with local encrypted key storage, on-chain sending and receiving, DEX swaps across seven EVM networks, portfolio tracking, NFT and dApp browsing, staking, and optional Tor-backed privacy proxying.

## Features

- **Self-custody onboarding** — generate a 12- or 24-word BIP-39 wallet, derive a BIP-85 child seed (requires current vault PIN), or restore from a mnemonic, private key, or recovery shares.
- **Encrypted local vault** — wallets are encrypted with AES-256-GCM using a PBKDF2-SHA256 (600,000 iterations) key derived from a 6-digit PIN. Includes separate master and decoy/duress vaults, non-disableable auto-lock (5–240 min), unlock backoff after repeated failures, and anti-phishing phrase/emoji.
- **Multi-chain support** — Ethereum, BNB Chain, Polygon, Arbitrum, Optimism, Avalanche C-Chain, and Base for signing/sending/swapping. Bitcoin, Solana, Tron, and Monero are **not yet supported for native transactions** and are clearly marked "Coming Soon"; non-EVM receive screens warn users not to send non-EVM assets to the displayed EVM address.
- **Send & receive** — strict EIP-681 QR parsing (`value` is always interpreted in atomic wei, never guessed), chain-aware receive requests, QR scanning, fail-closed gas simulation and contract checks, immutable review snapshots (what you review is what is signed), and synchronous double-broadcast protection.
- **Built-in DEX swap** — curated token allowlist, live on-chain quotes valid for 90 seconds, what-you-see-is-what-you-sign `amountOutMin` enforcement, pre-approval market minimum check, exact-amount router allowances with zero-reset, and native gas balance pre-checks.
- **Liquid staking** — Ethereum mainnet Lido (`submit`) with an explicit review screen, variable protocol reward disclosure (no guaranteed APY), and stETH risk warnings.
- **Portfolio & activity** — live USD pricing, allocation breakdown, resilient balance syncing, custom ERC-20 imports, and transaction history lookup.
- **Privacy tools** — optional Tor SOCKS5h proxying through the bundled Express privacy proxy, with a live Tor status indicator.
- **Cake Wallet-inspired design** — deep navy canvas, periwinkle accents, orange hero card, circular action buttons, pill navigation, rounded asset cards, and mobile bottom sheets.

## Supported Swap Networks

| Network | Engine | Router |
| --- | --- | --- |
| Ethereum | Uniswap V2 | Uniswap V2 Router02 |
| BNB Chain | Uniswap V2-compatible | PancakeSwap V2 Router |
| Polygon | Uniswap V2-compatible | QuickSwap V2 Router |
| Base | Uniswap V2-compatible | Base V2 Router |
| Optimism | Uniswap V3 | SwapRouter + QuoterV2 |
| Arbitrum One | Uniswap V3 | SwapRouter + QuoterV2 |
| Avalanche C-Chain | Trader Joe | JoeRouter02 (WAVAX/AVAX aware) |

Swaps route through the best available path for the selected pair, including multi-hop V2 routes, V3 fee-tier discovery, and wrapped-native handling on V3 and Trader Joe.

## Tech Stack

- React 19, TypeScript, Vite 8
- Material UI 7 with a custom HOLLO theme
- ethers v5, qrcode, jsqr
- framer-motion, lucide-react
- Express privacy proxy with Tor (`socks-proxy-agent`)
- Vitest and Testing Library

## Getting Started

### Prerequisites

- Node.js 18+ (Node 20+ recommended)
- npm 9+

### Development

```bash
npm install
npm run dev
```

The Vite dev server serves the app locally. API and privacy proxy requests can be pointed at the Express server with `VITE_API_BASE_URL`.

### Production Build

```bash
npm run build
npm start
```

`npm start` runs `server/index.js`, which serves the built `dist/` assets and exposes the privacy proxy/API endpoints on `PORT` (default `10000`).

### Tests, Type Check, and Lint

```bash
npm test
npm run typecheck
npm run lint
```

## Environment Variables

Copy `.env.example` to `.env` and configure as needed. All variables are optional; with the defaults, fee collection is disabled and the app reads public RPC endpoints.

| Variable | Purpose |
| --- | --- |
| `VITE_API_BASE_URL` | Backend base URL. Leave blank when the frontend and Express server share the same origin. |
| `VITE_ETHERSCAN_KEY` | Optional Etherscan V2 API key for transaction history lookups. |
| `VITE_FEE_WALLET_EVM` | Default EVM fee recipient address (`0x...`). Leave blank to disable fee collection. |
| `VITE_FEE_WALLET_<CHAIN>` | Per-chain fee recipient override (`ETHEREUM`, `BSC`, `POLYGON`, `ARBITRUM`, `OPTIMISM`, `AVALANCHE`, `BASE`). |
| `VITE_SWAP_FEE_BPS` | Swap service fee in basis points (1 bps = 0.01%, maximum 500 bps / 5%). Default `30`. |
| `VITE_SEND_FEE_BPS` | Send service fee in basis points. Default `0`. |

### Swap Fee Configuration

Service fees are only collected when a valid fee recipient address is configured for the active chain (or the shared EVM default). Configure `VITE_SWAP_FEE_BPS` between `0` and `500`. The fee is included in the route amount and shown in the swap confirmation breakdown before the user signs.

### Server Variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `10000` | Port for the Express server. |
| `TOR_PROXY` | `socks5h://localhost:9050` | SOCKS5h proxy used for privacy mode. |
| `ALLOWED_HOSTS` | Built-in allowlist | Comma-separated host allowlist for the privacy proxy. |
| `ALLOWED_ORIGINS` | Same origin + `https://hollowallet.vercel.app` | Additional comma-separated CORS origin allowlist (merged with defaults). |

## Deployment

### Docker

The repository includes a multi-stage `Dockerfile` (Node 22 build stage with `npm ci`, slim runtime stage) that bundles Tor and the production server, runs as the non-root `node` user, and uses `scripts/docker-entrypoint.mjs` to supervise both the Tor daemon and the Node server (exiting if either crashes). A `.dockerignore` prevents `.env`, `.git`, and local `node_modules` from entering image layers:

```bash
docker build -t hollowallet .
docker run -p 10000:10000 hollowallet
```

### Render

`render.yaml` defines a Docker web service named `hollowallet` on port `10000` with Tor enabled. The full-stack deployment (Express server + Tor daemon + frontend) is live at:

- **https://hollowallet-s90m.onrender.com**

The free Render plan spins down after inactivity, so the first request after idle may take 30–60 seconds. Connect the repository in Render for automatic deploys on push, or deploy with the Render CLI:

```powershell
render blueprints create --repo https://github.com/Capsterrr/hollowallet --branch master
```

You can also adjust `deploy.ps1` with your `RENDER_API_KEY` and run it.

### Vercel

The static frontend deployment is live at:

- **https://hollowallet.vercel.app**

`vercel.json` configures `npm ci`, the Vite build, strict security headers (CSP with `script-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`), and immutable asset caching. The `api/` directory provides serverless fallbacks: `/api/proxy` returns `503`, so Tor RPC routing on the Vercel domain requires setting `VITE_API_BASE_URL=https://hollowallet-s90m.onrender.com` in Vercel Project Settings → Environment Variables (Production) **before** building. The Render Express server allowlists the `https://hollowallet.vercel.app` origin by default (`ALLOWED_ORIGINS`). Set any other `VITE_*` variables in Vercel before deploying (`vercel deploy --prod` or Git-connected deploy).

## Security Notes

- Private keys and seed phrases never leave the browser. Only signed raw transactions and read-only RPC queries are sent to the backend proxy.
- The local vault is encrypted with a key derived from the user's PIN. New PINs must be exactly 6 digits (existing 4-5 digit PINs remain unlockable). Because a short numeric PIN can still be brute-forced offline if a device is compromised, use a strong device passcode and move high-value funds to a hardware wallet. HOLLO cannot recover a lost PIN or seed phrase.
- Sends and swaps re-validate addresses, amounts, balances, and gas before signing. The confirmation screen renders an immutable snapshot of the recipient, network/chain ID, asset contract/decimals, gas estimate, and any platform fee, and refuses to open if gas simulation or contract checks fail. Contract recipients and address-poisoning lookalikes trigger explicit warnings. RPC responses are verified against the expected `eth_chainId` on every fallback.
- Custom ERC-20 imports verify contract bytecode, on-chain `symbol()`/`decimals()` consistency. Custom networks must use HTTPS RPC URLs, never default Chain ID to 1, and pass a live `eth_chainId` check before being saved. Explorer links are restricted to `https:` URLs.
- Custom Shamir recovery shares use an **unauthenticated custom hex format over GF(256)** — they are **not SLIP-39** and are not compatible with hardware wallets or other SLIP-39 wallets. Reconstruction verifies the BIP-39 checksum to catch mistyped/mismatched shares, but tampered shares can never be relied on without testing recovery first.
- **Session PIN in browser memory/storage:** to avoid re-prompting on tab refresh, the session PIN is stored obfuscated (XOR-split) in `sessionStorage`. This is obfuscation, not encryption against a compromised browser or an active XSS session. Close/lock the wallet on shared devices.
- **Known residual dependency advisory:** `ethers` v5 depends on `elliptic@6.6.1`, which has low-severity advisories with no patched v5 release. Migrating to `ethers` v6 is recommended in a planned release.
- **Non-atomic platform fees:** when a fee recipient is configured, platform fees are sent as a separate follow-up transfer after the primary transaction confirms. If the fee transfer fails, `feeError` is reported and surfaced in the transaction banner rather than hidden.
- Always verify the recipient address, network, amount, and fee on the confirmation screen before signing.
- Never share your seed phrase, private key, or PIN. HOLLO support will never ask for them.
- Smart contract swaps and staking involve risk, including slippage, impermanent loss, smart-contract bugs, and loss of peg. Do your own research.
- **Legal & compliance boundary:** HOLLO is designed as non-custodial client-side software. Do **not** custody other people's funds, collect other people's seed phrases/keys, or promise guaranteed returns. Operators handling other people's crypto or offering exchange/staking services may trigger money-transmission, VASP/CASP (e.g. FinCEN, state MTL, EU MiCA) licensing, sanctions screening, tax, and consumer-disclosure obligations. Consult qualified legal counsel before operating a fee-collecting or multi-user service.

## Project Structure

```text
src/
  components/     UI components (dashboard, onboarding, brand logo)
  context/        Wallet state, vault encryption, balances, and network switching
  config/         Fee configuration and chain metadata
  utils/          Crypto, RPC, swap engines, QR parsing, and staking helpers
  theme.ts        HOLLO design tokens and Material UI theme
server/
  index.js        Express static server and Tor privacy proxy
public/           Brand icons and favicon
```

## License

Private project. All rights reserved.
