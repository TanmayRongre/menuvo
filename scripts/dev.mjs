import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

const children = [
  { name: 'server', cwd: path.join(rootDir, 'server') },
  { name: 'client', cwd: path.join(rootDir, 'client') },
].map(({ name, cwd }) => {
  const child = spawn('npm run dev', {
    cwd,
    stdio: 'inherit',
    shell: true,
  });
  child.on('error', (error) => {
    console.error(`[${name}] failed to start:`, error.message);
    shutdown(1);
  });
  return { name, child };
});

let shuttingDown = false;

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const { child } of children) {
    if (!child.killed && child.exitCode === null) {
      child.kill('SIGTERM');
    }
  }
  process.exit(exitCode);
}

for (const { name, child } of children) {
  child.on('exit', (code) => {
    if (!shuttingDown) {
      console.error(`[${name}] exited with code ${code ?? 0}`);
      shutdown(code ?? 0);
    }
  });
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
