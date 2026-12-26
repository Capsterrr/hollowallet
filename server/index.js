import express from 'express';
import axios from 'axios';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';
import { SocksProxyAgent } from 'socks-proxy-agent';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
const PORT = process.env.PORT || 10000;

const TOR_PROXY = process.env.TOR_PROXY || 'socks5h://localhost:9050';
const DEFAULT_ALLOWED_HOSTS = [
  // EVM RPC endpoints
  'eth.llamarpc.com',
  'ethereum-rpc.publicnode.com',
  '1rpc.io',
  'bsc-dataseed.binance.org',
  'bsc-rpc.publicnode.com',
  'polygon-rpc.com',
  'polygon-bor-rpc.publicnode.com',
  'arb1.arbitrum.io',
  'arbitrum-one-rpc.publicnode.com',
  'mainnet.optimism.io',
  'optimism-rpc.publicnode.com',
  'api.avax.network',
  'avalanche-c-chain-rpc.publicnode.com',
  'mainnet.base.org',
  'base-rpc.publicnode.com',
  // Explorers, pricing & multi-chain read endpoints
  'etherscan.io',
  'bscscan.com',
  'polygonscan.com',
  'arbiscan.io',
  'optimistic.etherscan.io',
  'snowtrace.io',
  'basescan.org',
  'blockscout.com',
  'blockstream.info',
  'api.trongrid.io',
  'tronscan.org',
  'solscan.io',
  'blockchair.com',
  'api.mainnet-beta.solana.com',
  'api.coingecko.com',
].join(',');

const ALLOWED_HOSTS = process.env.ALLOWED_HOSTS || DEFAULT_ALLOWED_HOSTS;
const ALLOWED_HOSTS_LIST = ALLOWED_HOSTS.split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);
// Always trust the official Vercel frontend origin so Tor proxying works cross-origin when
// VITE_API_BASE_URL points at Render; ALLOWED_ORIGINS adds further explicit origins.
const DEFAULT_ALLOWED_ORIGINS = ['https://hollowallet.vercel.app'];
const ALLOWED_ORIGINS_LIST = Array.from(
  new Set([
    ...DEFAULT_ALLOWED_ORIGINS,
    ...(process.env.ALLOWED_ORIGINS || '')
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean),
  ])
);

let proxyAgent = null;
let torHost = 'localhost';
let torPort = 9050;

try {
  const parsedTor = new URL(TOR_PROXY.replace(/^socks5h?:/, 'http:'));
  torHost = parsedTor.hostname || 'localhost';
  torPort = parsedTor.port ? parseInt(parsedTor.port, 10) : 9050;
  proxyAgent = new SocksProxyAgent(TOR_PROXY);
} catch {
  proxyAgent = null;
}

function checkTorReachable(timeoutMs = 1200) {
  if (!proxyAgent) return Promise.resolve(false);
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: torHost, port: torPort });
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
  });
}

// Allowed JSON-RPC methods (read-only queries + signed transaction broadcast)
const ALLOWED_RPC_METHODS = new Set([
  'eth_call',
  'eth_getBalance',
  'eth_blockNumber',
  'eth_getBlockByNumber',
  'eth_getBlockByHash',
  'eth_getTransactionByHash',
  'eth_getTransactionReceipt',
  'eth_getTransactionCount',
  'eth_gasPrice',
  'eth_estimateGas',
  'eth_chainId',
  'eth_getCode',
  'eth_getLogs',
  'eth_getStorageAt',
  'eth_getBlockTransactionCountByHash',
  'eth_getBlockTransactionCountByNumber',
  'eth_feeHistory',
  'eth_maxPriorityFeePerGas',
  'eth_sendRawTransaction',
  'net_version',
  'net_listening',
  'web3_clientVersion',
  'getBalance',
]);

function isPrivateOrLoopbackHost(hostname) {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (lower === 'localhost' || lower === '::1' || lower === '::' || lower.endsWith('.local')) return true;
  if (
    /^(?:127|10|0)\./.test(lower) ||
    /^192\.168\./.test(lower) ||
    /^169\.254\./.test(lower) ||
    /^100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(lower)
  ) {
    return true;
  }
  if (/^f[cd][0-9a-f]{2}:/.test(lower) || /^fe[89ab][0-9a-f]:/.test(lower)) return true;
  const match172 = lower.match(/^172\.(\d+)\./);
  if (match172) {
    const second = parseInt(match172[1], 10);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

export function isAllowedHost(url) {
  try {
    const urlObj = new URL(url);
    if (urlObj.protocol !== 'https:') {
      return false;
    }
    const hostname = urlObj.hostname.toLowerCase();
    if (isPrivateOrLoopbackHost(hostname)) {
      return false;
    }
    return ALLOWED_HOSTS_LIST.some((host) => hostname === host || hostname.endsWith(`.${host}`));
  } catch {
    return false;
  }
}

const PROXY_RESPONSE_CONFIG = {
  // Never follow redirects: a permitted host could redirect to a private or non-allowlisted target.
  maxRedirects: 0,
  validateStatus: (status) => status >= 200 && status < 300,
  maxContentLength: 2 * 1024 * 1024,
  maxBodyLength: 2 * 1024 * 1024,
};

function upstreamErrorStatus(error, fallback = 502) {
  const status = error?.response?.status;
  if (typeof status === 'number' && status >= 400 && status <= 599) {
    return status;
  }
  return fallback;
}

export function isAllowedRpcPayload(data) {
  if (!data || typeof data !== 'object') return false;
  const items = Array.isArray(data) ? data : [data];
  // Reject empty batches and bound batch size so a single request cannot fan out unlimited upstream calls.
  if (items.length === 0 || items.length > 10) return false;
  return items.every((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
    if (item.jsonrpc !== '2.0' || typeof item.method !== 'string' || !ALLOWED_RPC_METHODS.has(item.method)) {
      return false;
    }
    if (item.params !== undefined) {
      const p = item.params;
      const isPlainObject = typeof p === 'object' && p !== null && !Array.isArray(p);
      if (!Array.isArray(p) && !isPlainObject) return false;
    }
    if (item.id !== undefined && item.id !== null) {
      if (typeof item.id !== 'string' && typeof item.id !== 'number') return false;
    }
    return true;
  });
}

// Same-origin and explicit allowlisted-origin CORS check
app.use((req, res, next) => {
  const origin = req.headers.origin;
  res.setHeader('Vary', 'Origin');

  if (!origin) {
    return next();
  }

  try {
    const originHost = new URL(origin).host;
    const requestHost = req.get('host');
    const isSameOrigin = Boolean(requestHost && originHost === requestHost);
    const isExplicitlyAllowed = ALLOWED_ORIGINS_LIST.includes(origin);

    if (!isSameOrigin && !isExplicitlyAllowed) {
      return res.status(403).json({ error: 'Cross-origin requests are not allowed' });
    }

    if (isExplicitlyAllowed) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }

    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    return next();
  } catch {
    return res.status(403).json({ error: 'Invalid Origin header' });
  }
});

app.use((req, res, next) => {
  res.removeHeader('X-Powered-By');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '0');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=(), payment=(), usb=()');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: https:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'; upgrade-insecure-requests; connect-src 'self' https://eth.llamarpc.com https://ethereum-rpc.publicnode.com https://1rpc.io https://bsc-dataseed.binance.org https://bsc-rpc.publicnode.com https://polygon-rpc.com https://polygon-bor-rpc.publicnode.com https://arb1.arbitrum.io https://arbitrum-one-rpc.publicnode.com https://mainnet.optimism.io https://optimism-rpc.publicnode.com https://api.avax.network https://avalanche-c-chain-rpc.publicnode.com https://mainnet.base.org https://base-rpc.publicnode.com https://api.etherscan.io https://eth.blockscout.com https://polygon.blockscout.com https://arbitrum.blockscout.com https://optimism.blockscout.com https://base.blockscout.com https://api.coingecko.com https://api.mainnet-beta.solana.com https://blockstream.info https://api.trongrid.io https:;"
  );
  if (req.path.startsWith('/api/')) {
    res.setHeader('Cache-Control', 'no-store');
  }
  next();
});

app.use(
  express.static(path.join(__dirname, '../dist'), {
    maxAge: '1y',
    etag: true,
    lastModified: true,
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.html')) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      }
    },
  })
);

app.use(express.json({ limit: '32kb' }));

const rateLimit = new Map();
const RATE_LIMIT = 150;
const RATE_WINDOW = 60000;

function rateLimitMiddleware(req, res, next) {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const now = Date.now();

  if (!rateLimit.has(ip)) {
    rateLimit.set(ip, { count: 0, resetTime: now + RATE_WINDOW });
  }

  const userLimit = rateLimit.get(ip);
  if (now > userLimit.resetTime) {
    userLimit.count = 0;
    userLimit.resetTime = now + RATE_WINDOW;
  }

  userLimit.count++;
  if (userLimit.count > RATE_LIMIT) {
    return res.status(429).json({ error: 'Too many requests' });
  }

  next();
}

app.use(rateLimitMiddleware);

const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [ip, entry] of rateLimit) {
    if (now > entry.resetTime + RATE_WINDOW) {
      rateLimit.delete(ip);
    }
  }
}, 60000);
cleanupTimer.unref();

app.get('/api/health', async (req, res) => {
  const torReachable = await checkTorReachable();
  res.json({
    status: 'ok',
    timestamp: Date.now(),
    tor: torReachable ? 'active' : 'inactive',
  });
});

app.get('/api/tor-status', async (req, res) => {
  const torReachable = await checkTorReachable();
  res.json({
    status: torReachable ? 'active' : 'inactive',
    message: torReachable ? 'Tor SOCKS5 proxy is reachable' : 'Tor daemon not reachable on configured TOR_PROXY',
  });
});

app.post('/api/vpn/connect', async (req, res) => {
  const { provider } = req.body || {};

  if (provider === 'tor') {
    const torReachable = await checkTorReachable();
    if (torReachable) {
      return res.json({ success: true, message: 'Connected to Tor SOCKS5 proxy', provider: 'tor' });
    }
    return res.status(503).json({
      success: false,
      error: 'Tor daemon is not running or unreachable on server TOR_PROXY',
    });
  }

  return res.status(400).json({ success: false, error: 'Unknown provider' });
});

app.post('/api/vpn/disconnect', async (req, res) => {
  res.json({ success: true, message: 'Disconnected from Tor proxy' });
});

app.get('/api/proxy', async (req, res) => {
  const { url } = req.query;

  if (!url || typeof url !== 'string') {
    return res.status(400).json({ error: 'Missing url parameter' });
  }

  if (!isAllowedHost(url)) {
    return res.status(403).json({ error: 'Host not allowed' });
  }

  const torReachable = await checkTorReachable();
  if (!torReachable) {
    return res.status(503).json({ error: 'Tor daemon is unreachable; refusing to leak unproxied request' });
  }

  try {
    const response = await axios.get(url, {
      ...PROXY_RESPONSE_CONFIG,
      httpAgent: proxyAgent,
      httpsAgent: proxyAgent,
      timeout: 30000,
      headers: {
        'User-Agent': 'HOLLO-Wallet-Privacy-Proxy/1.0',
        Accept: 'application/json, text/plain, */*',
      },
    });
    res.json(response.data);
  } catch (error) {
    res.status(upstreamErrorStatus(error)).json({ error: 'Failed to fetch upstream resource' });
  }
});

app.post('/api/proxy', async (req, res) => {
  const queryUrl = typeof req.query?.url === 'string' ? req.query.url : null;
  const body = req.body || {};
  const url = body.url || queryUrl;
  const data = body.url ? body.data : body;

  if (!url || typeof url !== 'string') {
    return res.status(400).json({ error: 'Missing url parameter' });
  }

  if (!isAllowedHost(url)) {
    return res.status(403).json({ error: 'Host not allowed' });
  }

  if (!isAllowedRpcPayload(data)) {
    return res.status(403).json({ error: 'RPC method not allowed' });
  }

  const torReachable = await checkTorReachable();
  if (!torReachable) {
    return res.status(503).json({ error: 'Tor daemon is unreachable; refusing to leak unproxied request' });
  }

  try {
    const response = await axios({
      ...PROXY_RESPONSE_CONFIG,
      method: 'POST',
      url,
      data,
      httpAgent: proxyAgent,
      httpsAgent: proxyAgent,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'HOLLO-Wallet-Privacy-Proxy/1.0',
        Accept: 'application/json',
      },
    });
    res.json(response.data);
  } catch (error) {
    res.status(upstreamErrorStatus(error)).json({ error: 'Failed to fetch upstream RPC resource' });
  }
});

app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'API route not found' });
  }
  return res.sendFile(path.join(__dirname, '../dist/index.html'));
});

app.use((err, req, res, _next) => {
  void _next;
  console.error('Server error:', err?.message || err);
  res.status(500).json({ error: 'Internal server error' });
});

if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, async () => {
    const torReachable = await checkTorReachable();
    console.log(`Server running on port ${PORT}`);
    console.log(`Tor SOCKS5 Proxy (${TOR_PROXY}): ${torReachable ? 'Reachable' : 'Unreachable'}`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  });
}
