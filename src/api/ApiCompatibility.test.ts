import type { Mock } from 'vitest';
import apiFor, { Service } from './Api';
import { Operation, SortDirection } from './Search';

// The runtime configuration has to exist before ./Api resolves its auth server address.
vi.hoisted(() => { window._env_ = { AUTH_SERVER_URL: 'https://auth.example' }; });
// A class mock: the app constructs the bus with `new`.
vi.mock('../lib/bus/EventBus', () => ({ EventBus: class { dispatch = vi.fn(); } }));

const role = { service: Service.Auth, path: '/roles' };
const tokens = { service: Service.Auth, path: '/tokens' };
const jsonResponse = (body: unknown, status = 200) => ({ ok: status < 400, status, text: async () => JSON.stringify(body), json: async () => body });

beforeEach(() => { global.fetch = vi.fn().mockResolvedValue(jsonResponse({ content: [], total: 0, totalPages: 0 })); });

test('shared list maps query parameters, headers, credentials and defaults', async () => {
  await apiFor(role, { token: 'test-token' }).list({ search: [{ field: 'name', op: Operation.Like, value: 'Admin' }], sort: [{ field: 'name', direction: SortDirection.Asc }] });
  const [url, options] = (global.fetch as Mock).mock.calls[0];
  const parsed = new URL(String(url));
  expect(parsed.pathname).toBe('/roles');
  expect(parsed.searchParams.get('pageSize')).toBe('10');
  expect(parsed.searchParams.get('search')).toBe('name~=Admin');
  expect(parsed.searchParams.get('sort')).toBe('name>');
  expect(options.credentials).toBe('include');
  expect(options.headers.get('authorization')).toBe('Bearer test-token');
});

test('shared CRUD preserves methods and resource scope', async () => {
  const api = apiFor({ service: Service.Auth, path: '/audit/[entity]/[target]' }, { entity: 'Role', target: 'abc' });
  await api.get({ id: 'one' });
  await api.create({ obj: { id: 'new' } });
  await api.update({ id: 'one', obj: { id: 'one' } });
  await api.remove({ id: 'one' });
  const calls = (global.fetch as Mock).mock.calls;
  expect(calls.map(call => call[1].method)).toEqual(['GET', 'POST', 'PUT', 'DELETE']);
  expect(String(calls[0][0])).toContain('/audit/Role/abc/one');
  expect(calls[1][1].body).toBe('{"id":"new"}');
});

test('client errors preserve original error and callback', async () => {
  const body = { errors: [{ message: 'Not allowed' }] };
  global.fetch = vi.fn().mockResolvedValue(jsonResponse(body, 403));
  const onError = vi.fn();
  await expect(apiFor(role).get({ id: 'one', onError })).rejects.toMatchObject({ status: 403, body });
  expect(onError).toHaveBeenCalledWith('Not allowed');
});

test('nested searches retain legacy transport while id-less token operations use endpoint', async () => {
  await apiFor(role).list({ search: [{ field: 'roles.id', op: Operation.Equals, value: 'one' }] });
  await apiFor(tokens).get({ fields: ['name', 'roles.permissions'] });
  await apiFor(tokens).remove({ id: '' });
  const calls = (global.fetch as Mock).mock.calls;
  expect(String(calls[0][0])).toContain('search=roles.id=one');
  expect(new URL(String(calls[1][0])).searchParams.get('fields')).toBe('name,roles.permissions');
  expect(calls[1][1].credentials).toBe('include');
  expect(calls[2][1].method).toBe('DELETE');
});

test('unsupported punctuation rejects rather than falling back silently', async () => {
  await expect(apiFor(role).list({ search: [{ field: 'name', op: Operation.Equals, value: 'a!b' }] })).rejects.toThrow();
  expect(global.fetch).not.toHaveBeenCalled();
});
