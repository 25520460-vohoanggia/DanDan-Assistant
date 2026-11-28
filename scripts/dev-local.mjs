import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const envPath = path.join(root, 'backend', '.env');
const envExamplePath = path.join(root, 'backend', '.env.example');

if (!fs.existsSync(envPath) && fs.existsSync(envExamplePath)) {
  fs.copyFileSync(envExamplePath, envPath);
  console.log('[dev-local] Đã tự tạo backend/.env từ backend/.env.example (chế độ SQLite Local).');
}

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

function launch(name, args) {
  const child = spawn(npmCmd, args, {
    cwd: root,
    stdio: 'inherit',
    shell: isWin
  });
  child.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(`[${name}] đã dừng với mã lỗi ${code}`);
    }
  });
  return child;
}

console.log('[dev-local] Đang khởi động đồng thời Backend (:4000) và Web (:5173)...');
const backend = launch('backend', ['--prefix', 'backend', 'run', 'dev']);
const web = launch('web', ['--prefix', 'web', 'run', 'dev']);

function shutdown() {
  backend.kill();
  web.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
