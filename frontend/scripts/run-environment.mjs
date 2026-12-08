import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const environments = new Set([
  'development',
  'demonstration',
  'production',
]);
const [environment, ...command] = process.argv.slice(2);

if (!environments.has(environment)) {
  console.error(
    'Select an explicit environment: development, demonstration, or production.',
  );
  process.exit(1);
}

if (command.length === 0) {
  console.error('A frontend command is required.');
  process.exit(1);
}

const envFile = resolve('..', `.env.${environment}`);
if (!existsSync(envFile)) {
  console.error(`The required root .env.${environment} file is missing.`);
  process.exit(1);
}

const child = spawn(process.execPath, command, {
  env: {
    ...process.env,
    MIRACLESHINE_ENV: environment,
  },
  stdio: 'inherit',
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => child.kill(signal));
}

child.on('error', (error) => {
  console.error(
    `Could not start the frontend command (${error.code ?? 'unknown error'}).`,
  );
  process.exitCode = 1;
});

child.on('exit', (code, signal) => {
  process.exitCode = code ?? (signal ? 1 : 0);
});
