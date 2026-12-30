const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const ts = require('typescript');

function load(name, imports, fetch) {
  const source = fs.readFileSync(path.join(__dirname, '../src/services', `${name}.ts`), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const exports = {};
  vm.runInNewContext(outputText, {
    exports, require: (id) => imports[id], fetch, FormData, AbortController,
    URLSearchParams, setTimeout, clearTimeout, process: { env: { EXPO_PUBLIC_DEV_ACCESS_TOKEN: 'fixture-token' } },
  });
  return exports;
}

const account = (id, prefix) => ({
  accessToken: `${prefix}-access`, refreshToken: `${prefix}-refresh`, expiresAtUtc: '2099-01-01', user: { id }, source: 'email',
});
const json = (data, status = 200) => Response.json(data, { status });
const deferred = () => {
  let resolve;
  const promise = new Promise((callback) => { resolve = callback; });
  return { promise, resolve };
};

function fixture(handler) {
  let stored = account(1, 'initial');
  let expired = 0;
  const client = load('apiClient', {}, (url, options) => handler(new URL(url).pathname, options));
  const auth = load('auth', {
    '@/services/apiClient': client,
    '@/services/googleAuth': {},
    '@/services/pushNotifications': { revokePushRegistration: async () => {} },
    '@/services/session': {
      loadSession: async () => stored,
      saveSession: async (value) => { stored = value; },
      clearSession: async () => { stored = null; },
    },
  });
  client.setRuntimeToken(stored.accessToken);
  client.setRefreshHandler(auth.refreshAccessToken);
  client.setAuthFailureHandler(() => { expired++; });
  return { client, auth, stored: () => stored, expired: () => expired };
}

for (const action of ['logout', 'login']) {
  test(`refresh started before ${action} cannot replace the current session`, async () => {
    const entered = deferred();
    const late = deferred();
    const next = account(2, 'next');
    const { client, auth, stored } = fixture((endpoint) => {
      if (endpoint.endsWith('/refresh')) { entered.resolve(); return late.promise; }
      if (endpoint.endsWith('/logout')) return new Response(null, { status: 204 });
      if (endpoint.endsWith('/email-login')) return json(next);
      throw new Error(endpoint);
    });
    const refresh = auth.refreshAccessToken();
    await entered.promise;
    if (action === 'logout') await auth.logout();
    else await auth.loginWithEmail('user@example.invalid', 'test-only');
    late.resolve(json(account(1, 'stale')));
    assert.equal(await refresh, null);
    assert.equal(stored()?.user.id ?? null, action === 'logout' ? null : 2);
    assert.equal(client.getAccessToken(), action === 'logout' ? null : next.accessToken);
  });
}

test('a temporary refresh error preserves the session and returns the temporary error', async () => {
  const { client, stored, expired } = fixture((endpoint) => json({}, endpoint.endsWith('/refresh') ? 503 : 401));
  await assert.rejects(client.apiFetch('/api/users/me'), { status: 503 });
  assert.equal(stored().user.id, 1);
  assert.equal(expired(), 0);
});

test('a failed connection during refresh leaves the current session in place', async () => {
  const { client, stored, expired } = fixture((endpoint) => {
    if (endpoint.endsWith('/refresh')) throw new TypeError('Failed to fetch');
    return json({}, 401);
  });
  await assert.rejects(client.apiFetch('/api/users/me'), {
    status: 0, code: 'NETWORK_ERROR', message: /Không thể kết nối tới máy chủ/,
  });
  assert.equal(stored().user.id, 1);
  assert.equal(expired(), 0);
});

test('web and native network errors use the same user-facing message', () => {
  const client = load('apiClient', {}, () => {});
  const web = client.getApiErrorMessage(new TypeError('Failed to fetch'));
  assert.match(web, /Không thể kết nối tới máy chủ/);
  assert.equal(client.getApiErrorMessage('Network request failed'), web);
  assert.equal(client.getApiErrorMessage(new TypeError('Load failed')), web);
  assert.match(client.getApiErrorMessage(new DOMException('Technical details', 'AbortError')), /phản hồi quá lâu/);
});

test('request timeout and service failure expose actionable text without raw diagnostics', async () => {
  const client = load('apiClient', {}, (_, { signal }) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
  }));
  await assert.rejects(client.apiFetch('/slow', { auth: false, timeoutMs: 1 }), {
    status: 0, code: 'REQUEST_TIMEOUT', message: /phản hồi quá lâu/,
  });
  assert.match(client.describeApiError(502, null, 'Internal backend address', null), /tạm thời không khả dụng/);
  assert.match(client.describeApiError(403, 'REGISTRATION_REQUIRED', null, null), /cần đăng ký/);
});

test('a rejected refresh clears the session and sends the user back to login', async () => {
  const { client, stored, expired } = fixture(() => json({}, 401));
  await assert.rejects(client.apiFetch('/api/users/me'), { status: 401 });
  assert.equal(stored(), null);
  assert.equal(client.getAccessToken(), null);
  assert.equal(expired(), 1);
});

test('a late 401 from the previous account does not refresh the new account', async () => {
  const pending = deferred();
  let refreshes = 0;
  const { client, auth, stored } = fixture((endpoint) => {
    if (endpoint.endsWith('/email-login')) return json(account(2, 'next'));
    if (endpoint.endsWith('/refresh')) { refreshes++; return json(account(2, 'next')); }
    return pending.promise;
  });
  const request = client.apiFetch('/api/users/me');
  await auth.loginWithEmail('user@example.invalid', 'test-only');
  pending.resolve(json({}, 401));
  await assert.rejects(request, { code: 'SESSION_CHANGED' });
  assert.equal(refreshes, 0);
  assert.equal(stored().user.id, 2);
});
