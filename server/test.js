import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = mkdtempSync(join(tmpdir(), 'dash-test-'));
const port = 3999;
const server = spawn(process.execPath, [fileURLToPath(new URL('./index.js', import.meta.url))], {
  env: { ...process.env, API_PORT: String(port), DB_FILE: join(dir, 'test.db') },
});
await new Promise((resolve) => server.stdout.once('data', resolve));

const account = { name: 'Teste', email: 'teste@example.com', password: 'senha-de-teste-123' };
let cookie = '';

async function call(method, path, body) {
  const response = await fetch(`http://127.0.0.1:${port}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: body && JSON.stringify(body),
  });
  const set = response.headers.get('set-cookie');
  if (set) cookie = set.split(';')[0];
  return { status: response.status, data: await response.json() };
}

try {
  assert.equal((await call('GET', '/orders')).status, 401);
  assert.equal((await call('GET', '/me')).data.needsSetup, true);
  assert.equal((await call('POST', '/setup', { ...account, password: '123' })).status, 400);
  assert.equal((await call('POST', '/setup', account)).status, 200);
  assert.equal((await call('POST', '/setup', account)).status, 409);
  for (const path of ['/stats?days=7', '/orders', '/customers', '/products']) assert.equal((await call('GET', path)).status, 200);
  assert.equal((await call('POST', '/orders', { customerId: 1, productId: 1, status: 'Pago' })).status, 200);
  assert.equal((await call('POST', '/products', { name: 'Novo', price: -1 })).status, 400);
  const old = cookie;
  await call('POST', '/logout', {});
  cookie = old;
  assert.equal((await call('GET', '/orders')).status, 401);
  assert.equal((await call('POST', '/login', { email: account.email, password: 'errada-123' })).status, 401);
  assert.equal((await call('POST', '/login', account)).status, 200);
  console.log('Todos os testes passaram.');
} finally {
  server.kill();
  await new Promise((resolve) => server.once('exit', resolve));
  rmSync(dir, { recursive: true, force: true });
}
