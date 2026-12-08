import { spawn } from 'node:child_process';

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
  console.error('An environment command is required.');
  process.exit(1);
}

const child = spawn(process.execPath, command, {
  env: {
    ...process.env,
    MIRACLESHINE_ENV: environment,
    NODE_ENV: environment === 'production' ? 'production' : 'development',
  },
  stdio: 'inherit',
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => child.kill(signal));
}

child.on('error', (error) => {
  console.error(
    `Could not start the environment command (${error.code ?? 'unknown error'}).`,
  );
  process.exitCode = 1;
});

child.on('exit', (code, signal) => {
  process.exitCode = code ?? (signal ? 1 : 0);
});
