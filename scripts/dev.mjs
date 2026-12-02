import { spawn } from 'node:child_process';
import path from 'node:path';

const root = process.cwd();

const api = spawn(process.execPath, ['server/index.mjs'], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, PORT: process.env.PORT || '4000' },
});

const viteBin = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js');
const client = spawn(process.execPath, [viteBin], {
  cwd: root,
  stdio: 'inherit',
});

function shutdown(signal = 'SIGTERM') {
  if (!api.killed) api.kill(signal);
  if (!client.killed) client.kill(signal);
}

process.on('SIGINT', () => {
  shutdown('SIGINT');
  process.exit(0);
});

process.on('SIGTERM', () => {
  shutdown('SIGTERM');
  process.exit(0);
});

api.on('exit', (code) => {
  if (code && code !== 0) {
    shutdown();
    process.exit(code);
  }
});

client.on('exit', (code) => {
  shutdown();
  process.exit(code ?? 0);
});
