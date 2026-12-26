import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(__dirname, '..');

const dataDir = process.env.TOR_DATA_DIR || '/tmp/tor-data';
fs.mkdirSync(dataDir, { recursive: true });

// Start Tor daemon and the Express server as managed child processes so signals
// (SIGTERM on Render deploys/stops) are forwarded cleanly and no process is orphaned.
const tor = spawn(
  'tor',
  [
    '--ClientOnly',
    '1',
    '--SocksPort',
    '9050',
    '--DataDirectory',
    dataDir,
    '--Log',
    'notice stdout',
  ],
  { stdio: 'inherit' }
);

const server = spawn('node', ['server/index.js'], {
  cwd: appRoot,
  env: process.env,
  stdio: 'inherit',
});

let shuttingDown = false;
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  tor.kill(signal);
  server.kill(signal);
  setTimeout(() => process.exit(0), 5000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

tor.on('exit', (code) => {
  console.error(`Tor daemon exited unexpectedly (code ${code})`);
  if (!shuttingDown) {
    server.kill('SIGTERM');
    process.exit(code || 1);
  }
});

server.on('exit', (code) => {
  console.error(`Express server exited (code ${code})`);
  if (!shuttingDown) {
    tor.kill('SIGTERM');
    process.exit(code || 1);
  }
});
