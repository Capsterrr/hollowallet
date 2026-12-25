# HOLLO Wallet

HOLLO Wallet is a private, non-custodial multi-chain crypto wallet for the web. It combines a Cake Wallet-inspired interface with local encrypted key storage, on-chain sending and receiving, DEX swaps across seven EVM networks, portfolio tracking, NFT and dApp browsing, staking, and optional Tor-backed privacy proxying.

## Features

- **Self-custody onboarding** — generate a 12- or 24-word BIP-39 wallet, derive a BIP-85 child seed, or restore from a mnemonic, private key, or Shamir shares.
- **Encrypted local vault** — wallets are encrypted with AES-256-GCM using a PBKDF2-salted PIN hash. Multiple wallets, a decoy/duress PIN, and anti-phishing verification are supported.
- **Multi-chain support** — Ethereum, BNB Chain, Polygon, Arbitrum, Optimism, Avalanche C-Chain, and Base, plus portfolio views for additional networks.
- **Send & receive** — EIP-681 QR codes, chain-aware receive requests, QR scanning, EIP-1559/legacy gas controls, ABI decoding, and a transparent confirmation screen before signing.
- **Built-in DEX swap** — live on-chain quotes, route discovery, slippage controls, automatic allowance handling, and native gas balance pre-checks.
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
| `ALLOWED_ORIGINS` | Same origin | Comma-separated CORS origin allowlist. |

## Deployment

### Docker

The repository includes a `Dockerfile` that bundles Tor and the production server:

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

`vercel.json` configures the Vite build. The `api/` directory provides lightweight serverless endpoints so the UI degrades gracefully: `/api/tor-status` reports privacy mode as inactive, and `/api/vpn/*` and `/api/proxy` return clear messages. Tor privacy routing requires the full Docker/Render deployment. Set any `VITE_*` variables in the Vercel project settings before building, then deploy with `vercel deploy --prod` or connect the Git repository to the Vercel project.

## Security Notes

- Private keys and seed phrases never leave the browser. Only signed raw transactions and read-only RPC queries are sent to the backend proxy.
- The local vault is encrypted with a key derived from the user's PIN. HOLLO cannot recover a lost PIN or seed phrase.
- Always verify the recipient address, network, amount, and fee on the confirmation screen before signing.
- Never share your seed phrase, private key, or PIN. HOLLO support will never ask for them.
- Smart contract swaps involve risk, including slippage, impermanent loss, and contract bugs. Do your own research.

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
