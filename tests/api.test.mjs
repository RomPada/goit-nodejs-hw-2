import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import 'dotenv/config';
import jwt from 'jsonwebtoken';

const base = process.env.API_URL ?? `http://localhost:${process.env.PORT ?? 3000}`;
const suffix = randomUUID().slice(0, 8);
const password = 'test-password-123';
const title = `Test bicycle ${suffix}`;
async function request(method, path, status, body, token) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  assert.equal(res.status, status, `${method} ${path}: ${text}`);
  if (status === 204) { assert.equal(text, ''); return; }
  return JSON.parse(text);
}
const userData = name => ({ username: `${name}_${suffix}`, email: `${name}_${suffix}@example.com`, password, name });
const input = { title, description: 'A bicycle in excellent condition', price: 8000, category: 'sale' };
const checkTokens = tokens => {
  const access = jwt.decode(tokens.accessToken), refresh = jwt.decode(tokens.refreshToken);
  assert.equal(access.exp - access.iat, 15 * 60);
  assert.equal(refresh.exp - refresh.iat, 7 * 24 * 60 * 60);
};
test('Announcements API: auth, CRUD, validation, ownership, pagination and OpenAPI', async () => {
  const doc = await request('GET', '/openapi.json', 200);
  assert.equal(Object.values(doc.paths).reduce((sum, path) => sum + Object.keys(path).length, 0), 10);
  assert.equal(doc.components.securitySchemes.bearerAuth.scheme, 'bearer');
  assert.equal((await fetch(base + '/api-docs/')).status, 200);
  await request('GET', '/auth/me', 401);
  await request('POST', '/auth/register', 400, { username: 'x' });
  const aliceData = userData('Alice'), bobData = userData('Bob');
  const alice = await request('POST', '/auth/register', 201, aliceData);
  const bob = await request('POST', '/auth/register', 201, bobData);
  checkTokens(alice);
  assert.equal('password' in alice.user, false);
  await request('POST', '/auth/register', 409, aliceData);
  await request('POST', '/auth/register', 409, { ...aliceData, username: `other_${suffix}` });
  const wrongPassword = await request('POST', '/auth/login', 401, { username: aliceData.username, password: 'wrong' });
  const wrongUser = await request('POST', '/auth/login', 401, { username: 'no_such_' + suffix, password });
  assert.deepEqual(wrongUser, wrongPassword);
  assert.equal(wrongUser.error, 'Invalid credentials');
  const loggedIn = await request('POST', '/auth/login', 200, { username: aliceData.username, password });
  await request('POST', '/auth/refresh', 401, { refreshToken: alice.refreshToken });
  const rotated = await request('POST', '/auth/refresh', 200, { refreshToken: loggedIn.refreshToken });
  checkTokens(rotated);
  assert.notEqual(rotated.refreshToken, loggedIn.refreshToken);
  await request('POST', '/auth/refresh', 401, { refreshToken: loggedIn.refreshToken });
  await request('POST', '/auth/refresh', 401, { refreshToken: 'invalid' });
  await request('POST', '/auth/refresh', 401, { refreshToken: rotated.accessToken });
  await request('GET', '/auth/me', 401, undefined, rotated.refreshToken);
  if (process.env.JWT_SECRET) {
    const expired = jwt.sign({ sub: alice.user.id, username: alice.user.username, type: 'access' }, process.env.JWT_SECRET, { expiresIn: -1 });
    await request('GET', '/auth/me', 401, undefined, expired);
  }
  const token = rotated.accessToken;
  const profile = await request('GET', '/auth/me', 200, undefined, token);
  assert.equal(profile.id, alice.user.id);
  assert.equal('password' in profile, false);
  assert.ok(profile.createdAt);
  await request('POST', '/announcements', 401, input);
  await request('POST', '/announcements', 400, { ...input, price: -1 }, token);
  await request('GET', '/announcements?page=0', 400);
  await request('GET', '/announcements?sort=invalid', 400);
  await request('GET', '/announcements/abc', 400);
  const ids = [];
  try {
    for (let i = 0; i < 11; i++) {
      const item = await request('POST', '/announcements', 201, { ...input, title: `${title} ${i}`, userId: bob.user.id }, token);
      ids.push(item.id);
      assert.equal(item.user.id, alice.user.id);
      assert.equal('password' in item.user, false);
    }
    const query = `search=${encodeURIComponent(title.toUpperCase())}`;
    const first = await request('GET', `/announcements?${query}&sort=oldest`, 200);
    assert.deepEqual(first.pagination, { total: 11, page: 1, totalPages: 2, perPage: 10 });
    assert.deepEqual(first.data.map(x => x.id), ids.slice(0, 10));
    const second = await request('GET', `/announcements?${query}&sort=oldest&page=2`, 200);
    assert.deepEqual(second.data.map(x => x.id), ids.slice(10));
    const newest = await request('GET', `/announcements?${query}`, 200);
    assert.equal(newest.data[0].id, ids[10]);
    const path = `/announcements/${ids[0]}`;
    const original = await request('GET', path, 200);
    await request('PATCH', path, 400, {}, token);
    await request('PATCH', path, 403, { price: 7000 }, bob.accessToken);
    await request('DELETE', path, 403, undefined, bob.accessToken);
    const updated = await request('PATCH', path, 200, { price: 6500 }, token);
    assert.equal(updated.price, 6500);
    assert.equal(updated.title, original.title);
    assert.ok(Date.parse(updated.updatedAt) > Date.parse(original.updatedAt));
    await request('DELETE', path, 204, undefined, token);
    await request('GET', path, 404);
    ids.shift();
  } finally {
    for (const id of ids) await request('DELETE', `/announcements/${id}`, 204, undefined, token);
  }
  await request('POST', '/auth/logout', 204, undefined, token);
  await request('POST', '/auth/logout', 204, undefined, token);
  await request('POST', '/auth/refresh', 401, { refreshToken: rotated.refreshToken });
  await request('POST', '/auth/logout', 204, undefined, bob.accessToken);
});
