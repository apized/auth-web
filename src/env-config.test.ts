import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const publicDir = path.join(__dirname, '..', 'public');

const runGenerator = (environment: Record<string, string>) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'auth-web-env-'));
  fs.copyFileSync(path.join(publicDir, 'env.sh'), path.join(dir, 'env.sh'));

  execFileSync('bash', [ path.join(dir, 'env.sh') ], {
    // Only the variables under test are passed through; the generator must not inherit ambient ones.
    env: { PATH: process.env.PATH || '', ...environment } as unknown as NodeJS.ProcessEnv,
    stdio: 'pipe',
  });

  const script = fs.readFileSync(path.join(dir, 'env-config.js'), 'utf8');
  const sandbox: { window: { _env_?: Record<string, string> } } = { window: {} };
  new Function('window', script)(sandbox.window);
  return { script, config: sandbox.window._env_ || {} };
};

test('publishes only the allowlisted configuration variable', () => {
  const { config } = runGenerator({
    AUTH_SERVER_URL: 'https://auth.example.test',
    AUTH_SERVER_SERVICE_HOST: '10.43.31.53',
    KUBERNETES_SERVICE_PORT: '443',
    HOSTNAME: 'auth-web-pod',
    SECRET_TOKEN: 'must-not-be-published',
  });

  expect(config).toEqual({ AUTH_SERVER_URL: 'https://auth.example.test' });
});

test('quotes values so they cannot break out of the generated script', () => {
  const { config } = runGenerator({ AUTH_SERVER_URL: 'https://auth.example.test/a"b\\c' });

  expect(config.AUTH_SERVER_URL).toBe('https://auth.example.test/a"b\\c');
});

test('falls back to an empty value when the variable is absent', () => {
  const { config } = runGenerator({});

  expect(config.AUTH_SERVER_URL).toBe('');
});
